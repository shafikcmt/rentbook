import { Global, Module } from '@nestjs/common';
import { SmsAdminController } from './sms-admin.controller';
import { SmsAdminService } from './sms-admin.service';
import { SmsService } from './sms.service';

@Global()
@Module({
  controllers: [SmsAdminController],
  providers: [SmsService, SmsAdminService],
  exports: [SmsService],
})
export class SmsModule {}
