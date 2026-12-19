import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ADMIN_ROLES, AuthGuard, Roles } from '../common/auth.guard';
import { WalletService } from '../wallet/wallet.service';
import { ApproveBusinessDto, LimitDto, MarkPaidDto } from '../business/business.dto';
import { BusinessService } from '../business/business.service';
import { ChatService } from '../chat/chat.service';
import { InsightsService } from '../insights/insights.service';
import { ResolveDto } from '../safety/safety.dto';
import { SafetyService } from '../safety/safety.service';
import {
  AdjustDto,
  AdminAddDriverDto,
  AdminEditPartnerDto,
  AdminEditVehicleDto,
  AssignDto,
  CancelDto,
  FixRouteDto,
  PayoutPaidDto,
  LeadUpdateDto,
  RejectDto,
  UserStatusDto,
  WalletSettingsDto,
} from './admin.dto';
import { AdminService } from './admin.service';

@Controller('admin')
@UseGuards(AuthGuard)
@Roles(...ADMIN_ROLES)
export class AdminController {
  constructor(
    private readonly admin: AdminService,
    private readonly wallet: WalletService,
    private readonly business: BusinessService,
    private readonly safety: SafetyService,
    private readonly chat: ChatService,
    private readonly insights: InsightsService,
  ) {}

  @Get('stats')
  stats() {
    return this.admin.stats();
  }

  @Get('partners')
  partners(@Query('status') status?: string, @Query('q') q?: string) {
    return this.admin.partners({ status, q });
  }

  /** Field sign-up: create an approved driver with their vehicle. */
  @Post('partners')
  addDriver(@Body() dto: AdminAddDriverDto) {
    return this.admin.addDriver(dto);
  }

  @Patch('partners/:id')
  editPartner(@Param('id') id: string, @Body() dto: AdminEditPartnerDto) {
    return this.admin.updatePartner(id, dto);
  }

  /** Deletes someone without history; deactivates anyone with trips or money records. */
  @Delete('partners/:id')
  removePartner(@Param('id') id: string) {
    return this.admin.removePartner(id);
  }

  @Patch('vehicles/:id')
  editVehicle(@Param('id') id: string, @Body() dto: AdminEditVehicleDto) {
    return this.admin.updateVehicle(id, dto);
  }

  @Delete('vehicles/:id')
  removeVehicle(@Param('id') id: string) {
    return this.admin.removeVehicle(id);
  }

  @Post('partners/:id/approve')
  approve(@Param('id') id: string) {
    return this.admin.approvePartner(id);
  }

  @Post('partners/:id/reject')
  reject(@Param('id') id: string, @Body() dto: RejectDto) {
    return this.admin.rejectPartner(id, dto.reason);
  }

  @Post('users/:id/status')
  userStatus(@Param('id') id: string, @Body() dto: UserStatusDto) {
    return this.admin.setUserStatus(id, dto.status);
  }

  @Post('vehicles/:id/approve')
  approveVehicle(@Param('id') id: string) {
    return this.admin.setVehicleStatus(id, 'ACTIVE');
  }

  @Post('vehicles/:id/reject')
  rejectVehicle(@Param('id') id: string, @Body() dto: RejectDto) {
    return this.admin.setVehicleStatus(id, 'REJECTED', dto.reason);
  }

  @Get('vehicles/available')
  available(@Query('type') type: string) {
    return this.admin.availableVehicles(type);
  }

  @Get('trips')
  trips(
    @Query('status') status?: string,
    @Query('q') q?: string,
    @Query('page', new ParseIntPipe({ optional: true })) page?: number,
  ) {
    return this.admin.trips({ status, q, page });
  }

  @Post('trips/:id/cancel')
  cancel(@Param('id') id: string, @Body() dto: CancelDto) {
    return this.admin.cancelTrip(id, dto.reason);
  }

  @Post('trips/:id/assign')
  assign(@Param('id') id: string, @Body() dto: AssignDto) {
    return this.admin.assignTrip(id, dto.vehicleId);
  }

  @Get('wallets')
  wallets(@Query('filter') filter?: string, @Query('q') q?: string) {
    return this.admin.wallets({ filter, q });
  }

  @Get('wallets/:userId')
  walletDetail(@Param('userId') userId: string) {
    return this.wallet.get(userId);
  }

  @Post('wallets/:userId/adjust')
  adjust(@Param('userId') userId: string, @Body() dto: AdjustDto) {
    return this.admin.adjustWallet(userId, dto.amount, dto.note);
  }

  @Patch('wallets/:userId')
  updateWallet(@Param('userId') userId: string, @Body() dto: WalletSettingsDto) {
    return this.admin.updateWallet(userId, dto);
  }

  @Get('leads')
  leads(@Query('contacted') contacted?: string) {
    return this.admin.leads({ contacted });
  }

  @Patch('leads/:id')
  updateLead(@Param('id') id: string, @Body() dto: LeadUpdateDto) {
    return this.admin.updateLead(id, dto.contacted);
  }

  // ---------------------------------------------------------------- Phase 3

  /** Read-only chat of a trip, for disputes. */
  @Get('trips/:id/chat')
  tripChat(@Param('id') id: string) {
    return this.chat.forAdmin(id);
  }

  @Get('analytics')
  analytics(@Query('days', new ParseIntPipe({ optional: true })) days?: number) {
    return this.insights.analytics(days ?? 30);
  }

  @Get('insights/routes')
  routes() {
    return this.insights.routes();
  }

  /** Turn a popular long route into a fixed fare. */
  @Post('insights/routes/fix')
  fixRoute(@Body() dto: FixRouteDto) {
    return this.insights.fixRoute(dto);
  }

  @Get('payouts')
  payouts(@Query('status') status?: string) {
    return this.admin.payouts(status);
  }

  @Post('payouts/:id/paid')
  payoutPaid(@Param('id') id: string, @Body() dto: PayoutPaidDto) {
    return this.admin.payoutPaid(id, dto.reference);
  }

  @Post('payouts/:id/reject')
  payoutReject(@Param('id') id: string, @Body() dto: RejectDto) {
    return this.admin.payoutReject(id, dto.reason);
  }

  @Get('sos')
  sos(@Query('status') status?: string) {
    return this.safety.listSos(status);
  }

  @Post('sos/:id/resolve')
  resolveSos(@Param('id') id: string, @Body() dto: ResolveDto) {
    return this.safety.resolveSos(id, dto.note);
  }

  @Get('flags')
  flags(@Query('resolved') resolved?: string) {
    return this.safety.listFlags(resolved);
  }

  @Post('flags/:id/resolve')
  resolveFlag(@Param('id') id: string) {
    return this.safety.resolveFlag(id);
  }

  @Get('businesses')
  businesses(@Query('status') status?: string) {
    return this.business.list(status);
  }

  @Post('businesses/:id/approve')
  approveBusiness(@Param('id') id: string, @Body() dto: ApproveBusinessDto) {
    return this.business.approve(id, dto.creditLimit);
  }

  @Post('businesses/:id/reject')
  rejectBusiness(@Param('id') id: string, @Body() dto: RejectDto) {
    return this.business.reject(id, dto.reason);
  }

  @Patch('businesses/:id')
  businessLimit(@Param('id') id: string, @Body() dto: LimitDto) {
    return this.business.setLimit(id, dto.creditLimit);
  }

  @Get('businesses/:id/statement')
  businessStatement(@Param('id') id: string, @Query('month') month?: string) {
    return this.business.statement(id, month);
  }

  @Post('businesses/:id/mark-paid')
  businessPaid(@Param('id') id: string, @Body() dto: MarkPaidDto) {
    return this.business.markPaid(id, dto.month);
  }
}
