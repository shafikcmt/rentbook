import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Length,
  Max,
  Matches,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import { VehicleType } from '@rentbook/types';
import { VehicleInputDto } from '../partner/partner.dto';

export class RejectDto {
  @IsString() @MaxLength(200) reason: string;
}

export class AssignDto {
  @IsString() @MaxLength(40) vehicleId: string;
}

export class CancelDto {
  @IsOptional() @IsString() @MaxLength(200) reason?: string;
}

export class AdjustDto {
  /** Poisha, positive = credit, negative = debit */
  @IsInt() @Min(-10_000_000) @Max(10_000_000) amount: number;
  @IsString() @MaxLength(200) note: string;
}

export class WalletSettingsDto {
  @IsOptional() @IsBoolean() isBlocked?: boolean;
  @IsOptional() @IsInt() @Min(0) @Max(10_000_000) negativeLimit?: number;
}

export class LeadUpdateDto {
  @IsBoolean() contacted: boolean;
}

export class UserStatusDto {
  @IsIn(['ACTIVE', 'BLOCKED'])
  status: 'ACTIVE' | 'BLOCKED';
}

export class PayoutPaidDto {
  /** bKash / Nagad transaction id of the money sent */
  @IsString() @Length(3, 60) reference: string;
}

export class FixRouteDto {
  @IsIn(Object.values(VehicleType)) vehicleType: VehicleType;
  @IsString() @Length(2, 60) fromArea: string;
  @IsString() @Length(2, 60) toArea: string;
  /** Flat fare, poisha */
  @IsInt() @Min(10_000) @Max(100_000_000) fare: number;
}

/** Admin signs up a driver in the field: account and vehicle are approved right away. */
export class AdminAddDriverDto {
  @IsString() @Length(2, 60) name: string;
  @IsString() @Matches(/^(\+?88)?01[3-9]\d{8}$/) phone: string;
  @IsOptional() @IsString() @Matches(/^\d{10,17}$/) nidNumber?: string;
  @IsOptional() @IsString() @MaxLength(30) licenseNumber?: string;
  /** false = owner only, someone else drives */
  @IsBoolean() drivesSelf: boolean;

  /** Optional: owners can add their vehicles themselves on the partner site */
  @IsOptional()
  @ValidateNested()
  @Type(() => VehicleInputDto)
  vehicle?: VehicleInputDto;
}

export class AdminEditPartnerDto {
  @IsOptional() @IsString() @Length(2, 60) name?: string;
  @IsOptional() @IsString() @Matches(/^(\+?88)?01[3-9]\d{8}$/) phone?: string;
  @IsOptional() @IsString() @Matches(/^(\d{10,17})?$/) nidNumber?: string;
  @IsOptional() @IsString() @MaxLength(30) licenseNumber?: string;
}

export class AdminEditVehicleDto {
  @IsOptional() @IsIn(Object.values(VehicleType)) type?: VehicleType;
  @IsOptional() @IsString() @Length(4, 40) registrationNumber?: string;
  @IsOptional() @IsString() @MaxLength(40) brand?: string;
  @IsOptional() @IsString() @MaxLength(40) model?: string;
  @IsOptional() @IsString() @MaxLength(30) color?: string;
  @IsOptional() @IsInt() @Min(1) @Max(60) seats?: number | null;
  @IsOptional() @IsInt() @Min(0) @Max(60000) capacityKg?: number | null;
}
