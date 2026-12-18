import { IsIn, IsOptional, IsString, Length, Matches, MaxLength } from 'class-validator';

export class RequestOtpDto {
  @IsString()
  @MaxLength(20)
  phone: string;
}

export class VerifyOtpDto {
  @IsString()
  @MaxLength(20)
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
