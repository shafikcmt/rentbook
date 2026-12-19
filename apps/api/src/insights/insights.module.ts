import { Global, Module } from '@nestjs/common';
import { InsightsService } from './insights.service';

@Global()
@Module({ providers: [InsightsService], exports: [InsightsService] })
export class InsightsModule {}
