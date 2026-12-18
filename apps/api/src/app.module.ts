import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { FaresModule } from './fares/fares.module';
import { HealthModule } from './health/health.module';
import { PrismaModule } from './prisma/prisma.module';
import { RealtimeModule } from './realtime/realtime.module';
import { RedisModule } from './redis/redis.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, envFilePath: ['.env', '../../.env'] }),
    PrismaModule,
    RedisModule,
    HealthModule,
    FaresModule,
    RealtimeModule,
  ],
})
export class AppModule {}
