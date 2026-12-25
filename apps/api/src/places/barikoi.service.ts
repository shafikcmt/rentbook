import { Inject, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  billingMonth,
  type LatLng,
  type MapApiKind,
  type MapApiTestDto,
  type MapApiViewDto,
  type PlaceDto,
} from '@rentbook/types';
import type { Redis } from 'ioredis';
import { PrismaService } from '../prisma/prisma.service';
import { REDIS } from '../redis/redis.module';
import { decryptSecret, encryptSecret } from '../sms/sms-gateway';
import { SmsService } from '../sms/sms.service';
import type { MapApiInputDto } from './places.dto';

const SETTING_KEY = 'map_barikoi';
const BASE = 'https://barikoi.xyz/v2/api/search';
/** Barikoi's free plan. Changed in Admin → Map. */
const DEFAULT_LIMIT = 3000;
/** One visitor can't use up the whole month (mobile networks share IPs, so not too low). */
const CALLS_PER_IP_HOUR = 60;
const KINDS: MapApiKind[] = ['search', 'reverse', 'test'];

/** Saved in the `Setting` table (API key encrypted, same as the SMS gateway). */
interface StoredMapApi {
  enabled: boolean;
  apiKeyEnc: string;
  monthlyLimit: number;
}

interface ActiveMapApi {
  source: MapApiViewDto['active'];
  key: string;
  limit: number;
}

const bdDay = (d = new Date()) => new Date(d.getTime() + 6 * 3_600_000).toISOString().slice(0, 10);

/**
 * Barikoi address API. The key is set in Admin → Map (`.env` BARIKOI_API_KEY as fallback).
 * Every call is counted; at the monthly limit it stops and our own free list answers alone.
 */
@Injectable()
export class BarikoiService {
  private readonly logger = new Logger(BarikoiService.name);
  private cache: { at: number; value: ActiveMapApi } | null = null;
  private lastError: string | null = null;

  constructor(
    private readonly config: ConfigService,
    private readonly prisma: PrismaService,
    private readonly sms: SmsService,
    @Inject(REDIS) private readonly redis: Redis,
  ) {}

  // ---------- Settings ----------

  private async stored(): Promise<StoredMapApi | null> {
    const row = await this.prisma.setting.findUnique({ where: { key: SETTING_KEY } });
    if (!row) return null;
    try {
      return JSON.parse(row.value) as StoredMapApi;
    } catch {
      return null;
    }
  }

  private async active(): Promise<ActiveMapApi> {
    if (this.cache && Date.now() - this.cache.at < 30_000) return this.cache.value;
    const saved = await this.stored();
    const limit = saved?.monthlyLimit ?? DEFAULT_LIMIT;
    const key = saved?.apiKeyEnc ? decryptSecret(saved.apiKeyEnc, this.sms.secret) : null;
    const env = this.config.get<string>('BARIKOI_API_KEY', '');
    const value: ActiveMapApi =
      saved?.enabled && key
        ? { source: 'admin', key, limit }
        : !saved && env
          ? { source: 'env', key: env, limit }
          : { source: 'off', key: '', limit };
    this.cache = { at: Date.now(), value };
    return value;
  }

  async view(): Promise<MapApiViewDto> {
    const saved = await this.stored();
    const active = await this.active();
    const key = saved?.apiKeyEnc ? decryptSecret(saved.apiKeyEnc, this.sms.secret) : null;
    const month = billingMonth(new Date());
    const rows = await this.monthRows(month);
    const used = rows.reduce((n, r) => n + r.calls, 0);
    const days = new Map<string, number>();
    for (const r of rows) days.set(r.day, (days.get(r.day) ?? 0) + r.calls);
    return {
      enabled: saved?.enabled ?? active.source === 'env',
      keyHint: key ? key.slice(-4) : null,
      keyUnreadable: Boolean(saved?.apiKeyEnc) && !key,
      active: active.source,
      monthlyLimit: active.limit,
      month,
      used,
      left: Math.max(0, active.limit - used),
      failed: rows.reduce((n, r) => n + r.failed, 0),
      today: days.get(bdDay()) ?? 0,
      lastError: this.lastError,
      byKind: KINDS.map((kind) => ({
        kind,
        calls: rows.filter((r) => r.kind === kind).reduce((n, r) => n + r.calls, 0),
      })),
      days: [...days].sort().map(([date, calls]) => ({ date, calls })),
    };
  }

  async save(dto: MapApiInputDto): Promise<MapApiViewDto> {
    const saved = await this.stored();
    const newKey = dto.apiKey?.trim();
    const value: StoredMapApi = {
      enabled: dto.enabled,
      apiKeyEnc: newKey ? encryptSecret(newKey, this.sms.secret) : (saved?.apiKeyEnc ?? ''),
      monthlyLimit: dto.monthlyLimit,
    };
    await this.prisma.setting.upsert({
      where: { key: SETTING_KEY },
      update: { value: JSON.stringify(value) },
      create: { key: SETTING_KEY, value: JSON.stringify(value) },
    });
    this.cache = null;
    this.lastError = null;
    return this.view();
  }

  /** One real search, so the admin sees whether the key works. Counts as a call. */
  async test(): Promise<MapApiTestDto> {
    this.cache = null;
    const { places, error } = await this.search('মিরপুর ১০', 'bn', 'test');
    return { ok: !error && places.length > 0, found: places.length, error };
  }

  // ---------- Usage ----------

  private monthRows(month: string) {
    return this.prisma.mapApiUsage.findMany({ where: { day: { startsWith: `${month}-` } } });
  }

  private count(kind: MapApiKind, field: 'calls' | 'failed') {
    const day = bdDay();
    return this.prisma.mapApiUsage.upsert({
      where: { day_kind: { day, kind } },
      update: { [field]: { increment: 1 } },
      create: { day, kind, [field]: 1 },
    });
  }

  private async visitorMayCall(ip: string | undefined): Promise<boolean> {
    if (!ip) return true;
    const key = `barikoi:ip:${ip}`;
    const n = await this.redis.incr(key);
    if (n === 1) await this.redis.expire(key, 3600);
    return n <= CALLS_PER_IP_HOUR;
  }

  /** Never throws: without an answer the free list is used. */
  private async call<T>(
    kind: MapApiKind,
    path: string,
    params: Record<string, string>,
    ip?: string,
  ): Promise<{ data: T | null; error: string | null }> {
    try {
      const { key, limit } = await this.active();
      if (!key) return { data: null, error: 'OFF' };
      const used = (await this.monthRows(billingMonth(new Date()))).reduce(
        (n, r) => n + r.calls,
        0,
      );
      if (used >= limit) return { data: null, error: 'LIMIT' };
      if (kind !== 'test' && !(await this.visitorMayCall(ip)))
        return { data: null, error: 'TOO_MANY' };

      await this.count(kind, 'calls');
      const url = new URL(`${BASE}/${path}`);
      for (const [k, v] of Object.entries({ api_key: key, ...params })) url.searchParams.set(k, v);
      try {
        const res = await fetch(url, { signal: AbortSignal.timeout(5000) });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = (await res.json()) as T;
        this.lastError = null;
        return { data, error: null };
      } catch (e) {
        // Only the message: the URL holds the key.
        this.lastError = (e as Error).message.replaceAll(key, '••••').slice(0, 200);
        this.logger.warn(`Barikoi ${kind} failed: ${this.lastError}`);
        await this.count(kind, 'failed');
        return { data: null, error: this.lastError };
      }
    } catch (e) {
      this.logger.warn(`Barikoi skipped: ${(e as Error).message}`);
      return { data: null, error: 'SKIPPED' };
    }
  }

  // ---------- Address API ----------

  async search(
    q: string,
    locale: 'bn' | 'en',
    kind: 'search' | 'test' = 'search',
    ip?: string,
  ): Promise<{ places: PlaceDto[]; error: string | null }> {
    const { data, error } = await this.call<{
      places?: Array<{
        id: number;
        address: string;
        address_bn?: string;
        area?: string;
        city?: string;
        latitude: string | number;
        longitude: string | number;
      }>;
    }>(kind, 'autocomplete/place', { q, bangla: 'true' }, ip);
    const places = (data?.places ?? [])
      .slice(0, 6)
      .map((p) => ({
        id: `bk:${p.id}`,
        label: (locale === 'bn' && p.address_bn) || p.address,
        secondary: [p.area, p.city].filter(Boolean).join(', '),
        lat: Number(p.latitude),
        lng: Number(p.longitude),
      }))
      .filter((p) => p.label && Number.isFinite(p.lat) && Number.isFinite(p.lng) && p.lat !== 0);
    return { places, error };
  }

  async reverse(point: LatLng, locale: 'bn' | 'en', ip?: string): Promise<PlaceDto | null> {
    const { data } = await this.call<{
      place?: {
        address?: string;
        address_bn?: string;
        area?: string;
        area_bn?: string;
        city?: string;
        city_bn?: string;
      };
    }>(
      'reverse',
      'reverse/geocode',
      {
        latitude: String(point.lat),
        longitude: String(point.lng),
        district: 'true',
        area: 'true',
        address: 'true',
        bangla: 'true',
      },
      ip,
    );
    const p = data?.place;
    const bn = locale === 'bn';
    const label = bn ? p?.address_bn || p?.address : p?.address;
    if (!label) return null;
    const area = bn ? p?.area_bn || p?.area : p?.area;
    const city = bn ? p?.city_bn || p?.city : p?.city;
    return {
      id: `rev:${point.lat},${point.lng}`,
      label,
      secondary: [area, city].filter(Boolean).join(', '),
      ...point,
    };
  }
}
