import { Controller, Get, ParseFloatPipe, Query } from '@nestjs/common';
import type { VehicleType } from '../generated/prisma/client';
import { FaresService } from './fares.service';

@Controller('fares')
export class FaresController {
  constructor(private readonly fares: FaresService) {}

  @Get()
  list() {
    return this.fares.listActive();
  }

  @Get('estimate')
  estimate(
    @Query('vehicleType') vehicleType: VehicleType,
    @Query('distanceKm', ParseFloatPipe) distanceKm: number,
  ) {
    return this.fares.estimate(vehicleType, distanceKm);
  }
}
