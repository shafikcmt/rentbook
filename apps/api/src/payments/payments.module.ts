import { Module } from '@nestjs/common';
import { BkashClient } from './bkash.client';
import { PaymentsController } from './payments.controller';
import { PaymentsService } from './payments.service';

@Module({
  controllers: [PaymentsController],
  providers: [PaymentsService, BkashClient],
  exports: [PaymentsService],
})
export class PaymentsModule {}
