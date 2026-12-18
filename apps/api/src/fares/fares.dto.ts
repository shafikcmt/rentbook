import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsIn,
  IsInt,
  IsLatitude,
  IsLongitude,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { PricingMode, TripType, VehicleType } from '@rentbook/types';

export class QuoteDto {
  @IsIn(Object.values(VehicleType))
  vehicleType: VehicleType;

  @IsIn(Object.values(TripType))
  tripType: TripType;

  @Type(() => Number)
  @IsLatitude()
  pickupLat: number;

  @Type(() => Number)
  @IsLongitude()
  pickupLng: number;

  @Type(() => Number)
  @IsLatitude()
  dropLat: number;

  @Type(() => Number)
  @IsLongitude()
  dropLng: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(72)
  waitHours?: number;
}

/** Admin fare editor. Money in poisha. */
export class FareInputDto {
  @IsIn(Object.values(VehicleType))
  vehicleType: VehicleType;

  @IsIn(Object.values(PricingMode))
  pricingMode: PricingMode;

  @IsOptional()
  @IsString()
  @MaxLength(40)
  fromArea?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(40)
  toArea?: string | null;

  @IsInt() @Min(0) baseFare: number;
  @IsInt() @Min(0) perKm: number;
  @IsInt() @Min(0) minFare: number;
  @IsInt() @Min(0) maxFare: number;
  @IsInt() @Min(0) waitingPerHour: number;
  @IsInt() @Min(0) @Max(720) freeWaitMinutes: number;

  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(50)
  commissionPct: number;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

export class FareUpdateDto {
  @IsOptional() @IsIn(Object.values(PricingMode)) pricingMode?: PricingMode;
  @IsOptional() @IsInt() @Min(0) baseFare?: number;
  @IsOptional() @IsInt() @Min(0) perKm?: number;
  @IsOptional() @IsInt() @Min(0) minFare?: number;
  @IsOptional() @IsInt() @Min(0) maxFare?: number;
  @IsOptional() @IsInt() @Min(0) waitingPerHour?: number;
  @IsOptional() @IsInt() @Min(0) @Max(720) freeWaitMinutes?: number;
  @IsOptional() @IsNumber({ maxDecimalPlaces: 2 }) @Min(0) @Max(50) commissionPct?: number;
  @IsOptional() @IsBoolean() isActive?: boolean;
}
