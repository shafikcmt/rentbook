import { Global, Module } from '@nestjs/common';
import { SettlementService } from './settlement.service';
import { WalletService } from './wallet.service';

@Global()
@Module({
  providers: [WalletService, SettlementService],
  exports: [WalletService, SettlementService],
})
export class WalletModule {}
