import { Body, Controller, Get, Header, Patch, UseGuards } from '@nestjs/common';
import { ADMIN_ROLES, AuthGuard, Roles } from '../common/auth.guard';
import { SettingsService } from './settings.service';

@Controller('settings')
export class SettingsController {
  constructor(private readonly settings: SettingsService) {}

  /** Tracking IDs and contact numbers for the public website. */
  @Get('public')
  @Header('Cache-Control', 'public, max-age=60')
  getPublic() {
    return this.settings.getPublic();
  }

  @Get()
  @UseGuards(AuthGuard)
  @Roles(...ADMIN_ROLES)
  getAll() {
    return this.settings.getAdmin();
  }

  @Patch()
  @UseGuards(AuthGuard)
  @Roles(...ADMIN_ROLES)
  update(@Body() body: Record<string, unknown>) {
    return this.settings.update(body);
  }
}
