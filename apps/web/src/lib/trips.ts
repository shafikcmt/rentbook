import { ACTIVE_TRIP_STATUSES, type TripStatus } from '@rentbook/types';

/** Not finished yet: waiting for a driver, collecting bids or on the way. */
export const isOpenTrip = (status: TripStatus) =>
  status === 'REQUESTED' || status === 'BIDDING' || ACTIVE_TRIP_STATUSES.includes(status);
