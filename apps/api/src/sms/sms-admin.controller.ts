import { Body, Controller, Delete, Get, Param, Post, Put, Query, UseGuards } from '@nestjs/common';
import { ADMIN_ROLES, AuthGuard, CurrentUser, Roles, type AuthUser } from '../common/auth.guard';
import { SmsAdminService } from './sms-admin.service';
import { SmsGatewayDto, SmsRechargeInputDto, SmsTestDto } from './sms.dto';

/** Admin → SMS: gateway settings, SMS report with cost, recharges. */
@Controller('admin/sms')
@UseGuards(AuthGuard)
@Roles(...ADMIN_ROLES)
export class SmsAdminController {
  constructor(private readonly sms: SmsAdminService) {}

  @Get('summary')
  summary(@Query('period') period?: string) {
    return this.sms.summary(period);
  }

  @Get('logs')
  logs(
    @Query('period') period?: string,
    @Query('purpose') purpose?: string,
    @Query('page') page?: string,
  ) {
    return this.sms.logs(period, purpose, Number(page) || 1);
  }

  @Get('balance')
  balance() {
    return this.sms.balance();
  }

  @Get('gateway')
  gateway() {
    return this.sms.gateway();
  }

  @Put('gateway')
  saveGateway(@Body() dto: SmsGatewayDto) {
    return this.sms.saveGateway(dto);
  }

  @Post('test')
  test(@Body() dto: SmsTestDto) {
    return this.sms.test(dto.phone);
  }

  @Post('recharges')
  addRecharge(@Body() dto: SmsRechargeInputDto, @CurrentUser() user: AuthUser) {
    return this.sms.addRecharge(dto, user);
  }

  @Delete('recharges/:id')
  removeRecharge(@Param('id') id: string) {
    return this.sms.removeRecharge(id);
  }
}
