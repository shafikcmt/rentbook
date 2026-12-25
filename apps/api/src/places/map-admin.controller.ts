import { Body, Controller, Get, Post, Put, UseGuards } from '@nestjs/common';
import { ADMIN_ROLES, AuthGuard, Roles } from '../common/auth.guard';
import { BarikoiService } from './barikoi.service';
import { MapApiInputDto } from './places.dto';

/** Admin → Map: Barikoi key, monthly limit and how many calls were used. */
@Controller('admin/map')
@UseGuards(AuthGuard)
@Roles(...ADMIN_ROLES)
export class MapAdminController {
  constructor(private readonly barikoi: BarikoiService) {}

  @Get()
  view() {
    return this.barikoi.view();
  }

  @Put()
  save(@Body() dto: MapApiInputDto) {
    return this.barikoi.save(dto);
  }

  @Post('test')
  test() {
    return this.barikoi.test();
  }
}
