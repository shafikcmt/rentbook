import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsLatitude,
  IsLongitude,
  IsOptional,
  IsString,
  Length,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import { MIN_PAYOUT, PAYMENT_GATEWAYS, VehicleType, type PaymentGateway } from '@rentbook/types';

const UPLOAD_URL = /^\/uploads\/[A-Za-z0-9._-]+$/;

export class VehicleInputDto {
  @IsIn(Object.values(VehicleType))
  type: VehicleType;

  @IsString()
  @Length(4, 40)
  registrationNumber: string;

  @IsOptional() @IsString() @MaxLength(40) brand?: string;
  @IsOptional() @IsString() @MaxLength(40) model?: string;
  @IsOptional() @IsString() @MaxLength(30) color?: string;
  @IsOptional() @IsInt() @Min(1) @Max(60) seats?: number;
  @IsOptional() @IsInt() @Min(0) @Max(60000) capacityKg?: number;

  @IsArray()
  @ArrayMaxSize(6)
  @Matches(UPLOAD_URL, { each: true })
  photoUrls: string[];

  @IsArray()
  @ArrayMaxSize(6)
  @Matches(UPLOAD_URL, { each: true })
  paperUrls: string[];
}

export class ApplyDto {
  @IsString() @Length(2, 60) name: string;

  /** OWNER = I own the vehicle (and may drive it), DRIVER = I only drive */
  @IsIn(['OWNER', 'DRIVER'])
  role: 'OWNER' | 'DRIVER';

  /** Owner drives the vehicle personally */
  @IsBoolean()
  drivesSelf: boolean;

  @IsString() @Matches(/^\d{10,17}$/) nidNumber: string;

  @IsOptional() @IsString() @MaxLength(30) licenseNumber?: string;

  @IsString() @Matches(UPLOAD_URL) nidPhotoUrl: string;

  @IsOptional() @IsString() @Matches(UPLOAD_URL) licensePhotoUrl?: string;

  @ValidateNested()
  @Type(() => VehicleInputDto)
  vehicle: VehicleInputDto;
}

export class OnlineDto {
  @IsBoolean() online: boolean;
  @IsOptional() @IsLatitude() lat?: number;
  @IsOptional() @IsLongitude() lng?: number;
}

export class LocationDto {
  @IsLatitude() lat: number;
  @IsLongitude() lng: number;
  /** Typed by the driver because the device has no real GPS */
  @IsOptional() @IsBoolean() manual?: boolean;
}

export class BidDto {
  @IsInt() @Min(1) amount: number;
  @IsOptional() @IsString() @MaxLength(140) message?: string;
}

export class StatusDto {
  @IsIn(['DRIVER_ARRIVING', 'IN_PROGRESS', 'WAITING', 'COMPLETED'])
  status: 'DRIVER_ARRIVING' | 'IN_PROGRESS' | 'WAITING' | 'COMPLETED';

  /** Round trips: total minutes the driver waited (entered on completion) */
  @IsOptional() @IsInt() @Min(0) @Max(72 * 60) waitedMinutes?: number;
}

export class PayDuesDto {
  @IsInt() @Min(1000) @Max(5_000_000) amount: number;
  /** "app" sends the driver back into the driver app after bKash */
  @IsOptional() @IsIn(['web', 'app']) returnTo?: 'web' | 'app';
  @IsOptional() @IsIn(PAYMENT_GATEWAYS) method?: PaymentGateway;
}

export class PayoutRequestDto {
  @IsInt() @Min(MIN_PAYOUT) @Max(10_000_000) amount: number;
  @IsIn(['bkash', 'nagad']) method: 'bkash' | 'nagad';
  /** Mobile wallet number the money goes to */
  @IsString() @Matches(/^(\+?88)?01[3-9]\d{8}$/) account: string;
}

export class ReportQueryDto {
  @IsOptional() @IsIn(['today', 'week', 'month']) period?: 'today' | 'week' | 'month';
}

/** Owner adds a driver to their fleet. */
export class FleetDriverInputDto {
  @IsString() @Length(2, 60) name: string;
  @IsString() @Matches(/^(\+?88)?01[3-9]\d{8}$/) phone: string;
  @IsString() @Length(4, 30) licenseNumber: string;
  @IsOptional() @IsString() @Matches(UPLOAD_URL) licensePhotoUrl?: string;
  @IsOptional() @IsString() @Matches(/^\d{10,17}$/) nidNumber?: string;
}

export class FleetAssignDto {
  /** null = nobody drives this vehicle for now */
  @IsOptional() @IsString() @MaxLength(40) driverId: string | null;
}
