import { Body, Controller, Get, Param, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { ADMIN_ROLES, AuthGuard, Roles } from '../common/auth.guard';
import { FareInputDto, FareUpdateDto, QuoteDto } from './fares.dto';
import { FaresService } from './fares.service';

@Controller('fares')
export class FaresController {
  constructor(private readonly fares: FaresService) {}

  @Get()
  list() {
    return this.fares.listActive();
  }

  /** Price preview for the booking form (no login needed). */
  @Get('quote')
  async quote(@Query() q: QuoteDto) {
    const {
      fareId: _f,
      commissionPct: _c,
      ...quote
    } = await this.fares.quote({
      vehicleType: q.vehicleType,
      tripType: q.tripType,
      pickup: { lat: q.pickupLat, lng: q.pickupLng },
      drop: { lat: q.dropLat, lng: q.dropLng },
      waitHours: q.waitHours,
    });
    return quote;
  }

  @Get('all')
  @UseGuards(AuthGuard)
  @Roles(...ADMIN_ROLES)
  listAll() {
    return this.fares.listAll();
  }

  @Post()
  @UseGuards(AuthGuard)
  @Roles(...ADMIN_ROLES)
  create(@Body() dto: FareInputDto) {
    return this.fares.create({
      ...dto,
      fromArea: dto.fromArea || null,
      toArea: dto.toArea || null,
    });
  }

  @Patch(':id')
  @UseGuards(AuthGuard)
  @Roles(...ADMIN_ROLES)
  update(@Param('id') id: string, @Body() dto: FareUpdateDto) {
    return this.fares.update(id, dto);
  }
}
