import {
  BadRequestException,
  HttpException,
  HttpStatus,
  Inject,
  Injectable,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { canBookOnInvoice, normalizeBdPhone } from '@rentbook/types';
import type { AuthTokens, MeDto, MyBusinessDto, OtpRequestResult } from '@rentbook/types';
import { createHash, randomInt } from 'node:crypto';
import type { Redis } from 'ioredis';
import type { AccessPayload } from '../common/auth.guard';
import { referralCode } from '../common/codes';
import { unpaidInvoiceTotal } from '../common/invoice';
import { toMe } from '../common/serializers';
import { PrismaService } from '../prisma/prisma.service';
import { REDIS } from '../redis/redis.module';
import { SettingsService } from '../settings/settings.service';
import { SmsService } from '../sms/sms.service';

const OTP_TTL = 5 * 60; // seconds
const OTP_RESEND_GAP = 45; // seconds
const OTP_MAX_PER_HOUR = 6;
const OTP_MAX_ATTEMPTS = 5;

const hash = (value: string) => createHash('sha256').update(value).digest('hex');

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
    private readonly sms: SmsService,
    private readonly settings: SettingsService,
    private readonly config: ConfigService,
    @Inject(REDIS) private readonly redis: Redis,
  ) {}

  private phoneOrThrow(input: string): string {
    const phone = normalizeBdPhone(input);
    if (!phone) throw new BadRequestException('Enter a valid Bangladeshi mobile number');
    return phone;
  }

  async requestOtp(input: string): Promise<OtpRequestResult> {
    const phone = this.phoneOrThrow(input);
    // Rate limits protect the SMS budget; test mode (console provider) sends nothing.
    const testMode = await this.sms.isTestMode();
    if (!testMode) await this.rateLimit(phone);

    const code = String(randomInt(1000, 10000));
    await this.redis
      .multi()
      .set(`otp:${phone}`, hash(`${phone}:${code}`), 'EX', OTP_TTL)
      .del(`otp:tries:${phone}`)
      .set(`otp:gap:${phone}`, '1', 'EX', OTP_RESEND_GAP)
      .exec();

    const sent = await this.sms.send(
      phone,
      `RentBook code: ${code}. Do not share it with anyone.`,
      'OTP',
    );
    if (!sent) {
      // Let them ask again at once instead of waiting for a code that will never come.
      await this.redis.del(`otp:${phone}`, `otp:gap:${phone}`);
      throw new ServiceUnavailableException('SMS_FAILED');
    }
    return testMode ? { sent: true, devCode: code } : { sent: true };
  }

  private async rateLimit(phone: string) {
    if (await this.redis.exists(`otp:gap:${phone}`)) {
      throw new HttpException(
        'Please wait a little before asking for a new code',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
    const hourKey = `otp:hour:${phone}`;
    const count = await this.redis.incr(hourKey);
    if (count === 1) await this.redis.expire(hourKey, 3600);
    if (count > OTP_MAX_PER_HOUR) {
      throw new HttpException(
        'Too many codes requested. Try again in an hour.',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
  }

  async verifyOtp(input: string, code: string, name?: string, ref?: string) {
    const phone = this.phoneOrThrow(input);
    const stored = await this.redis.get(`otp:${phone}`);
    if (!stored) throw new BadRequestException('Code expired. Please request a new one.');

    const tries = await this.redis.incr(`otp:tries:${phone}`);
    await this.redis.expire(`otp:tries:${phone}`, OTP_TTL);
    if (tries > OTP_MAX_ATTEMPTS) {
      await this.redis.del(`otp:${phone}`);
      throw new BadRequestException('Too many wrong codes. Please request a new one.');
    }
    if (stored !== hash(`${phone}:${code}`)) throw new BadRequestException('Wrong code');
    await this.redis.del(`otp:${phone}`, `otp:tries:${phone}`);

    let user = await this.prisma.user.findUnique({ where: { phone } });
    let isNew = false;
    if (!user) {
      isNew = true;
      const referrer = ref
        ? await this.prisma.user.findUnique({ where: { referralCode: ref.trim().toUpperCase() } })
        : null;
      const customerRole = await this.prisma.role.findUniqueOrThrow({
        where: { name: 'CUSTOMER' },
      });
      user = await this.prisma.user.create({
        data: {
          phone,
          name: name?.trim() || '',
          status: 'ACTIVE',
          referralCode: await this.uniqueReferralCode(),
          referredById: referrer?.id,
          roles: { create: { roleId: customerRole.id } },
        },
      });
    } else {
      const updates: { name?: string; referralCode?: string } = {};
      if (name?.trim() && !user.name) updates.name = name.trim();
      if (!user.referralCode) updates.referralCode = await this.uniqueReferralCode();
      if (Object.keys(updates).length) {
        user = await this.prisma.user.update({ where: { id: user.id }, data: updates });
      }
    }
    if (user.status === 'BLOCKED')
      throw new UnauthorizedException('Account blocked. Please call support.');

    return { ...(await this.issueTokens(user.id)), isNew, me: await this.me(user.id) };
  }

  /**
   * Account for someone added by an admin or a fleet owner. They log in later with an OTP
   * to this number, exactly like a self sign-up.
   */
  async findOrCreateByPhone(phone: string, name: string) {
    const existing = await this.prisma.user.findUnique({
      where: { phone },
      include: { roles: { include: { role: true } } },
    });
    if (existing) return { user: existing, isNew: false };
    const customerRole = await this.prisma.role.findUniqueOrThrow({ where: { name: 'CUSTOMER' } });
    const user = await this.prisma.user.create({
      data: {
        phone,
        name: name.trim(),
        status: 'ACTIVE',
        referralCode: await this.uniqueReferralCode(),
        roles: { create: { roleId: customerRole.id } },
      },
      include: { roles: { include: { role: true } } },
    });
    return { user, isNew: true };
  }

  private async uniqueReferralCode(): Promise<string> {
    for (;;) {
      const code = referralCode();
      if (!(await this.prisma.user.findUnique({ where: { referralCode: code } }))) return code;
    }
  }

  async issueTokens(userId: string): Promise<AuthTokens> {
    const accessToken = await this.jwt.signAsync(
      { sub: userId, typ: 'access' } satisfies AccessPayload,
      {
        expiresIn: '2h',
      },
    );
    const refreshToken = await this.jwt.signAsync(
      { sub: userId, typ: 'refresh' } satisfies AccessPayload,
      { expiresIn: '90d', secret: this.config.getOrThrow('JWT_REFRESH_SECRET') },
    );
    return { accessToken, refreshToken };
  }

  async refresh(refreshToken: string): Promise<AuthTokens> {
    let payload: AccessPayload;
    try {
      payload = await this.jwt.verifyAsync<AccessPayload>(refreshToken, {
        secret: this.config.getOrThrow('JWT_REFRESH_SECRET'),
      });
    } catch {
      throw new UnauthorizedException('Please log in again');
    }
    if (payload.typ !== 'refresh') throw new UnauthorizedException('Please log in again');
    const user = await this.prisma.user.findUnique({ where: { id: payload.sub } });
    if (!user || user.status === 'BLOCKED') throw new UnauthorizedException('Please log in again');
    return this.issueTokens(user.id);
  }

  /** First-ride discount for invited customers who have not completed a trip yet. */
  async firstRideDiscount(userId: string): Promise<number> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { referredById: true },
    });
    if (!user?.referredById) return 0;
    const used = await this.prisma.trip.count({
      where: { customerId: userId, discount: { gt: 0 }, status: { not: 'CANCELLED' } },
    });
    return used > 0 ? 0 : this.settings.getInt('referral_discount');
  }

  async me(userId: string): Promise<MeDto> {
    const user = await this.prisma.user.findUniqueOrThrow({
      where: { id: userId },
      include: { roles: { include: { role: true } }, business: true },
    });
    const b = user.business;
    const business: MyBusinessDto | null = b
      ? {
          id: b.id,
          name: b.name,
          status: b.status,
          isOwner: b.ownerId === user.id,
          canInvoice:
            b.status === 'ACTIVE' &&
            canBookOnInvoice(await unpaidInvoiceTotal(this.prisma, b.id), b.creditLimit),
        }
      : null;
    return toMe(
      user,
      await this.firstRideDiscount(userId),
      await this.settings.getInt('referral_discount'),
      business,
    );
  }

  async updateMe(userId: string, data: { name?: string; locale?: string }) {
    await this.prisma.user.update({ where: { id: userId }, data });
    return this.me(userId);
  }
}
