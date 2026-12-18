import { IsIn, IsOptional, IsString, Length, MaxLength } from 'class-validator';
import { TicketStatus } from '@rentbook/types';

export class CreateTicketDto {
  @IsString() @Length(3, 120) subject: string;
  @IsString() @Length(2, 2000) body: string;
  /** Optional trip this is about */
  @IsOptional() @IsString() @MaxLength(40) tripId?: string;
}

export class TicketMessageInputDto {
  @IsString() @Length(1, 2000) body: string;
}

export class TicketStatusDto {
  @IsIn(Object.values(TicketStatus)) status: TicketStatus;
}
