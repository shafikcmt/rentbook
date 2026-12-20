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
import type {
  AuthStartResult,
  AuthTokens,
  MeDto,
  MyBusinessDto,
  OtpPurpose,
  OtpRequestResult,
  SocialLoginResult,
  SocialProvider,
} from '@rentbook/types';
import { createHash, randomBytes, randomInt, scrypt, timingSafeEqual } from 'node:crypto';
import type { Redis } from 'ioredis';
import type { AccessPayload } from '../common/auth.guard';
import { referralCode } from '../common/codes';
import { unpaidInvoiceTotal } from '../common/invoice';
import { toMe } from '../common/serializers';
import { PrismaService } from '../prisma/prisma.service';
import { REDIS } from '../redis/redis.module';
import { SettingsService } from '../settings/settings.service';
import { SmsService } from '../sms/sms.service';
import { maskPhone, type SocialPayload, verifyFacebook, verifyGoogle } from './social';

const OTP_TTL = 5 * 60; // seconds
const OTP_RESEND_GAP = 45; // seconds
const OTP_MAX_PER_HOUR = 6;
const OTP_MAX_ATTEMPTS = 5;
const LOGIN_MAX_FAILS = 8; // wrong passwords per phone before a pause
const LOGIN_FAIL_WINDOW = 15 * 60; // seconds

const hash = (value: string) => createHash('sha256').update(value).digest('hex');

const scryptKey = (password: string, salt: Buffer) =>
  new Promise<Buffer>((resolve, reject) =>
    scrypt(password, salt, 64, (err, key) => (err ? reject(err) : resolve(key))),
  );

/** `scrypt$<salt>$<key>`, both base64. Node's built-in scrypt, no native dependency. */
export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const key = await scryptKey(password, salt);
  return `scrypt$${salt.toString('base64')}$${key.toString('base64')}`;
}

export async function checkPassword(password: string, stored: string): Promise<boolean> {
  const [algo, salt, key] = stored.split('$');
  if (algo !== 'scrypt' || !salt || !key) return false;
  const expected = Buffer.from(key, 'base64');
  const actual = await scryptKey(password, Buffer.from(salt, 'base64'));
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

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

  /**
   * Login accepts a mobile number or an email. An email is turned into the account's phone,
   * because the phone stays the account's key (and where a reset code goes).
   */
  private async resolvePhone(identifier: string): Promise<string> {
    const value = identifier.trim();
    if (!value.includes('@')) return this.phoneOrThrow(value);
    const user = await this.prisma.user.findUnique({
      where: { email: value.toLowerCase() },
      select: { phone: true },
    });
    if (!user) throw new BadRequestException('EMAIL_NOT_FOUND');
    return user.phone;
  }

  /**
   * First step of every login: does this number (or email) have an account and a password?
   * With a password the app asks for it; otherwise it sends one OTP (sign-up, or first login
   * of an account an admin/owner added) and the user sets a password then.
   */
  async start(identifier: string): Promise<AuthStartResult> {
    const phone = await this.resolvePhone(identifier);
    const user = await this.prisma.user.findUnique({
      where: { phone },
      select: { passwordHash: true },
    });
    return { exists: !!user, hasPassword: !!user?.passwordHash };
  }

  /** Mobile number (or email) + password. No SMS. */
  async login(identifier: string, password: string, socialToken?: string) {
    const phone = await this.resolvePhone(identifier);
    const failKey = `login:fail:${phone}`;
    const fails = Number((await this.redis.get(failKey)) ?? 0);
    if (fails >= LOGIN_MAX_FAILS) {
      throw new HttpException('TOO_MANY_TRIES', HttpStatus.TOO_MANY_REQUESTS);
    }
    const user = await this.prisma.user.findUnique({ where: { phone } });
    if (!user?.passwordHash) throw new BadRequestException('NO_PASSWORD');
    if (!(await checkPassword(password, user.passwordHash))) {
      await this.redis.multi().incr(failKey).expire(failKey, LOGIN_FAIL_WINDOW).exec();
      throw new UnauthorizedException('WRONG_PASSWORD');
    }
    await this.redis.del(failKey);
    if (user.status === 'BLOCKED')
      throw new UnauthorizedException('Account blocked. Please call support.');
    if (socialToken) await this.linkSocial(user.id, socialToken);
    return { ...(await this.issueTokens(user.id)), isNew: false, me: await this.me(user.id) };
  }

  async requestOtp(identifier: string, purpose: OtpPurpose = 'signup'): Promise<OtpRequestResult> {
    const phone = await this.resolvePhone(identifier);
    // Accounts with a password log in with it. An OTP is only for sign-up, first password
    // setup or "forgot password", so a normal login never costs an SMS.
    if (purpose !== 'reset') {
      const user = await this.prisma.user.findUnique({
        where: { phone },
        select: { passwordHash: true },
      });
      if (user?.passwordHash) throw new BadRequestException('HAS_PASSWORD');
    }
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
    const sentTo = maskPhone(phone);
    return testMode ? { sent: true, sentTo, devCode: code } : { sent: true, sentTo };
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

  /**
   * Checks the OTP, creates the account if new, and saves the password (and email) when
   * given. Used for sign-up, first login of an added account, and "forgot password".
   */
  async verifyOtp(input: {
    phone: string;
    code: string;
    name?: string;
    ref?: string;
    password?: string;
    email?: string;
    socialToken?: string;
  }) {
    const { code, name, ref, password } = input;
    const phone = await this.resolvePhone(input.phone);
    const email = input.email?.trim().toLowerCase() || undefined;
    const stored = await this.redis.get(`otp:${phone}`);
    if (!stored) throw new BadRequestException('Code expired. Please request a new one.');

    const tries = await this.redis.incr(`otp:tries:${phone}`);
    await this.redis.expire(`otp:tries:${phone}`, OTP_TTL);
    if (tries > OTP_MAX_ATTEMPTS) {
      await this.redis.del(`otp:${phone}`);
      throw new BadRequestException('Too many wrong codes. Please request a new one.');
    }
    if (stored !== hash(`${phone}:${code}`)) throw new BadRequestException('Wrong code');

    let user = await this.prisma.user.findUnique({ where: { phone } });
    if (email && !user?.email) {
      const taken = await this.prisma.user.findUnique({ where: { email } });
      if (taken && taken.id !== user?.id) throw new BadRequestException('EMAIL_TAKEN');
    }
    await this.redis.del(`otp:${phone}`, `otp:tries:${phone}`, `login:fail:${phone}`);
    const passwordHash = password ? await hashPassword(password) : undefined;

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
          email,
          name: name?.trim() || '',
          status: 'ACTIVE',
          referralCode: await this.uniqueReferralCode(),
          referredById: referrer?.id,
          passwordHash,
          roles: { create: { roleId: customerRole.id } },
        },
      });
    } else {
      const updates: {
        name?: string;
        email?: string;
        referralCode?: string;
        passwordHash?: string;
      } = {};
      if (passwordHash) updates.passwordHash = passwordHash;
      if (email && !user.email) updates.email = email;
      if (name?.trim() && !user.name) updates.name = name.trim();
      if (!user.referralCode) updates.referralCode = await this.uniqueReferralCode();
      if (Object.keys(updates).length) {
        user = await this.prisma.user.update({ where: { id: user.id }, data: updates });
      }
    }
    if (user.status === 'BLOCKED')
      throw new UnauthorizedException('Account blocked. Please call support.');
    if (input.socialToken) await this.linkSocial(user.id, input.socialToken);

    return { ...(await this.issueTokens(user.id)), isNew, me: await this.me(user.id) };
  }

  /**
   * "Continue with Google / Facebook". A linked account (or one with the same email) logs
   * straight in. A new one gets a short-lived token; the app then asks for the mobile number
   * once, because drivers and customers must be able to call each other.
   */
  async social(provider: SocialProvider, token: string): Promise<SocialLoginResult> {
    const profile =
      provider === 'google'
        ? await verifyGoogle(token, await this.settings.get('google_client_id'))
        : await verifyFacebook(
            token,
            await this.settings.get('fb_login_app_id'),
            await this.settings.get('fb_app_secret'),
          );
    const idField = provider === 'google' ? 'googleId' : 'facebookId';

    let user = await this.prisma.user.findFirst({ where: { [idField]: profile.id } });
    if (!user && profile.email) {
      user = await this.prisma.user.findUnique({ where: { email: profile.email } });
      if (user) {
        user = await this.prisma.user.update({
          where: { id: user.id },
          data: { [idField]: profile.id },
        });
      }
    }
    if (user) {
      if (user.status === 'BLOCKED')
        throw new UnauthorizedException('Account blocked. Please call support.');
      return { ...(await this.issueTokens(user.id)), isNew: false, me: await this.me(user.id) };
    }

    const socialToken = await this.jwt.signAsync(
      {
        typ: 'social',
        prov: provider,
        sid: profile.id,
        name: profile.name,
        email: profile.email,
      } satisfies SocialPayload,
      { expiresIn: '20m' },
    );
    return { needsPhone: true, socialToken, name: profile.name, email: profile.email };
  }

  /** Saves the Google/Facebook id (and name/email if missing) on the account that just logged in. */
  private async linkSocial(userId: string, socialToken: string) {
    let p: SocialPayload;
    try {
      p = await this.jwt.verifyAsync<SocialPayload>(socialToken);
    } catch {
      throw new BadRequestException('SOCIAL_FAILED');
    }
    if (p.typ !== 'social') throw new BadRequestException('SOCIAL_FAILED');
    const idField = p.prov === 'google' ? 'googleId' : 'facebookId';
    const other = await this.prisma.user.findFirst({ where: { [idField]: p.sid } });
    if (other && other.id !== userId) throw new BadRequestException('SOCIAL_FAILED');
    const user = await this.prisma.user.findUniqueOrThrow({ where: { id: userId } });
    const data: { googleId?: string; facebookId?: string; name?: string; email?: string } = {
      [idField]: p.sid,
    };
    if (!user.name && p.name) data.name = p.name.slice(0, 60);
    if (!user.email && p.email) {
      const taken = await this.prisma.user.findUnique({ where: { email: p.email } });
      if (!taken) data.email = p.email;
    }
    await this.prisma.user.update({ where: { id: userId }, data });
  }

  /**
   * Account for someone added by an admin or a fleet owner. On first login they get one OTP
   * to this number and set a password, exactly like a self sign-up.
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
      // Sliding: every refresh issues a new one, so active users stay logged in for good.
      { expiresIn: '180d', secret: this.config.getOrThrow('JWT_REFRESH_SECRET') },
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
