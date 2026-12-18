import type { VehicleType } from '@rentbook/types';

export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000').replace(
  /\/$/,
  '',
);
export const PARTNER_URL = process.env.NEXT_PUBLIC_PARTNER_URL ?? 'http://localhost:3002';

/** URL slugs for vehicle landing pages: /bn/vehicle/truck */
export const VEHICLE_SLUGS: Record<string, VehicleType> = {
  bike: 'BIKE',
  car: 'CAR',
  microbus: 'MICROBUS',
  pickup: 'PICKUP',
  truck: 'TRUCK',
};

export const slugOfVehicle = (type: VehicleType) => type.toLowerCase();

/** Popular long routes shown on district pages. */
export const POPULAR_DESTINATIONS = [
  'dhaka',
  'chattogram',
  'sylhet',
  'rajshahi',
  'khulna',
  'coxs-bazar',
];
