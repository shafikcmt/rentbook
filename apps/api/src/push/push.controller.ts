import { BadRequestException, Body, Controller, Post, UseGuards } from '@nestjs/common';
import { IsIn, IsOptional, IsString, MaxLength } from 'class-validator';
import { type AuthUser, AuthGuard, CurrentUser } from '../common/auth.guard';
import { PushService } from './push.service';

export class PushTokenDto {
  @IsString() @MaxLength(200) token: string;
  @IsIn(['customer', 'driver']) app: 'customer' | 'driver';
  @IsOptional() @IsIn(['android', 'ios', 'web']) platform?: string;
}

export class PushTokenRemoveDto {
  @IsString() @MaxLength(200) token: string;
}

@Controller('push')
@UseGuards(AuthGuard)
export class PushController {
  constructor(private readonly push: PushService) {}

  @Post('register')
  async register(@CurrentUser() user: AuthUser, @Body() dto: PushTokenDto) {
    if (!this.push.isValidToken(dto.token)) throw new BadRequestException('Invalid push token');
    await this.push.register(user.id, dto.token, dto.app, dto.platform);
    return { ok: true };
  }

  @Post('unregister')
  async unregister(@CurrentUser() user: AuthUser, @Body() dto: PushTokenRemoveDto) {
    await this.push.unregister(user.id, dto.token);
    return { ok: true };
  }
}
