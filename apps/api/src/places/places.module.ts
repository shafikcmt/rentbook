import { Global, Module } from '@nestjs/common';
import { BarikoiService } from './barikoi.service';
import { MapAdminController } from './map-admin.controller';
import { PlacesController } from './places.controller';
import { PlacesService } from './places.service';

@Global()
@Module({
  controllers: [PlacesController, MapAdminController],
  providers: [PlacesService, BarikoiService],
  exports: [PlacesService],
})
export class PlacesModule {}
