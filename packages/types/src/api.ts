/**
 * JSON shapes returned by the RentBook API (`/api/v1`).
 * Dates are ISO strings, money is integer poisha.
 */
import type {
  PaymentMethod,
  PricingMode,
  TicketStatus,
  TripStatus,
  TripType,
  UserRole,
  VehicleType,
} from './enums.js';

export type UserStatus = 'PENDING_VERIFICATION' | 'ACTIVE' | 'BLOCKED';
export type VehicleStatus = 'PENDING_APPROVAL' | 'ACTIVE' | 'INACTIVE' | 'REJECTED';
export type BidStatus = 'PENDING' | 'ACCEPTED' | 'REJECTED' | 'WITHDRAWN' | 'EXPIRED';
export type TransactionType =
  'TRIP_EARNING' | 'COMMISSION' | 'TOP_UP' | 'WITHDRAWAL' | 'REFUND' | 'ADJUSTMENT';

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
}

export interface MeDto {
  id: string;
  phone: string;
  name: string;
  locale: string;
  status: UserStatus;
  roles: UserRole[];
  referralCode: string | null;
  /** Discount on the next booking for invited customers who have not used it yet (poisha) */
  firstRideDiscount: number;
  /** What a friend gets off their first ride with this user's code (poisha) */
  referralDiscount: number;
}

export interface OtpRequestResult {
  sent: true;
  /** Only returned when SMS_PROVIDER=console (development / demo) */
  devCode?: string;
}

export interface PlaceDto {
  id: string;
  label: string;
  secondary?: string;
  lat: number;
  lng: number;
}

export interface QuoteDto {
  vehicleType: VehicleType;
  tripType: TripType;
  pricingMode: PricingMode;
  distanceKm: number;
  /** Fixed fare (FIXED) or suggested centre (BIDDING) */
  fare: number;
  /** Bid range customers will see bids inside (BIDDING) */
  range: { min: number; max: number };
  waitingPerHour: number;
  freeWaitMinutes: number;
  /** Estimated waiting charge for the hours the customer entered */
  waitingEstimate: number;
  /** Referral first-ride discount the customer will get */
  discount: number;
}

export interface VehicleDto {
  id: string;
  type: VehicleType;
  status: VehicleStatus;
  registrationNumber: string;
  brand: string | null;
  model: string | null;
  color: string | null;
  seats: number | null;
  capacityKg: number | null;
  photoUrls: string[];
  paperUrls: string[];
  isOnline: boolean;
  rejectReason: string | null;
}

export interface PersonDto {
  id: string;
  name: string;
  phone: string;
  completedTrips?: number;
  /** Average stars (1–5), null when nobody rated yet */
  rating?: number | null;
  ratingCount?: number;
}

export interface LatLngAt {
  lat: number;
  lng: number;
  at: string;
}

export interface RatingDto {
  stars: number;
  comment: string | null;
}

export interface OnlinePaymentStart {
  url: string;
  mock: boolean;
}

export interface TicketMessageDto {
  id: string;
  body: string;
  fromStaff: boolean;
  authorName: string;
  createdAt: string;
}

export interface TicketDto {
  id: string;
  code: string;
  subject: string;
  status: TicketStatus;
  tripCode: string | null;
  createdAt: string;
  updatedAt: string;
  user?: PersonDto;
  lastMessage?: string;
  messages?: TicketMessageDto[];
}

export interface BidDto {
  id: string;
  amount: number;
  message: string | null;
  status: BidStatus;
  createdAt: string;
  bidder: PersonDto;
  vehicle: Pick<VehicleDto, 'id' | 'type' | 'registrationNumber' | 'brand' | 'model' | 'color'>;
}

export interface TripDto {
  id: string;
  code: string;
  type: TripType;
  vehicleType: VehicleType;
  pricingMode: PricingMode;
  status: TripStatus;
  pickupAddress: string;
  pickupLat: number;
  pickupLng: number;
  dropAddress: string;
  dropLat: number;
  dropLng: number;
  distanceKm: number | null;
  scheduledAt: string | null;
  note: string | null;
  waitHours: number | null;
  waitedMinutes: number;
  estimatedFare: number | null;
  minBid: number | null;
  maxBid: number | null;
  finalFare: number | null;
  waitingCharge: number;
  discount: number;
  commission: number;
  paymentMethod: PaymentMethod;
  paymentStatus: 'UNPAID' | 'PAID' | 'REFUNDED';
  createdAt: string;
  acceptedAt: string | null;
  startedAt: string | null;
  completedAt: string | null;
  cancelledAt: string | null;
  cancelReason: string | null;
  customer?: PersonDto;
  driver?: PersonDto | null;
  vehicle?: Pick<
    VehicleDto,
    'id' | 'type' | 'registrationNumber' | 'brand' | 'model' | 'color'
  > | null;
  bids?: BidDto[];
  /** For the partner: my own bid on this trip */
  myBid?: BidDto | null;
  /** Driver's last known position while the trip is active (customer view) */
  driverLocation?: LatLngAt | null;
  /** Stars the viewer gave on this trip, if any */
  myRating?: RatingDto | null;
  /** Amount still to pay online (ONLINE trips after completion), poisha */
  amountDue?: number;
}

export interface TransactionDto {
  id: string;
  type: TransactionType;
  status: 'PENDING' | 'SUCCESS' | 'FAILED';
  amount: number;
  balanceAfter: number | null;
  method: string | null;
  reference: string | null;
  note: string | null;
  createdAt: string;
  tripCode?: string | null;
}

export interface WalletDto {
  balance: number;
  negativeLimit: number;
  isBlocked: boolean;
  /** Amount needed to bring the balance back to zero */
  due: number;
  transactions: TransactionDto[];
}

export interface PartnerProfileDto {
  me: MeDto;
  nidNumber: string | null;
  licenseNumber: string | null;
  nidPhotoUrl: string | null;
  licensePhotoUrl: string | null;
  rejectReason: string | null;
  vehicles: VehicleDto[];
  wallet: Omit<WalletDto, 'transactions'> | null;
  today: { trips: number; earnings: number };
}

export interface AdminStatsDto {
  activeTrips: number;
  openRequests: number;
  todayTrips: number;
  todayCompleted: number;
  todayCommission: number;
  onlineDrivers: number;
  pendingPartners: number;
  pendingVehicles: number;
  totalDues: number;
  blockedWallets: number;
  newLeads: number;
  openTickets: number;
}

export interface AdminPartnerDto {
  id: string;
  name: string;
  phone: string;
  status: UserStatus;
  roles: UserRole[];
  nidNumber: string | null;
  licenseNumber: string | null;
  nidPhotoUrl: string | null;
  licensePhotoUrl: string | null;
  rejectReason: string | null;
  createdAt: string;
  vehicles: VehicleDto[];
  wallet: { balance: number; negativeLimit: number; isBlocked: boolean } | null;
  rating: number | null;
  ratingCount: number;
}

export interface FareDto {
  id: string;
  vehicleType: VehicleType;
  pricingMode: PricingMode;
  fromArea: string | null;
  toArea: string | null;
  baseFare: number;
  perKm: number;
  minFare: number;
  maxFare: number;
  waitingPerHour: number;
  freeWaitMinutes: number;
  commissionPct: number;
  isActive: boolean;
}

export interface AdminWalletDto {
  userId: string;
  name: string;
  phone: string;
  balance: number;
  negativeLimit: number;
  isBlocked: boolean;
  updatedAt: string;
}

export interface LeadDto {
  id: string;
  phone: string;
  name: string | null;
  vehicleType: VehicleType | null;
  pickupAddress: string | null;
  dropAddress: string | null;
  source: string | null;
  contacted: boolean;
  createdAt: string;
}

export interface Paged<T> {
  items: T[];
  total: number;
}
