import { Global, Module } from '@nestjs/common';
import { RatingsService } from './ratings.service';

@Global()
@Module({ providers: [RatingsService], exports: [RatingsService] })
export class RatingsModule {}
