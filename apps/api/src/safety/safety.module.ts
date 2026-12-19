import { Global, Module } from '@nestjs/common';
import { FraudService } from './fraud.service';
import { SafetyController } from './safety.controller';
import { SafetyService } from './safety.service';

@Global()
@Module({
  controllers: [SafetyController],
  providers: [SafetyService, FraudService],
  exports: [SafetyService, FraudService],
})
export class SafetyModule {}
