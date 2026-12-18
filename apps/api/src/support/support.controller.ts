import { Body, Controller, Get, Param, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { TicketStatus } from '@rentbook/types';
import { ADMIN_ROLES, type AuthUser, AuthGuard, CurrentUser, Roles } from '../common/auth.guard';
import { CreateTicketDto, TicketMessageInputDto, TicketStatusDto } from './support.dto';
import { SupportService } from './support.service';

/** Customers and partners: their own tickets. */
@Controller('support')
@UseGuards(AuthGuard)
export class SupportController {
  constructor(private readonly support: SupportService) {}

  @Post()
  create(@CurrentUser() user: AuthUser, @Body() dto: CreateTicketDto) {
    return this.support.create(user.id, dto.subject, dto.body, dto.tripId);
  }

  @Get()
  list(@CurrentUser() user: AuthUser) {
    return this.support.listMine(user.id);
  }

  @Get(':id')
  get(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.support.getMine(user.id, id);
  }

  @Post(':id/messages')
  reply(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() dto: TicketMessageInputDto,
  ) {
    return this.support.replyAsUser(user.id, id, dto.body);
  }
}

/** Admin support inbox. */
@Controller('admin/support')
@UseGuards(AuthGuard)
@Roles(...ADMIN_ROLES)
export class AdminSupportController {
  constructor(private readonly support: SupportService) {}

  @Get()
  list(@Query('status') status?: string, @Query('page') page?: string) {
    const s = (Object.values(TicketStatus) as string[]).includes(status ?? '')
      ? (status as TicketStatus)
      : undefined;
    return this.support.list(s, Math.max(1, Number(page) || 1));
  }

  @Get(':id')
  get(@Param('id') id: string) {
    return this.support.get(id);
  }

  @Post(':id/reply')
  reply(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() dto: TicketMessageInputDto,
  ) {
    return this.support.replyAsStaff(user.id, id, dto.body);
  }

  @Patch(':id')
  status(@Param('id') id: string, @Body() dto: TicketStatusDto) {
    return this.support.setStatus(id, dto.status);
  }
}
