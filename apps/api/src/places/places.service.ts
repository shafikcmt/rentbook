import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  describePoint,
  estimateRoadKm,
  nearestDistrict,
  suggestPlaces,
  type LatLng,
  type PlaceDto,
} from '@rentbook/types';

/**
 * Address search and road distance.
 * - Search: offline smart search (packages/types place-search) + Barikoi autocomplete (BARIKOI_API_KEY).
 * - Distance: Google Distance Matrix (GOOGLE_MAPS_API_KEY) or straight-line × road factor.
 */
@Injectable()
export class PlacesService {
  private readonly logger = new Logger(PlacesService.name);

  constructor(private readonly config: ConfigService) {}

  /**
   * Suggestions for the address box. Our own list (districts + busy areas, Bangla/English,
   * typos forgiven) answers from the first letter; Barikoi adds street-level results from
   * 3 letters when BARIKOI_API_KEY is set.
   */
  async search(query: string, locale: 'bn' | 'en' = 'bn'): Promise<PlaceDto[]> {
    const q = query.trim().slice(0, 80);
    if (!q) return [];
    const local = suggestPlaces(q, locale, 8);
    const remote = [...q].length >= 3 ? await this.barikoiSearch(q) : [];
    if (!remote.length) return local;
    // Clear local matches first (areas/districts), then Barikoi's streets, then typo guesses.
    const strong = local.filter((p) => !p.fuzzy).slice(0, 3);
    const seen = new Set<string>();
    return [...strong, ...remote, ...local]
      .filter((p) => {
        const key = p.label.trim().toLowerCase();
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      })
      .slice(0, 8);
  }

  private async barikoiSearch(q: string): Promise<PlaceDto[]> {
    const key = this.config.get<string>('BARIKOI_API_KEY');
    if (!key) return [];
    try {
      const url = new URL('https://barikoi.xyz/v2/api/search/autocomplete/place');
      url.searchParams.set('api_key', key);
      url.searchParams.set('q', q);
      url.searchParams.set('bangla', 'true');
      const res = await fetch(url, { signal: AbortSignal.timeout(5000) });
      if (!res.ok) return [];
      const data = (await res.json()) as {
        places?: Array<{
          id: number;
          address: string;
          address_bn?: string;
          area?: string;
          city?: string;
          latitude: string;
          longitude: string;
        }>;
      };
      return (data.places ?? []).slice(0, 6).map((p) => ({
        id: `bk:${p.id}`,
        label: p.address,
        secondary: [p.area, p.city].filter(Boolean).join(', '),
        lat: Number(p.latitude),
        lng: Number(p.longitude),
      }));
    } catch (error) {
      this.logger.warn(`Barikoi search failed: ${(error as Error).message}`);
      return [];
    }
  }

  /** Readable address for a GPS point: Barikoi reverse geocode, or the nearest known area. */
  async reverse(point: LatLng, locale: 'bn' | 'en' = 'bn'): Promise<PlaceDto> {
    const key = this.config.get<string>('BARIKOI_API_KEY');
    if (key) {
      try {
        const url = new URL('https://barikoi.xyz/v2/api/search/reverse/geocode');
        url.searchParams.set('api_key', key);
        url.searchParams.set('latitude', String(point.lat));
        url.searchParams.set('longitude', String(point.lng));
        for (const flag of ['district', 'area', 'address', 'bangla'])
          url.searchParams.set(flag, 'true');
        const res = await fetch(url, { signal: AbortSignal.timeout(5000) });
        if (res.ok) {
          const data = (await res.json()) as {
            place?: {
              address?: string;
              address_bn?: string;
              area?: string;
              area_bn?: string;
              city?: string;
              city_bn?: string;
            };
          };
          const p = data.place;
          const address = locale === 'bn' ? p?.address_bn || p?.address : p?.address;
          if (address) {
            const area = locale === 'bn' ? p?.area_bn || p?.area : p?.area;
            const city = locale === 'bn' ? p?.city_bn || p?.city : p?.city;
            return {
              id: `rev:${point.lat},${point.lng}`,
              label: address,
              secondary: [area, city].filter(Boolean).join(', '),
              ...point,
            };
          }
        }
      } catch (error) {
        this.logger.warn(`Barikoi reverse failed: ${(error as Error).message}`);
      }
    }
    const d = describePoint(point, locale);
    return { id: `rev:${point.lat},${point.lng}`, label: d.label, ...point };
  }

  /** Road distance in km between two points. */
  async distanceKm(from: LatLng, to: LatLng): Promise<number> {
    const key = this.config.get<string>('GOOGLE_MAPS_API_KEY');
    if (key) {
      try {
        const url = new URL('https://maps.googleapis.com/maps/api/distancematrix/json');
        url.searchParams.set('origins', `${from.lat},${from.lng}`);
        url.searchParams.set('destinations', `${to.lat},${to.lng}`);
        url.searchParams.set('key', key);
        const res = await fetch(url, { signal: AbortSignal.timeout(6000) });
        const data = (await res.json()) as {
          rows?: Array<{ elements?: Array<{ status: string; distance?: { value: number } }> }>;
        };
        const el = data.rows?.[0]?.elements?.[0];
        if (el?.status === 'OK' && el.distance)
          return Math.max(1, Math.round(el.distance.value / 100) / 10);
      } catch (error) {
        this.logger.warn(`Distance Matrix failed: ${(error as Error).message}`);
      }
    }
    return estimateRoadKm(from, to);
  }

  areaOf(point: LatLng): string {
    return nearestDistrict(point).name;
  }
}
