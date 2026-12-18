import { IsOptional, IsString, MaxLength } from 'class-validator';
import type { Request } from 'express';
import type { ClientContext } from './tracking.service';

/** Optional tracking context the website attaches to conversion requests. */
export class ClientContextDto {
  @IsOptional() @IsString() @MaxLength(80) eventId?: string;
  @IsOptional() @IsString() @MaxLength(200) fbp?: string;
  @IsOptional() @IsString() @MaxLength(300) fbc?: string;
  @IsOptional() @IsString() @MaxLength(500) url?: string;
}

export function clientContext(req: Request, dto?: ClientContextDto): ClientContext {
  const forwarded = req.headers['x-forwarded-for'];
  const ip = (Array.isArray(forwarded) ? forwarded[0] : forwarded)?.split(',')[0]?.trim() ?? req.ip;
  return { ...dto, ip, userAgent: req.headers['user-agent'] };
}
