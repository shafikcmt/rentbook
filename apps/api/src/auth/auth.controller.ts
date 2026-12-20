import { Body, Controller, Get, HttpCode, Patch, Post, UseGuards } from '@nestjs/common';
import { type AuthUser, AuthGuard, CurrentUser } from '../common/auth.guard';
import {
  LoginDto,
  PhoneDto,
  RefreshDto,
  RequestOtpDto,
  SocialDto,
  UpdateMeDto,
  VerifyOtpDto,
} from './auth.dto';
import { AuthService } from './auth.service';

@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  /** Step 1: tells the app whether to ask for a password or send a one-time code */
  @Post('start')
  @HttpCode(200)
  start(@Body() dto: PhoneDto) {
    return this.auth.start(dto.phone);
  }

  @Post('login')
  @HttpCode(200)
  login(@Body() dto: LoginDto) {
    return this.auth.login(dto.phone, dto.password, dto.socialToken);
  }

  /** "Continue with Google / Facebook" */
  @Post('social')
  @HttpCode(200)
  social(@Body() dto: SocialDto) {
    return this.auth.social(dto.provider, dto.token);
  }

  @Post('otp/request')
  @HttpCode(200)
  requestOtp(@Body() dto: RequestOtpDto) {
    return this.auth.requestOtp(dto.phone, dto.purpose);
  }

  @Post('otp/verify')
  @HttpCode(200)
  verifyOtp(@Body() dto: VerifyOtpDto) {
    return this.auth.verifyOtp(dto);
  }

  @Post('refresh')
  @HttpCode(200)
  refresh(@Body() dto: RefreshDto) {
    return this.auth.refresh(dto.refreshToken);
  }

  @Get('me')
  @UseGuards(AuthGuard)
  me(@CurrentUser() user: AuthUser) {
    return this.auth.me(user.id);
  }

  @Patch('me')
  @UseGuards(AuthGuard)
  updateMe(@CurrentUser() user: AuthUser, @Body() dto: UpdateMeDto) {
    return this.auth.updateMe(user.id, dto);
  }
}
