import { Controller, Get, Query, Req } from '@nestjs/common';
import type { Request } from 'express';
import { clientContext } from '../tracking/client-context';
import { ReverseQueryDto, SearchQueryDto } from './places.dto';
import { PlacesService } from './places.service';

/** Cloudflare's own header can't be faked by the visitor; X-Forwarded-For can. */
const visitorIp = (req: Request) =>
  (req.headers['cf-connecting-ip'] as string | undefined) ?? clientContext(req).ip;

@Controller('places')
export class PlacesController {
  constructor(private readonly places: PlacesService) {}

  /** Address suggestions from the first letter (Bangla, English or Banglish, typos forgiven). */
  @Get('search')
  search(@Query() q: SearchQueryDto, @Req() req: Request) {
    return this.places.search(q.q ?? '', q.lang === 'en' ? 'en' : 'bn', visitorIp(req));
  }

  /** A readable address for a GPS point ("my location"). */
  @Get('reverse')
  reverse(@Query() q: ReverseQueryDto, @Req() req: Request) {
    return this.places.reverse(
      { lat: q.lat, lng: q.lng },
      q.lang === 'en' ? 'en' : 'bn',
      visitorIp(req),
    );
  }
}
