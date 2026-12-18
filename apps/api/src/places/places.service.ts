import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  DISTRICTS,
  estimateRoadKm,
  nearestDistrict,
  type LatLng,
  type PlaceDto,
} from '@rentbook/types';

/**
 * Address search and road distance.
 * - Search: Barikoi autocomplete (BARIKOI_API_KEY, Bangladesh-specific) or offline district search.
 * - Distance: Google Distance Matrix (GOOGLE_MAPS_API_KEY) or straight-line × road factor.
 */
@Injectable()
export class PlacesService {
  private readonly logger = new Logger(PlacesService.name);

  constructor(private readonly config: ConfigService) {}

  async search(query: string): Promise<PlaceDto[]> {
    const q = query.trim().slice(0, 80);
    if (q.length < 2) return [];
    const barikoi = this.config.get<string>('BARIKOI_API_KEY');
    if (barikoi) {
      try {
        const url = new URL('https://barikoi.xyz/v2/api/search/autocomplete/place');
        url.searchParams.set('api_key', barikoi);
        url.searchParams.set('q', q);
        url.searchParams.set('bangla', 'true');
        const res = await fetch(url, { signal: AbortSignal.timeout(6000) });
        if (res.ok) {
          const data = (await res.json()) as {
            places?: Array<{
              id: number;
              address: string;
              area?: string;
              city?: string;
              latitude: string;
              longitude: string;
            }>;
          };
          const places = (data.places ?? []).slice(0, 8).map((p) => ({
            id: `bk:${p.id}`,
            label: p.address,
            secondary: [p.area, p.city].filter(Boolean).join(', '),
            lat: Number(p.latitude),
            lng: Number(p.longitude),
          }));
          if (places.length) return places;
        }
      } catch (error) {
        this.logger.warn(`Barikoi search failed: ${(error as Error).message}`);
      }
    }
    return this.offlineSearch(q);
  }

  /**
   * Offline fallback: match a district name anywhere in the text. The typed address is kept
   * as the label and the district gives the coordinates.
   */
  private offlineSearch(q: string): PlaceDto[] {
    const lower = q.toLowerCase();
    const words = lower.split(/[\s,]+/).filter((w) => w.length >= 2);
    const matches = DISTRICTS.filter(
      (d) =>
        lower.includes(d.name.toLowerCase()) ||
        lower.includes(d.nameBn) ||
        words.some((w) => d.name.toLowerCase().startsWith(w) || d.nameBn.startsWith(w)),
    );
    const list = (matches.length ? matches : DISTRICTS).slice(0, 8);
    return list.map((d) => {
      const typedHasDistrict = lower.includes(d.name.toLowerCase()) || lower.includes(d.nameBn);
      const isJustDistrict = words.length <= 1 && matches.length > 0;
      return {
        id: `d:${d.slug}:${q}`,
        label:
          isJustDistrict || typedHasDistrict
            ? isJustDistrict
              ? `${d.nameBn} (${d.name})`
              : q
            : `${q}, ${d.nameBn}`,
        secondary: `${d.nameBn} জেলা · ${d.name}`,
        lat: d.lat,
        lng: d.lng,
      };
    });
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
