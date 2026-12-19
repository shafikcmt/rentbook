import { IsLatitude, IsLongitude, IsOptional, IsString, MaxLength } from 'class-validator';

export class SosDto {
  @IsString() @MaxLength(40) tripId: string;
  @IsOptional() @IsLatitude() lat?: number;
  @IsOptional() @IsLongitude() lng?: number;
}

export class ContactDto {
  /** Empty name and phone removes the contact */
  @IsString() @MaxLength(60) name: string;
  @IsString() @MaxLength(20) phone: string;
}

export class ResolveDto {
  @IsOptional() @IsString() @MaxLength(300) note?: string;
}
