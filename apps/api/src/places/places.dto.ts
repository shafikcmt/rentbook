import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsIn,
  IsInt,
  IsLatitude,
  IsLongitude,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

export class SearchQueryDto {
  @IsOptional() @IsString() @MaxLength(120) q?: string;
  @IsOptional() @IsIn(['bn', 'en']) lang?: 'bn' | 'en';
}

export class ReverseQueryDto {
  @Type(() => Number) @IsLatitude() lat: number;
  @Type(() => Number) @IsLongitude() lng: number;
  @IsOptional() @IsIn(['bn', 'en']) lang?: 'bn' | 'en';
}

export class MapApiInputDto {
  @IsBoolean() enabled: boolean;
  /** Empty keeps the saved key. */
  @IsOptional() @IsString() @Matches(/^\s*([A-Za-z0-9_.:+/=-]{6,200})?\s*$/) apiKey?: string;
  /** Barikoi calls allowed per month; after that only the free list answers. */
  @Type(() => Number) @IsInt() @Min(0) @Max(10_000_000) monthlyLimit: number;
}
