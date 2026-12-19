import { Body, Controller, Delete, Get, Param, Post, Query, UseGuards } from '@nestjs/common';
import { type AuthUser, AuthGuard, CurrentUser } from '../common/auth.guard';
import { BusinessInputDto, MemberDto } from './business.dto';
import { BusinessService } from './business.service';

/** Business account for the customer side (website and app). */
@Controller('business')
@UseGuards(AuthGuard)
export class BusinessController {
  constructor(private readonly business: BusinessService) {}

  @Get()
  get(@CurrentUser() user: AuthUser) {
    return this.business.get(user.id);
  }

  @Post()
  apply(@CurrentUser() user: AuthUser, @Body() dto: BusinessInputDto) {
    return this.business.apply(user.id, dto);
  }

  @Post('members')
  addMember(@CurrentUser() user: AuthUser, @Body() dto: MemberDto) {
    return this.business.addMember(user.id, dto.phone, dto.name);
  }

  @Delete('members/:id')
  removeMember(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.business.removeMember(user.id, id);
  }

  @Get('statement')
  statement(@CurrentUser() user: AuthUser, @Query('month') month?: string) {
    return this.business.myStatement(user.id, month);
  }
}
