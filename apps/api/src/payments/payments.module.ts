import { Module } from '@nestjs/common';
import { BkashClient } from './bkash.client';
import { CardClient } from './card.client';
import { NagadClient } from './nagad.client';
import { PaymentsController } from './payments.controller';
import { PaymentsService } from './payments.service';

@Module({
  controllers: [PaymentsController],
  providers: [PaymentsService, BkashClient, NagadClient, CardClient],
  exports: [PaymentsService],
})
export class PaymentsModule {}
