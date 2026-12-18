import type { FareDto } from '@rentbook/types';

const API_URL = (process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000').replace(/\/$/, '');

/** Public fare table for landing pages ("starts from ৳…"). Cached for 10 minutes. */
export async function getFares(): Promise<FareDto[]> {
  try {
    const res = await fetch(`${API_URL}/api/v1/fares`, {
      next: { revalidate: 600 },
      signal: AbortSignal.timeout(3000),
    });
    return res.ok ? ((await res.json()) as FareDto[]) : [];
  } catch {
    return [];
  }
}
