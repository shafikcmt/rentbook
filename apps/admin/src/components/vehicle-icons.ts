import type { VehicleType } from '@rentbook/types';
import { Bike, Bus, Car, Container, Truck, type LucideIcon } from 'lucide-react';

export const vehicleIcons: Record<VehicleType, LucideIcon> = {
  BIKE: Bike,
  CAR: Car,
  MICROBUS: Bus,
  PICKUP: Truck,
  TRUCK: Container,
};
