import { BadRequestException, Body, Controller, HttpCode, Post, Req } from '@nestjs/common';
import { Type } from 'class-transformer';
import { IsIn, IsOptional, IsString, MaxLength, ValidateNested } from 'class-validator';
import { normalizeBdPhone, VehicleType } from '@rentbook/types';
import type { Request } from 'express';
import { PrismaService } from '../prisma/prisma.service';
import { ClientContextDto, clientContext } from '../tracking/client-context';
import { TrackingService } from '../tracking/tracking.service';

class LeadDto {
  @IsString() @MaxLength(20) phone: string;
  @IsOptional() @IsString() @MaxLength(60) name?: string;
  @IsOptional() @IsIn(Object.values(VehicleType)) vehicleType?: VehicleType;
  @IsOptional() @IsString() @MaxLength(200) pickupAddress?: string;
  @IsOptional() @IsString() @MaxLength(200) dropAddress?: string;
  @IsOptional() @IsString() @MaxLength(120) source?: string;
  @IsOptional() @ValidateNested() @Type(() => ClientContextDto) tracking?: ClientContextDto;
}

/**
 * Saves people who started booking from an ad but may not finish,
 * so support can call them back. One lead per phone per day.
 */
@Controller('leads')
export class LeadsController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly tracking: TrackingService,
  ) {}

  @Post()
  @HttpCode(200)
  async create(@Body() dto: LeadDto, @Req() req: Request) {
    const phone = normalizeBdPhone(dto.phone);
    if (!phone) throw new BadRequestException('Enter a valid Bangladeshi mobile number');
    const data = {
      name: dto.name?.trim() || undefined,
      vehicleType: dto.vehicleType,
      pickupAddress: dto.pickupAddress?.trim() || undefined,
      dropAddress: dto.dropAddress?.trim() || undefined,
      source: dto.source?.trim() || undefined,
    };
    const recent = await this.prisma.lead.findFirst({
      where: { phone, createdAt: { gte: new Date(Date.now() - 86_400_000) } },
    });
    if (recent) {
      await this.prisma.lead.update({ where: { id: recent.id }, data });
    } else {
      await this.prisma.lead.create({ data: { phone, ...data } });
      void this.tracking.metaEvent(
        'Contact',
        { phone, name: dto.name },
        clientContext(req, dto.tracking),
        {
          contentName: dto.vehicleType,
        },
      );
    }
    return { ok: true };
  }
}
