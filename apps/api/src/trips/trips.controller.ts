import { Body, Controller, Get, Param, Post, Req, UseGuards } from '@nestjs/common';
import type { Request } from 'express';
import { type AuthUser, AuthGuard, CurrentUser } from '../common/auth.guard';
import { clientContext } from '../tracking/client-context';
import { PaymentsService } from '../payments/payments.service';
import { RateDto } from '../ratings/ratings.dto';
import { CancelTripDto, CreateTripDto, PayTripDto } from './trips.dto';
import { TripsService } from './trips.service';

/** Customer trip endpoints. Any logged-in user can book. */
@Controller('trips')
@UseGuards(AuthGuard)
export class TripsController {
  constructor(
    private readonly trips: TripsService,
    private readonly payments: PaymentsService,
  ) {}

  @Post()
  create(@CurrentUser() user: AuthUser, @Body() dto: CreateTripDto, @Req() req: Request) {
    return this.trips.create(user, dto, clientContext(req, dto.tracking));
  }

  @Get()
  list(@CurrentUser() user: AuthUser) {
    return this.trips.listMine(user.id);
  }

  @Get(':id')
  get(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.trips.getMine(user.id, id);
  }

  @Post(':id/cancel')
  cancel(@CurrentUser() user: AuthUser, @Param('id') id: string, @Body() dto: CancelTripDto) {
    return this.trips.cancel(user.id, id, dto.reason);
  }

  @Post(':id/bids/:bidId/accept')
  acceptBid(@CurrentUser() user: AuthUser, @Param('id') id: string, @Param('bidId') bidId: string) {
    return this.trips.acceptBid(user.id, id, bidId);
  }

  @Post(':id/rate')
  rate(@CurrentUser() user: AuthUser, @Param('id') id: string, @Body() dto: RateDto) {
    return this.trips.rateDriver(user.id, id, dto.stars, dto.comment);
  }

  /** Start an online payment (bKash, Nagad or card) for a completed ONLINE trip. Returns the URL to open. */
  @Post(':id/pay')
  pay(@CurrentUser() user: AuthUser, @Param('id') id: string, @Body() dto: PayTripDto) {
    return this.payments.startTripPayment(user.id, id, dto.returnTo ?? 'web', dto.method);
  }
}
