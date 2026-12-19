import { Module } from '@nestjs/common';
import { FaresModule } from '../fares/fares.module';
import { PaymentsModule } from '../payments/payments.module';
import { FleetService } from './fleet.service';
import { PartnerController } from './partner.controller';
import { PartnerService } from './partner.service';

@Module({
  imports: [FaresModule, PaymentsModule],
  controllers: [PartnerController],
  providers: [PartnerService, FleetService],
})
export class PartnerModule {}
