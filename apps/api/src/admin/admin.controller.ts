import {
  Body,
  Controller,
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
import {
  AdjustDto,
  AssignDto,
  CancelDto,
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
  ) {}

  @Get('stats')
  stats() {
    return this.admin.stats();
  }

  @Get('partners')
  partners(@Query('status') status?: string, @Query('q') q?: string) {
    return this.admin.partners({ status, q });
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
}
