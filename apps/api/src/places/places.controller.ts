import { Controller, Get, Query } from '@nestjs/common';
import { ReverseQueryDto, SearchQueryDto } from './places.dto';
import { PlacesService } from './places.service';

@Controller('places')
export class PlacesController {
  constructor(private readonly places: PlacesService) {}

  /** Address suggestions from the first letter (Bangla, English or Banglish, typos forgiven). */
  @Get('search')
  search(@Query() q: SearchQueryDto) {
    return this.places.search(q.q ?? '', q.lang === 'en' ? 'en' : 'bn');
  }

  /** A readable address for a GPS point ("my location"). */
  @Get('reverse')
  reverse(@Query() q: ReverseQueryDto) {
    return this.places.reverse({ lat: q.lat, lng: q.lng }, q.lang === 'en' ? 'en' : 'bn');
  }
}
