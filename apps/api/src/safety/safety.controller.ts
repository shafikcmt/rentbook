import { Body, Controller, Delete, Get, Param, Post, Put, UseGuards } from '@nestjs/common';
import { type AuthUser, AuthGuard, CurrentUser } from '../common/auth.guard';
import { ContactDto, SosDto } from './safety.dto';
import { SafetyService } from './safety.service';

@Controller()
export class SafetyController {
  constructor(private readonly safety: SafetyService) {}

  /** SOS during a trip: alerts the RentBook team and the emergency contact. */
  @Post('safety/sos')
  @UseGuards(AuthGuard)
  sos(@CurrentUser() user: AuthUser, @Body() dto: SosDto) {
    return this.safety.sos(user.id, dto.tripId, dto.lat, dto.lng);
  }

  @Put('safety/contact')
  @UseGuards(AuthGuard)
  contact(@CurrentUser() user: AuthUser, @Body() dto: ContactDto) {
    return this.safety.setContact(user.id, dto.name, dto.phone);
  }

  /** Turn on the live trip link (customer or driver of the trip). */
  @Post('trips/:id/share')
  @UseGuards(AuthGuard)
  share(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.safety.share(user.id, id);
  }

  @Delete('trips/:id/share')
  @UseGuards(AuthGuard)
  stopSharing(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.safety.stopSharing(user.id, id);
  }

  /** Public: what family sees when they open a shared trip link. */
  @Get('share/:token')
  shared(@Param('token') token: string) {
    return this.safety.shared(token);
  }
}
