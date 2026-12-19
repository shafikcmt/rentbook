import { IsInt, IsOptional, IsString, Length, Matches, Max, MaxLength, Min } from 'class-validator';

export class BusinessInputDto {
  @IsString() @Length(2, 120) name: string;
  @IsString() @MaxLength(20) phone: string;
  @IsOptional() @IsString() @MaxLength(200) address?: string;
  @IsOptional() @IsString() @MaxLength(60) tradeLicense?: string;
}

export class MemberDto {
  @IsString() @MaxLength(20) phone: string;
  @IsString() @Length(2, 60) name: string;
}

export class ApproveBusinessDto {
  /** Unpaid bill limit, poisha */
  @IsOptional() @IsInt() @Min(0) @Max(1_000_000_000) creditLimit?: number;
}

export class LimitDto {
  @IsInt() @Min(0) @Max(1_000_000_000) creditLimit: number;
}

export class MarkPaidDto {
  @Matches(/^\d{4}-(0[1-9]|1[0-2])$/) month: string;
}
