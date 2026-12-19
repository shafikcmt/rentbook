import { Controller, Get, Query } from '@nestjs/common';
import { NearbyQueryDto } from './trips.dto';
import { TripsService } from './trips.service';

/** Public: free vehicles near a pickup, for the booking form. */
@Controller('nearby')
export class NearbyController {
  constructor(private readonly trips: TripsService) {}

  @Get()
  nearby(@Query() q: NearbyQueryDto) {
    return this.trips.nearby(q.vehicleType, q.lat, q.lng);
  }
}
