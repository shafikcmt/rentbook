import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  describePoint,
  districtAt,
  estimateRoadKm,
  isAnsweredOffline,
  KNOWN_PLACES,
  searchKnownPlaces,
  suggestPlaces,
  type KnownPlace,
  type LatLng,
  type PlaceDto,
} from '@rentbook/types';
import { BarikoiService } from './barikoi.service';
import { BAZAR_ROWS } from './bazars';
import { POST_OFFICE_ROWS } from './post-offices';

/** Bazars from OpenStreetMap, in the same shape as the shared place list. */
const BAZARS: KnownPlace[] = BAZAR_ROWS.trim()
  .split('\n')
  .map((row, i) => {
    const [name, nameBn, lat, lng] = row.split('|') as [string, string, string, string];
    const point = { lat: Number(lat), lng: Number(lng) };
    return {
      id: `b:${i}`,
      name: name || nameBn,
      nameBn: nameBn || name,
      district: districtAt(point).slug,
      ...point,
    };
  });

/** Smaller places known only by their post office: the pin starts at the upazila. */
const POST_OFFICES: KnownPlace[] = POST_OFFICE_ROWS.trim()
  .split('\n')
  .flatMap((row, i) => {
    const [name, placeId] = row.split('|') as [string, string];
    const at = KNOWN_PLACES.find((p) => p.id === placeId);
    return at
      ? [{ id: `p:${i}`, name, nameBn: name, district: at.district, lat: at.lat, lng: at.lng }]
      : [];
  });

/** Shortest text worth a paid Barikoi call. */
const MIN_PAID_LETTERS = 4;

/**
 * Address search and road distance.
 * - Search: our own free list first (districts, upazilas, busy areas, bazars). Barikoi is
 *   asked only when that has no clear answer, because every call counts against a limit.
 * - Distance: Google Distance Matrix (GOOGLE_MAPS_API_KEY) or straight-line × road factor.
 */
@Injectable()
export class PlacesService {
  private readonly logger = new Logger(PlacesService.name);

  constructor(
    private readonly config: ConfigService,
    private readonly barikoi: BarikoiService,
  ) {}

  /** Suggestions for the address box, from the first letter (Bangla/English, typos forgiven). */
  async search(query: string, locale: 'bn' | 'en' = 'bn', ip?: string): Promise<PlaceDto[]> {
    const q = query.trim().slice(0, 80);
    if (!q) return [];
    const local = suggestPlaces(q, locale, 8);
    const letters = [...q].length;
    const bazars = letters >= 3 ? this.extra(BAZARS, q, locale) : [];
    const answered = isAnsweredOffline(q) || bazars.some((b) => b.sure);
    const remote =
      !answered && letters >= MIN_PAID_LETTERS
        ? (await this.barikoi.search(q, locale, 'search', ip)).places
        : [];
    const own = local.filter((p) => !p.fuzzy);
    // No exact position, so only when nothing better is known.
    const posts =
      !answered && !remote.length && letters >= 3
        ? this.extra(POST_OFFICES, q, locale).map((p) => ({
            ...p,
            place: { ...p.place, approx: true },
          }))
        : [];
    const seen = new Set<string>();
    return [
      ...own.slice(0, remote.length ? 3 : 8),
      ...remote,
      ...[...bazars, ...posts].map((b) => b.place),
      ...local,
    ]
      .filter((p) => {
        const key = p.label.trim().toLowerCase();
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      })
      .slice(0, 8);
  }

  /** Clear matches from one of the bigger server-side lists. */
  private extra(
    list: KnownPlace[],
    q: string,
    locale: 'bn' | 'en',
  ): Array<{ place: PlaceDto; sure: boolean }> {
    return searchKnownPlaces(q, 4, list, false)
      .filter((m) => m.score >= 64)
      .map(({ place, score }) => ({
        sure: score >= 80,
        place: {
          id: place.id,
          label: `${locale === 'en' ? place.name : place.nameBn}, ${describePoint(place, locale).label}`,
          lat: place.lat,
          lng: place.lng,
        },
      }));
  }

  /** Readable address for a GPS point: Barikoi, or the nearest known area. */
  async reverse(point: LatLng, locale: 'bn' | 'en' = 'bn', ip?: string): Promise<PlaceDto> {
    const found = await this.barikoi.reverse(point, locale, ip);
    if (found) return found;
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
    return districtAt(point).name;
  }
}
