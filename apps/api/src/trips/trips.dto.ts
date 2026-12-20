import { Type } from 'class-transformer';
import {
  IsDateString,
  IsIn,
  IsInt,
  IsLatitude,
  IsLongitude,
  IsOptional,
  IsString,
  Length,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import {
  PAYMENT_GATEWAYS,
  PaymentMethod,
  TripType,
  VehicleType,
  type PaymentGateway,
} from '@rentbook/types';
import { ClientContextDto } from '../tracking/client-context';

export class CreateTripDto {
  @IsIn(Object.values(VehicleType))
  vehicleType: VehicleType;

  @IsIn(Object.values(TripType))
  tripType: TripType;

  @IsString() @Length(2, 200) pickupAddress: string;
  @IsLatitude() pickupLat: number;
  @IsLongitude() pickupLng: number;

  @IsString() @Length(2, 200) dropAddress: string;
  @IsLatitude() dropLat: number;
  @IsLongitude() dropLng: number;

  /** CASH (default), ONLINE (bKash/Nagad/card after the trip) or INVOICE (business monthly bill) */
  @IsOptional()
  @IsIn([PaymentMethod.CASH, PaymentMethod.ONLINE, PaymentMethod.INVOICE])
  paymentMethod?: PaymentMethod;

  /** Leave empty for "now" */
  @IsOptional()
  @IsDateString()
  scheduledAt?: string;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(72)
  waitHours?: number;

  @IsOptional()
  @IsString()
  @MaxLength(300)
  note?: string;

  /** Vehicle the customer tapped on the booking map: its driver gets the request first */
  @IsOptional()
  @IsString()
  @MaxLength(40)
  preferredVehicleId?: string;

  /** Ad attribution, e.g. "fb:truck-dhaka" or utm_campaign */
  @IsOptional()
  @IsString()
  @MaxLength(120)
  source?: string;

  @IsOptional()
  @ValidateNested()
  @Type(() => ClientContextDto)
  tracking?: ClientContextDto;
}

export class CancelTripDto {
  @IsOptional()
  @IsString()
  @MaxLength(200)
  reason?: string;
}

export class PayTripDto {
  /** Where bKash sends the customer back: the website or the mobile app */
  @IsOptional()
  @IsIn(['web', 'app'])
  returnTo?: 'web' | 'app';

  @IsOptional()
  @IsIn(PAYMENT_GATEWAYS)
  method?: PaymentGateway;
}

export class NearbyQueryDto {
  @IsIn(Object.values(VehicleType))
  vehicleType: VehicleType;

  @Type(() => Number) @IsLatitude() lat: number;
  @Type(() => Number) @IsLongitude() lng: number;
}
