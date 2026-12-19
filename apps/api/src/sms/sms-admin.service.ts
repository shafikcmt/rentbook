import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import {
  billingMonth,
  monthRange,
  normalizeBdPhone,
  smsDue,
  SMS_PURPOSES,
  type SmsBalanceDto,
  type SmsGatewayViewDto,
  type SmsLogDto,
  type SmsPurpose,
  type SmsRechargeDto,
  type SmsSummaryDto,
} from '@rentbook/types';
import type { AuthUser } from '../common/auth.guard';
import { PrismaService } from '../prisma/prisma.service';
import {
  balanceUrl,
  decryptSecret,
  DEFAULT_API_URL,
  DEFAULT_RATE,
  encryptSecret,
  isSafeApiUrl,
  readBalance,
  type StoredGateway,
} from './sms-gateway';
import type { SmsGatewayDto, SmsRechargeInputDto } from './sms.dto';
import { GATEWAY_SETTING_KEY, SmsService } from './sms.service';

const DAY = 86_400_000;
const BD = 6 * 3_600_000;
const bdDay = (d: Date) => new Date(d.getTime() + BD).toISOString().slice(0, 10);
const PAGE = 50;

/** Admin → SMS: gateway settings, the SMS report, and money recharged back to the SMS account. */
@Injectable()
export class SmsAdminService {
  private balanceCache: { at: number; value: SmsBalanceDto } | null = null;

  constructor(
    private readonly prisma: PrismaService,
    private readonly sms: SmsService,
  ) {}

  // ---------- Gateway settings ----------

  async gateway(): Promise<SmsGatewayViewDto> {
    const saved = await this.sms.stored();
    const active = await this.sms.active();
    const key = saved?.apiKeyEnc ? decryptSecret(saved.apiKeyEnc, this.sms.secret) : null;
    return {
      enabled: saved?.enabled ?? false,
      apiUrl: saved?.apiUrl ?? DEFAULT_API_URL,
      senderId: saved?.senderId ?? '',
      phoneFormat: saved?.phoneFormat ?? '8801',
      rate: saved?.rate ?? active.rate ?? DEFAULT_RATE,
      keyHint: key ? key.slice(-4) : null,
      keyUnreadable: Boolean(saved?.apiKeyEnc) && !key,
      active: active.provider,
    };
  }

  async saveGateway(dto: SmsGatewayDto): Promise<SmsGatewayViewDto> {
    const apiUrl = dto.apiUrl.trim();
    if (!isSafeApiUrl(apiUrl)) {
      throw new BadRequestException('Use an https address with a public host name');
    }
    const saved = await this.sms.stored();
    const newKey = dto.apiKey?.trim();
    if (newKey && !/^[A-Za-z0-9_-]{6,200}$/.test(newKey)) {
      throw new BadRequestException('The API key has characters that are not allowed');
    }
    const apiKeyEnc = newKey ? encryptSecret(newKey, this.sms.secret) : (saved?.apiKeyEnc ?? '');
    if (dto.enabled && !apiKeyEnc) throw new BadRequestException('Enter the API key first');
    const value: StoredGateway = {
      enabled: dto.enabled,
      apiUrl,
      senderId: dto.senderId.trim(),
      phoneFormat: dto.phoneFormat,
      apiKeyEnc,
      rate: dto.rate,
    };
    await this.prisma.setting.upsert({
      where: { key: GATEWAY_SETTING_KEY },
      update: { value: JSON.stringify(value) },
      create: { key: GATEWAY_SETTING_KEY, value: JSON.stringify(value) },
    });
    this.sms.clearCache();
    this.balanceCache = null;
    return this.gateway();
  }

  /** Sends a test SMS through the active gateway and returns the log row. */
  async test(input: string): Promise<SmsLogDto> {
    const phone = normalizeBdPhone(input);
    if (!phone) throw new BadRequestException('Enter a valid Bangladeshi mobile number');
    await this.sms.send(phone, 'RentBook: test SMS. Your SMS gateway works.', 'ADMIN');
    const row = await this.prisma.smsLog.findFirstOrThrow({
      where: { phone },
      orderBy: { createdAt: 'desc' },
    });
    return toLog(row);
  }

  /** Current gateway balance (BulkSMSBD only). Cached for a minute. */
  async balance(): Promise<SmsBalanceDto> {
    if (this.balanceCache && Date.now() - this.balanceCache.at < 60_000) {
      return this.balanceCache.value;
    }
    const active = await this.sms.active();
    let value: SmsBalanceDto;
    const url = active.provider === 'console' ? null : balanceUrl(active.apiUrl);
    if (!url || !active.apiKey) {
      value = { balance: null, error: null };
    } else {
      try {
        const target = new URL(url);
        target.searchParams.set('api_key', active.apiKey);
        const res = await fetch(target, { signal: AbortSignal.timeout(8_000) });
        const text = await res.text();
        const balance = res.ok ? readBalance(text) : null;
        value = {
          balance,
          error: balance === null ? text.slice(0, 120) || `HTTP ${res.status}` : null,
        };
      } catch (e) {
        value = { balance: null, error: (e as Error).message.slice(0, 120) };
      }
    }
    this.balanceCache = { at: Date.now(), value };
    return value;
  }

  // ---------- Report ----------

  private range(period: string): { from?: Date; to?: Date; period: string } {
    if (period === 'all') return { period };
    const month = /^\d{4}-(0[1-9]|1[0-2])$/.test(period) ? period : billingMonth(new Date());
    return { ...monthRange(month), period: month };
  }

  async summary(periodInput = ''): Promise<SmsSummaryDto> {
    const { from, to, period } = this.range(periodInput);
    const where = from && to ? { createdAt: { gte: from, lt: to } } : {};
    const [active, gateway, grouped, rows, spent, recharged, recharges, months] = await Promise.all(
      [
        this.sms.active(),
        this.sms.stored(),
        this.prisma.smsLog.groupBy({
          by: ['purpose', 'status'],
          where,
          _count: { _all: true },
          _sum: { parts: true, cost: true },
        }),
        from && to
          ? this.prisma.smsLog.findMany({
              where: { ...where, status: 'SENT' },
              select: { createdAt: true, cost: true },
              take: 200_000,
            })
          : Promise.resolve([]),
        this.prisma.smsLog.aggregate({ _sum: { cost: true } }),
        this.prisma.smsRecharge.aggregate({ _sum: { amount: true } }),
        this.prisma.smsRecharge.findMany({ orderBy: { createdAt: 'desc' }, take: 50 }),
        this.prisma.$queryRaw<Array<{ month: string }>>`
        SELECT DISTINCT to_char("createdAt" + interval '6 hours', 'YYYY-MM') AS month
        FROM "SmsLog" ORDER BY month DESC LIMIT 36`,
      ],
    );

    const totals = { sms: 0, parts: 0, cost: 0, failed: 0, test: 0 };
    const purposes = new Map<SmsPurpose, { sms: number; parts: number; cost: number }>();
    for (const g of grouped) {
      const count = g._count._all;
      if (g.status === 'FAILED') totals.failed += count;
      if (g.status === 'TEST') totals.test += count;
      if (g.status !== 'SENT') continue;
      totals.sms += count;
      totals.parts += g._sum.parts ?? 0;
      totals.cost += g._sum.cost ?? 0;
      const p = purposes.get(g.purpose) ?? { sms: 0, parts: 0, cost: 0 };
      p.sms += count;
      p.parts += g._sum.parts ?? 0;
      p.cost += g._sum.cost ?? 0;
      purposes.set(g.purpose, p);
    }

    const days: SmsSummaryDto['days'] = [];
    if (from && to) {
      const index = new Map<string, SmsSummaryDto['days'][number]>();
      for (let t = from.getTime(); t < to.getTime() && t <= Date.now(); t += DAY) {
        const day = { date: bdDay(new Date(t)), sms: 0, cost: 0 };
        index.set(day.date, day);
        days.push(day);
      }
      for (const r of rows) {
        const day = index.get(bdDay(r.createdAt));
        if (!day) continue;
        day.sms += 1;
        day.cost += r.cost;
      }
    }

    const spentTotal = spent._sum.cost ?? 0;
    const rechargedTotal = recharged._sum.amount ?? 0;
    const thisMonth = billingMonth(new Date());
    const monthList = months.map((m) => m.month);
    if (!monthList.includes(thisMonth)) monthList.unshift(thisMonth);
    return {
      period,
      provider: active.provider,
      senderId: active.provider === 'console' ? null : active.senderId || gateway?.senderId || null,
      rate: active.rate,
      totals,
      byPurpose: SMS_PURPOSES.filter((p) => purposes.has(p))
        .map((purpose) => ({ purpose, ...purposes.get(purpose)! }))
        .sort((a, b) => b.cost - a.cost || b.sms - a.sms),
      days,
      ledger: {
        spent: spentTotal,
        recharged: rechargedTotal,
        due: smsDue(spentTotal, rechargedTotal),
      },
      recharges: recharges.map(toRecharge),
      months: monthList,
    };
  }

  async logs(periodInput = '', purpose?: string, pageInput = 1) {
    const { from, to } = this.range(periodInput);
    const page = Math.max(1, Math.min(1000, Number(pageInput) || 1));
    const where = {
      ...(from && to ? { createdAt: { gte: from, lt: to } } : {}),
      ...((SMS_PURPOSES as readonly string[]).includes(purpose ?? '')
        ? { purpose: purpose as SmsPurpose }
        : {}),
    };
    const [items, total] = await Promise.all([
      this.prisma.smsLog.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * PAGE,
        take: PAGE,
      }),
      this.prisma.smsLog.count({ where }),
    ]);
    return { items: items.map(toLog), total };
  }

  // ---------- Recharges ----------

  async addRecharge(dto: SmsRechargeInputDto, by: AuthUser): Promise<SmsRechargeDto> {
    const row = await this.prisma.smsRecharge.create({
      data: {
        amount: dto.amount,
        note: dto.note?.trim() || null,
        createdById: by.id,
        createdBy: by.name || by.phone,
      },
    });
    return toRecharge(row);
  }

  async removeRecharge(id: string) {
    const found = await this.prisma.smsRecharge.findUnique({ where: { id } });
    if (!found) throw new NotFoundException('Recharge not found');
    await this.prisma.smsRecharge.delete({ where: { id } });
    return { ok: true };
  }
}

function toLog(row: {
  id: string;
  phone: string;
  purpose: SmsPurpose;
  message: string;
  parts: number;
  rate: number;
  cost: number;
  status: 'SENT' | 'FAILED' | 'TEST';
  error: string | null;
  createdAt: Date;
}): SmsLogDto {
  return {
    id: row.id,
    phone: row.phone,
    purpose: row.purpose,
    message: row.message,
    parts: row.parts,
    rate: row.rate,
    cost: row.cost,
    status: row.status,
    error: row.error,
    createdAt: row.createdAt.toISOString(),
  };
}

function toRecharge(row: {
  id: string;
  amount: number;
  note: string | null;
  createdBy: string | null;
  createdAt: Date;
}): SmsRechargeDto {
  return {
    id: row.id,
    amount: row.amount,
    note: row.note,
    by: row.createdBy,
    createdAt: row.createdAt.toISOString(),
  };
}
