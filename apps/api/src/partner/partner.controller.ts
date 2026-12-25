import { Body, Controller, Delete, Get, Param, Post, Query, Req, UseGuards } from '@nestjs/common';
import type { Request } from 'express';
import { type AuthUser, AuthGuard, CurrentUser, PARTNER_ROLES, Roles } from '../common/auth.guard';
import { PaymentsService } from '../payments/payments.service';
import { clientContext } from '../tracking/client-context';
import { WalletService } from '../wallet/wallet.service';
import { RateDto } from '../ratings/ratings.dto';
import {
  ApplyDto,
  BidDto,
  FleetAssignDto,
  FleetDriverInputDto,
  LocationDto,
  OnlineDto,
  PayDuesDto,
  PayoutRequestDto,
  ReportQueryDto,
  StatusDto,
  VehicleInputDto,
} from './partner.dto';
import { FleetService } from './fleet.service';
import { PartnerService } from './partner.service';

@Controller('partner')
@UseGuards(AuthGuard)
export class PartnerController {
  constructor(
    private readonly partner: PartnerService,
    private readonly wallet: WalletService,
    private readonly payments: PaymentsService,
    private readonly fleetService: FleetService,
  ) {}

  /** Any logged-in user can apply to become an owner/driver. */
  @Post('apply')
  apply(@CurrentUser() user: AuthUser, @Body() dto: ApplyDto, @Req() req: Request) {
    return this.partner.apply(user, dto, clientContext(req));
  }

  @Get('profile')
  profile(@CurrentUser() user: AuthUser) {
    return this.partner.profile(user.id);
  }

  @Post('vehicles')
  @Roles(...PARTNER_ROLES)
  addVehicle(@CurrentUser() user: AuthUser, @Body() dto: VehicleInputDto) {
    return this.partner.addVehicle(user.id, dto);
  }

  @Post('online')
  @Roles(...PARTNER_ROLES)
  online(@CurrentUser() user: AuthUser, @Body() dto: OnlineDto) {
    return this.partner.setOnline(user, dto.online, dto.lat, dto.lng);
  }

  /** Live position, sent every few seconds while online. */
  @Post('location')
  @Roles(...PARTNER_ROLES)
  location(@CurrentUser() user: AuthUser, @Body() dto: LocationDto) {
    return this.partner.updateLocation(user, dto.lat, dto.lng, dto.manual);
  }

  @Get('requests')
  @Roles(...PARTNER_ROLES)
  requests(@CurrentUser() user: AuthUser) {
    return this.partner.openRequests(user);
  }

  /** Which vehicle, place and distance the request list is based on. */
  @Get('requests/info')
  @Roles(...PARTNER_ROLES)
  requestInfo(@CurrentUser() user: AuthUser) {
    return this.partner.requestInfo(user);
  }

  /** Trips I sent a bid on, newest first, with what became of each bid. */
  @Get('bids')
  @Roles(...PARTNER_ROLES)
  bids(@CurrentUser() user: AuthUser) {
    return this.partner.myBids(user.id);
  }

  @Post('requests/:id/accept')
  @Roles(...PARTNER_ROLES)
  accept(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.partner.accept(user, id);
  }

  @Post('requests/:id/bid')
  @Roles(...PARTNER_ROLES)
  bid(@CurrentUser() user: AuthUser, @Param('id') id: string, @Body() dto: BidDto) {
    return this.partner.bid(user, id, dto.amount, dto.message);
  }

  @Post('requests/:id/withdraw')
  @Roles(...PARTNER_ROLES)
  withdraw(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.partner.withdrawBid(user.id, id);
  }

  @Get('trips')
  @Roles(...PARTNER_ROLES)
  trips(@CurrentUser() user: AuthUser) {
    return this.partner.myTrips(user.id);
  }

  @Get('trips/:id')
  @Roles(...PARTNER_ROLES)
  trip(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.partner.getTrip(user.id, id);
  }

  @Post('trips/:id/status')
  @Roles(...PARTNER_ROLES)
  status(@CurrentUser() user: AuthUser, @Param('id') id: string, @Body() dto: StatusDto) {
    return this.partner.updateStatus(user.id, id, dto);
  }

  /** Online trip paid in cash instead: settle it as a cash trip. */
  @Post('trips/:id/cash-received')
  @Roles(...PARTNER_ROLES)
  cashReceived(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.partner.cashReceived(user.id, id);
  }

  @Post('trips/:id/rate')
  @Roles(...PARTNER_ROLES)
  rate(@CurrentUser() user: AuthUser, @Param('id') id: string, @Body() dto: RateDto) {
    return this.partner.rateCustomer(user.id, id, dto.stars, dto.comment);
  }

  @Post('trips/:id/release')
  @Roles(...PARTNER_ROLES)
  release(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.partner.release(user.id, id);
  }

  @Get('wallet')
  @Roles(...PARTNER_ROLES)
  getWallet(@CurrentUser() user: AuthUser) {
    return this.wallet.get(user.id);
  }

  /** Start a bKash, Nagad or card payment for wallet dues. Returns the URL to open. */
  @Post('wallet/pay')
  @Roles(...PARTNER_ROLES)
  pay(@CurrentUser() user: AuthUser, @Body() dto: PayDuesDto) {
    return this.payments.startDuesPayment(user.id, dto.amount, dto.returnTo ?? 'web', dto.method);
  }

  @Get('payouts')
  @Roles(...PARTNER_ROLES)
  payouts(@CurrentUser() user: AuthUser) {
    return this.partner.payouts(user.id);
  }

  /** Withdraw earnings to bKash/Nagad. An admin sends the money and marks it paid. */
  @Post('payouts')
  @Roles(...PARTNER_ROLES)
  requestPayout(@CurrentUser() user: AuthUser, @Body() dto: PayoutRequestDto) {
    return this.partner.requestPayout(user.id, dto.amount, dto.method, dto.account);
  }

  @Post('payouts/:id/cancel')
  @Roles(...PARTNER_ROLES)
  cancelPayout(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.partner.cancelPayout(user.id, id);
  }

  @Get('reports')
  @Roles(...PARTNER_ROLES)
  report(@CurrentUser() user: AuthUser, @Query() q: ReportQueryDto) {
    return this.partner.report(user.id, q.period ?? 'week');
  }

  // ---------------------------------------------------------------- fleet (owners)

  @Get('fleet')
  @Roles('OWNER')
  fleet(@CurrentUser() user: AuthUser) {
    return this.fleetService.fleet(user);
  }

  @Post('fleet/drivers')
  @Roles('OWNER')
  inviteDriver(@CurrentUser() user: AuthUser, @Body() dto: FleetDriverInputDto) {
    return this.fleetService.invite(user, dto);
  }

  @Delete('fleet/drivers/:id')
  @Roles('OWNER')
  removeDriver(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.fleetService.remove(user, id);
  }

  @Post('fleet/vehicles/:id/driver')
  @Roles('OWNER')
  assignDriver(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() dto: FleetAssignDto,
  ) {
    return this.fleetService.assign(user, id, dto.driverId ?? null);
  }
}
