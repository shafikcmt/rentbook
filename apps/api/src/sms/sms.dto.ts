import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { PHONE_FORMATS, type PhoneFormat } from './sms-gateway';

export class SmsGatewayDto {
  @IsBoolean() enabled: boolean;
  @IsString() @MaxLength(300) apiUrl: string;
  @IsString() @Matches(/^[A-Za-z0-9 .+-]{3,20}$/) senderId: string;
  @IsIn(PHONE_FORMATS) phoneFormat: PhoneFormat;
  /** Empty keeps the saved key. */
  @IsOptional() @IsString() @MaxLength(200) apiKey?: string;
  /** Poisha per SMS part (৳0.35 = 35). */
  @Type(() => Number) @IsInt() @Min(0) @Max(10_000) rate: number;
}

export class SmsTestDto {
  @IsString() @MaxLength(20) phone: string;
}

export class SmsRechargeInputDto {
  @Type(() => Number) @IsInt() @Min(1) @Max(100_000_000) amount: number;
  @IsOptional() @IsString() @MaxLength(200) note?: string;
}
