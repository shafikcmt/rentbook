import { IsBoolean, IsIn, IsInt, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';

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
