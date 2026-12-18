import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AdminModule } from './admin/admin.module';
import { AuthModule } from './auth/auth.module';
import { FaresModule } from './fares/fares.module';
import { HealthModule } from './health/health.module';
import { LeadsModule } from './leads/leads.module';
import { PartnerModule } from './partner/partner.module';
import { PaymentsModule } from './payments/payments.module';
import { PlacesModule } from './places/places.module';
import { PrismaModule } from './prisma/prisma.module';
import { RealtimeModule } from './realtime/realtime.module';
import { RedisModule } from './redis/redis.module';
import { SettingsModule } from './settings/settings.module';
import { SmsModule } from './sms/sms.module';
import { TrackingModule } from './tracking/tracking.module';
import { TripsModule } from './trips/trips.module';
import { UploadsModule } from './uploads/uploads.module';
import { WalletModule } from './wallet/wallet.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, envFilePath: ['.env', '../../.env'] }),
    PrismaModule,
    RedisModule,
    SettingsModule,
    SmsModule,
    TrackingModule,
    PlacesModule,
    RealtimeModule,
    WalletModule,
    AuthModule,
    HealthModule,
    FaresModule,
    TripsModule,
    PartnerModule,
    PaymentsModule,
    LeadsModule,
    UploadsModule,
    AdminModule,
  ],
})
export class AppModule {}
