import { ACTIVE_TRIP_STATUSES } from '@rentbook/types';
import type {
  AdminPartnerDto,
  BidDto,
  FareDto,
  MeDto,
  MyBusinessDto,
  PersonDto,
  RatingDto,
  TransactionDto,
  TripDto,
  UserRole,
  VehicleDto,
} from '@rentbook/types';
import type { Prisma } from '../generated/prisma/client';

type VehicleRow = Prisma.VehicleGetPayload<object>;
type UserLite = {
  id: string;
  name: string;
  phone: string;
  ratingAvg?: number;
  ratingCount?: number;
};

export function toVehicle(v: VehicleRow): VehicleDto {
  return {
    id: v.id,
    type: v.type,
    status: v.status,
    registrationNumber: v.registrationNumber,
    brand: v.brand,
    model: v.model,
    color: v.color,
    seats: v.seats,
    capacityKg: v.capacityKg,
    photoUrls: v.photoUrls,
    paperUrls: v.paperUrls,
    isOnline: v.isOnline,
    rejectReason: v.rejectReason,
  };
}

export function toVehicleLite(v: VehicleRow) {
  return {
    id: v.id,
    type: v.type,
    registrationNumber: v.registrationNumber,
    brand: v.brand,
    model: v.model,
    color: v.color,
  };
}

const personSelect = {
  id: true,
  name: true,
  phone: true,
  ratingAvg: true,
  ratingCount: true,
} as const;

export function toPerson(u: UserLite, completedTrips?: number): PersonDto {
  return {
    id: u.id,
    name: u.name,
    phone: u.phone,
    completedTrips,
    rating: u.ratingCount ? u.ratingAvg : null,
    ratingCount: u.ratingCount ?? 0,
  };
}

export const bidInclude = {
  bidder: { select: personSelect },
  vehicle: true,
} satisfies Prisma.BidInclude;

type BidRow = Prisma.BidGetPayload<{ include: typeof bidInclude }>;

export function toBid(b: BidRow, completedTrips?: number): BidDto {
  return {
    id: b.id,
    amount: b.amount,
    message: b.message,
    status: b.status,
    createdAt: b.createdAt.toISOString(),
    bidder: toPerson(b.bidder, completedTrips),
    vehicle: toVehicleLite(b.vehicle),
  };
}

export const tripInclude = {
  customer: { select: personSelect },
  driver: { select: personSelect },
  vehicle: true,
  business: { select: { name: true } },
} satisfies Prisma.TripInclude;

type TripRow = Prisma.TripGetPayload<{ include: typeof tripInclude }>;

export function toTrip(
  t: TripRow,
  extra: {
    bids?: BidDto[];
    myBid?: BidDto | null;
    hidePhones?: boolean;
    myRating?: RatingDto | null;
    /** Include the driver's live position (customer view of an active trip) */
    withLocation?: boolean;
    unreadMessages?: number;
    typicalFare?: number | null;
    awayKm?: number | null;
    requestedYou?: boolean;
    far?: boolean;
  } = {},
): TripDto {
  const iso = (d: Date | null) => (d ? d.toISOString() : null);
  const v = t.vehicle;
  const live =
    extra.withLocation &&
    v?.lat != null &&
    v.lng != null &&
    v.locationAt &&
    ACTIVE_TRIP_STATUSES.includes(t.status)
      ? { lat: v.lat, lng: v.lng, at: v.locationAt.toISOString() }
      : null;
  return {
    id: t.id,
    code: t.code,
    type: t.type,
    vehicleType: t.vehicleType,
    pricingMode: t.pricingMode,
    status: t.status,
    pickupAddress: t.pickupAddress,
    pickupLat: t.pickupLat,
    pickupLng: t.pickupLng,
    dropAddress: t.dropAddress,
    dropLat: t.dropLat,
    dropLng: t.dropLng,
    distanceKm: t.distanceKm,
    scheduledAt: iso(t.scheduledAt),
    note: t.note,
    waitHours: t.waitHours,
    waitedMinutes: t.waitedMinutes,
    estimatedFare: t.estimatedFare,
    minBid: t.minBid,
    maxBid: t.maxBid,
    finalFare: t.finalFare,
    waitingCharge: t.waitingCharge,
    discount: t.discount,
    commission: t.commission,
    paymentMethod: t.paymentMethod,
    paymentStatus: t.paymentStatus,
    createdAt: t.createdAt.toISOString(),
    acceptedAt: iso(t.acceptedAt),
    startedAt: iso(t.startedAt),
    completedAt: iso(t.completedAt),
    cancelledAt: iso(t.cancelledAt),
    cancelReason: t.cancelReason,
    // Partners only see the customer's phone once they have the trip.
    customer: extra.hidePhones ? { ...toPerson(t.customer), phone: '' } : toPerson(t.customer),
    driver: t.driver ? toPerson(t.driver) : null,
    vehicle: t.vehicle ? toVehicleLite(t.vehicle) : null,
    bids: extra.bids,
    myBid: extra.myBid,
    driverLocation: live,
    myRating: extra.myRating,
    amountDue: amountDue(t),
    unreadMessages: extra.unreadMessages,
    typicalFare: extra.typicalFare,
    awayKm: extra.awayKm,
    requestedYou: extra.requestedYou,
    far: extra.far,
    businessName: t.business?.name ?? null,
    shared: !!t.shareToken,
  };
}

/** What the customer still has to pay online (completed ONLINE trips not paid yet). */
export function amountDue(t: {
  status: string;
  paymentMethod: string;
  paymentStatus: string;
  finalFare: number | null;
  waitingCharge: number;
  discount: number;
}): number {
  if (t.status !== 'COMPLETED' || t.paymentMethod !== 'ONLINE' || t.paymentStatus !== 'UNPAID')
    return 0;
  const total = (t.finalFare ?? 0) + t.waitingCharge;
  return total - Math.min(t.discount, total);
}

type FareRow = Prisma.FareGetPayload<object>;

export function toFare(f: FareRow): FareDto {
  return {
    id: f.id,
    vehicleType: f.vehicleType,
    pricingMode: f.pricingMode,
    fromArea: f.fromArea,
    toArea: f.toArea,
    baseFare: f.baseFare,
    perKm: f.perKm,
    minFare: f.minFare,
    maxFare: f.maxFare,
    waitingPerHour: f.waitingPerHour,
    freeWaitMinutes: f.freeWaitMinutes,
    commissionPct: Number(f.commissionPct),
    isActive: f.isActive,
  };
}

type TxRow = Prisma.TransactionGetPayload<{ include: { trip: { select: { code: true } } } }>;

export function toTransaction(t: TxRow): TransactionDto {
  return {
    id: t.id,
    type: t.type,
    status: t.status,
    amount: t.amount,
    balanceAfter: t.balanceAfter,
    method: t.method,
    reference: t.reference,
    note: t.note,
    createdAt: t.createdAt.toISOString(),
    tripCode: t.trip?.code ?? null,
  };
}

type UserWithRoles = Prisma.UserGetPayload<{ include: { roles: { include: { role: true } } } }>;

export function rolesOf(u: UserWithRoles): UserRole[] {
  return u.roles.map((r) => r.role.name);
}

export function toMe(
  u: UserWithRoles,
  firstRideDiscount: number,
  referralDiscount: number,
  business: MyBusinessDto | null = null,
): MeDto {
  return {
    id: u.id,
    phone: u.phone,
    email: u.email,
    name: u.name,
    locale: u.locale,
    status: u.status,
    roles: rolesOf(u),
    referralCode: u.referralCode,
    firstRideDiscount,
    referralDiscount,
    emergencyContact:
      u.emergencyName && u.emergencyPhone
        ? { name: u.emergencyName, phone: u.emergencyPhone }
        : null,
    business,
  };
}

type PartnerRow = Prisma.UserGetPayload<{
  include: {
    roles: { include: { role: true } };
    ownedVehicles: true;
    wallet: true;
    fleetOwner: { select: { name: true; phone: true } };
  };
}>;

export function toAdminPartner(u: PartnerRow): AdminPartnerDto {
  return {
    id: u.id,
    name: u.name,
    phone: u.phone,
    status: u.status,
    roles: rolesOf(u),
    nidNumber: u.nidNumber,
    licenseNumber: u.licenseNumber,
    nidPhotoUrl: u.nidPhotoUrl,
    licensePhotoUrl: u.licensePhotoUrl,
    rejectReason: u.rejectReason,
    createdAt: u.createdAt.toISOString(),
    vehicles: u.ownedVehicles.map(toVehicle),
    rating: u.ratingCount ? u.ratingAvg : null,
    ratingCount: u.ratingCount,
    fleetOwner: u.fleetOwner,
    wallet: u.wallet
      ? {
          balance: u.wallet.balance,
          negativeLimit: u.wallet.negativeLimit,
          isBlocked: u.wallet.isBlocked,
        }
      : null,
  };
}
