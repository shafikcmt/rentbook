import { PASSWORD_MIN } from '@rentbook/types';
import { IsEmail, IsIn, IsOptional, IsString, Length, Matches, MaxLength } from 'class-validator';

export class PhoneDto {
  /** Mobile number, or the email saved on the account */
  @IsString()
  @MaxLength(100)
  phone: string;
}

export class LoginDto {
  /** Mobile number, or the email saved on the account */
  @IsString()
  @MaxLength(100)
  phone: string;

  @IsString()
  @MaxLength(100)
  password: string;

  /** From `POST /auth/social`: links Google/Facebook to this account */
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  socialToken?: string;
}

export class SocialDto {
  @IsIn(['google', 'facebook'])
  provider: 'google' | 'facebook';

  /** Google ID token (credential) or Facebook user access token */
  @IsString()
  @MaxLength(4000)
  token: string;
}

export class RequestOtpDto {
  /** Mobile number, or the email saved on the account */
  @IsString()
  @MaxLength(100)
  phone: string;

  /** `reset` = forgot password. Otherwise it only works for numbers without a password. */
  @IsOptional()
  @IsIn(['signup', 'reset'])
  purpose?: 'signup' | 'reset';
}

export class VerifyOtpDto {
  /** Mobile number, or the email saved on the account */
  @IsString()
  @MaxLength(100)
  phone: string;

  @IsString()
  @Matches(/^\d{4,6}$/)
  code: string;

  @IsOptional()
  @IsString()
  @MaxLength(60)
  name?: string;

  /** Referral code of the friend who invited this customer */
  @IsOptional()
  @IsString()
  @MaxLength(12)
  ref?: string;

  /** New password, saved once the code checks out (sign-up, first login, forgot password) */
  @IsOptional()
  @IsString()
  @Length(PASSWORD_MIN, 100)
  password?: string;

  /** Optional email at sign-up; it can be used to log in later */
  @IsOptional()
  @IsEmail()
  @MaxLength(100)
  email?: string;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  socialToken?: string;
}

export class RefreshDto {
  @IsString()
  refreshToken: string;
}

export class UpdateMeDto {
  @IsOptional()
  @IsString()
  @Length(2, 60)
  name?: string;

  @IsOptional()
  @IsIn(['bn', 'en'])
  locale?: string;
}
