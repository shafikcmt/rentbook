/**
 * JSON shapes returned by the RentBook API (`/api/v1`).
 * Dates are ISO strings, money is integer poisha.
 */
import type {
  BusinessStatus,
  PaymentGateway,
  PaymentMethod,
  PricingMode,
  TicketStatus,
  TripStatus,
  TripType,
  UserRole,
  VehicleType,
} from './enums.js';
import type { SmsPurpose, SmsStatus } from './sms.js';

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
  email: string | null;
  name: string;
  locale: string;
  status: UserStatus;
  roles: UserRole[];
  referralCode: string | null;
  /** Discount on the next booking for invited customers who have not used it yet (poisha) */
  firstRideDiscount: number;
  /** What a friend gets off their first ride with this user's code (poisha) */
  referralDiscount: number;
  /** Trusted person who gets an SMS when SOS is pressed */
  emergencyContact: { name: string; phone: string } | null;
  /** Business account this user books for (monthly bill) */
  business: MyBusinessDto | null;
}

export interface MyBusinessDto {
  id: string;
  name: string;
  status: BusinessStatus;
  isOwner: boolean;
  /** Can book trips on the monthly bill right now */
  canInvoice: boolean;
}

/** Why an OTP is sent: a new account / first password, or "forgot password". */
export type OtpPurpose = 'signup' | 'reset';

/** `POST /auth/start`: which login step comes next for this number. */
export interface AuthStartResult {
  exists: boolean;
  /** true: ask for the password. false: send one OTP and let them set a password. */
  hasPassword: boolean;
}

export type SocialProvider = 'google' | 'facebook';

/**
 * `POST /auth/social`. A linked account logs straight in. Otherwise the app asks for the
 * mobile number once (password or one SMS code) and sends `socialToken` with it to link.
 */
export type SocialLoginResult =
  | (AuthTokens & { me: MeDto; isNew: boolean; needsPhone?: false })
  | { needsPhone: true; socialToken: string; name: string; email: string | null };

export interface OtpRequestResult {
  sent: true;
  /** Masked number the SMS went to, e.g. "+88017•••••779" (useful when logging in by email) */
  sentTo?: string;
  /** Only returned when SMS_PROVIDER=console (development / demo) */
  devCode?: string;
}

export interface PlaceDto {
  id: string;
  label: string;
  secondary?: string;
  lat: number;
  lng: number;
  /** Found by forgiving a spelling mistake: shown as "did you mean …?" */
  fuzzy?: boolean;
  /** Only the upazila is known: ask the customer to move the pin */
  approx?: boolean;
}

/** Barikoi calls: address search, "my location", and the admin's test button. */
export type MapApiKind = 'search' | 'reverse' | 'test';

/** Admin → Map: the Barikoi key and this month's calls against the free limit. */
export interface MapApiViewDto {
  enabled: boolean;
  /** Last 4 letters of the saved key */
  keyHint: string | null;
  keyUnreadable: boolean;
  /** Where the key in use comes from; `off` = only our own free list answers */
  active: 'admin' | 'env' | 'off';
  monthlyLimit: number;
  month: string;
  used: number;
  left: number;
  failed: number;
  today: number;
  lastError: string | null;
  byKind: Array<{ kind: MapApiKind; calls: number }>;
  days: Array<{ date: string; calls: number }>;
}

export interface MapApiTestDto {
  ok: boolean;
  /** Addresses found for the sample search */
  found: number;
  error: string | null;
}

/** Partner request feed: why bookings do or don't show for me. */
export interface RequestFeedInfoDto {
  vehicleType: VehicleType;
  registrationNumber: string;
  /** Where the vehicle is for matching; null = unknown. `at` is null when the driver typed it. */
  location: { lat: number; lng: number; at: string | null } | null;
  fixedKm: number;
  biddingKm: number;
  /** Open bookings for my vehicle type that are outside those distances */
  tooFar: number;
  /** Open bookings that need another vehicle type */
  otherTypes: number;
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
  gateway?: PaymentGateway;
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
  /** Chat messages from the other side the viewer has not read */
  unreadMessages?: number;
  /** What this route usually costs (median accepted bid), bidding trips only */
  typicalFare?: number | null;
  /** Business account the trip is billed to */
  businessName?: string | null;
  /** Live share link is on */
  shared?: boolean;
  /** Partner request feed: the customer picked my vehicle on the map */
  requestedYou?: boolean;
  /** Partner request feed: a bidding trip outside the fixed-fare distance */
  far?: boolean;
  /** Partner request feed: how far the pickup is from me (km) */
  awayKm?: number | null;
}

export interface ChatMessageDto {
  id: string;
  body: string;
  mine: boolean;
  senderName: string;
  /** "customer" | "driver" */
  senderRole: 'customer' | 'driver';
  createdAt: string;
  readAt: string | null;
}

export interface ChatDto {
  messages: ChatMessageDto[];
  /** Chat is open only while the trip is active */
  canSend: boolean;
}

/** Public live view of a shared trip (no phone numbers). */
export interface SharedTripDto {
  code: string;
  status: TripStatus;
  vehicleType: VehicleType;
  pickupAddress: string;
  pickupLat: number;
  pickupLng: number;
  dropAddress: string;
  dropLat: number;
  dropLng: number;
  customerName: string;
  driverName: string | null;
  driverRating: number | null;
  vehicle: {
    registrationNumber: string;
    brand: string | null;
    model: string | null;
    color: string | null;
  } | null;
  driverLocation: LatLngAt | null;
  startedAt: string | null;
  completedAt: string | null;
  /** The trip ended a while ago: no more live location */
  ended: boolean;
}

export interface ShareLinkDto {
  url: string;
  token: string;
}

export interface SosResultDto {
  id: string;
  emergencyNumber: string;
  /** Team notified, and the emergency contact got an SMS */
  contactNotified: boolean;
}

export interface AdminSosDto {
  id: string;
  status: 'OPEN' | 'RESOLVED';
  role: 'customer' | 'driver';
  lat: number | null;
  lng: number | null;
  note: string | null;
  createdAt: string;
  resolvedAt: string | null;
  user: PersonDto;
  trip: {
    id: string;
    code: string;
    status: TripStatus;
    pickupAddress: string;
    dropAddress: string;
  };
  otherParty: PersonDto | null;
}

export interface FraudFlagDto {
  id: string;
  kind: string;
  detail: string;
  resolved: boolean;
  createdAt: string;
  user: PersonDto & { status: UserStatus };
  tripCode: string | null;
}

/** Vehicles near the pickup, for "4 cars nearby · arrives in ~6 min". */
export interface NearbyDto {
  count: number;
  nearestKm: number | null;
  etaMinutes: number | null;
  /** Up to 10 free vehicles, nearest first (position rounded to ~100 m) */
  vehicles?: NearbyVehicleDto[];
}

/** A free vehicle the customer can tap to call on the booking form. */
export interface NearbyVehicleDto {
  id: string;
  type: VehicleType;
  brand: string | null;
  model: string | null;
  color: string | null;
  /** Driver's first name */
  driverName: string | null;
  rating: number | null;
  trips: number;
  lat: number;
  lng: number;
  distanceKm: number;
  etaMinutes: number;
}

export interface RouteInsightDto {
  vehicleType: VehicleType;
  fromArea: string;
  toArea: string;
  trips: number;
  median: number;
  min: number;
  max: number;
  avgKm: number;
  /** Suggested fixed fare once there are enough trips */
  suggested: number | null;
  /** Route fare the admin already set, if any */
  current: { id: string; pricingMode: PricingMode; baseFare: number } | null;
}

export interface PayoutDto {
  id: string;
  amount: number;
  method: string | null;
  account: string | null;
  status: 'PENDING' | 'SUCCESS' | 'FAILED';
  reference: string | null;
  note: string | null;
  createdAt: string;
  user?: PersonDto & { balance: number };
}

export interface EarningsDayDto {
  date: string;
  trips: number;
  net: number;
}

export interface EarningsRowDto {
  code: string;
  completedAt: string;
  route: string;
  fare: number;
  commission: number;
  net: number;
  paymentMethod: PaymentMethod;
}

export interface EarningsReportDto {
  period: 'today' | 'week' | 'month';
  from: string;
  to: string;
  trips: number;
  /** Fare + waiting charge */
  gross: number;
  commission: number;
  /** Gross − commission */
  net: number;
  cashTrips: number;
  onlineTrips: number;
  days: EarningsDayDto[];
  rows: EarningsRowDto[];
}

export interface AnalyticsDayDto {
  date: string;
  trips: number;
  completed: number;
  cancelled: number;
  gmv: number;
  commission: number;
}

export interface AdminAnalyticsDto {
  days: AnalyticsDayDto[];
  totals: {
    trips: number;
    completed: number;
    cancelled: number;
    gmv: number;
    commission: number;
    newCustomers: number;
    newPartners: number;
    avgRating: number | null;
  };
  byVehicle: Array<{ vehicleType: VehicleType; trips: number; gmv: number }>;
  topRoutes: Array<{ fromArea: string; toArea: string; trips: number }>;
  bySource: Array<{ source: string; trips: number; completed: number }>;
  byPayment: Array<{ method: PaymentMethod; trips: number; gmv: number }>;
}

export interface BusinessMemberDto {
  id: string;
  name: string;
  phone: string;
  isOwner: boolean;
}

export interface BusinessDto {
  id: string;
  name: string;
  phone: string;
  address: string | null;
  tradeLicense: string | null;
  status: BusinessStatus;
  creditLimit: number;
  rejectReason: string | null;
  createdAt: string;
  /** Unpaid monthly-bill trips, poisha */
  unpaid: number;
  owner?: PersonDto;
  members?: BusinessMemberDto[];
}

export interface BusinessStatementDto {
  business: BusinessDto;
  month: string;
  trips: TripDto[];
  total: number;
  paid: number;
  unpaid: number;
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
  /** Payouts requested and not paid yet */
  pendingPayouts: number;
  /** Balance the driver can withdraw now */
  available: number;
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
  wallet: Omit<WalletDto, 'transactions' | 'pendingPayouts' | 'available'> | null;
  today: { trips: number; earnings: number };
  /** I am online on the vehicle I drive right now */
  online: boolean;
  /** Set when I drive an owner's vehicle: the owner handles money and dues */
  fleetOwner: { name: string; phone: string } | null;
}

/** Trips and net earnings (fare + waiting − commission) in a period. */
export interface FleetStatDto {
  trips: number;
  earnings: number;
}

export interface FleetDriverDto {
  id: string;
  name: string;
  phone: string;
  status: UserStatus;
  /** The owner's own row */
  isMe: boolean;
  vehicle: Pick<VehicleDto, 'id' | 'type' | 'registrationNumber'> | null;
  isOnline: boolean;
  today: FleetStatDto;
  month: FleetStatDto;
}

export interface FleetVehicleDto {
  vehicle: VehicleDto;
  driver: { id: string; name: string; phone: string } | null;
  today: FleetStatDto;
  month: FleetStatDto;
}

/** Owner's fleet: who drives what, and what each vehicle and driver earned. */
export interface FleetDto {
  drivers: FleetDriverDto[];
  vehicles: FleetVehicleDto[];
  today: FleetStatDto;
  month: FleetStatDto;
  recentTrips: TripDto[];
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
  openSos: number;
  openFlags: number;
  pendingPayouts: number;
  pendingBusinesses: number;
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
  /** Drives for this fleet owner */
  fleetOwner: { name: string; phone: string } | null;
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

// ---------- SMS accounting (admin) ----------

export interface SmsLogDto {
  id: string;
  phone: string;
  purpose: SmsPurpose;
  /** Text as sent; OTP codes are hidden. */
  message: string;
  parts: number;
  /** Rate per part in poisha at the moment it was sent. */
  rate: number;
  cost: number;
  status: SmsStatus;
  error: string | null;
  createdAt: string;
}

export interface SmsRechargeDto {
  id: string;
  amount: number;
  note: string | null;
  createdAt: string;
  by: string | null;
}

export interface SmsSummaryDto {
  /** "2026-12", or "all". */
  period: string;
  /** Who sends: "bulksmsbd", "http" or "console" (test mode, OTP on screen). */
  provider: string;
  senderId: string | null;
  /** Current rate per SMS part in poisha. */
  rate: number;
  totals: { sms: number; parts: number; cost: number; failed: number; test: number };
  byPurpose: Array<{ purpose: SmsPurpose; sms: number; parts: number; cost: number }>;
  days: Array<{ date: string; sms: number; cost: number }>;
  /** All time: spent, recharged back, and still owed. */
  ledger: { spent: number; recharged: number; due: number };
  recharges: SmsRechargeDto[];
  /** Months that have SMS, newest first ("2026-12"). */
  months: string[];
}

export interface SmsBalanceDto {
  /** Gateway account balance in poisha, or null when it can't be read. */
  balance: number | null;
  error: string | null;
}

export interface SmsGatewayViewDto {
  enabled: boolean;
  apiUrl: string;
  senderId: string;
  /** How numbers are written for the gateway. */
  phoneFormat: '8801' | '01' | '+8801';
  /** Poisha per SMS part. */
  rate: number;
  /** Last 4 characters of the saved API key, or null when none is saved. */
  keyHint: string | null;
  /** The saved key can't be read (server secret changed): type it again. */
  keyUnreadable: boolean;
  /** Used right now: gateway (Admin → SMS), bulksmsbd/http (.env) or console (test mode). */
  active: 'gateway' | 'bulksmsbd' | 'http' | 'console';
}
