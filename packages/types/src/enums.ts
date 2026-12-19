/**
 * Shared enums. Keep these in sync with the Prisma enums in apps/api/prisma/schema.prisma.
 */

export const UserRole = {
  SUPER_ADMIN: 'SUPER_ADMIN',
  ADMIN: 'ADMIN',
  OWNER: 'OWNER',
  DRIVER: 'DRIVER',
  CUSTOMER: 'CUSTOMER',
} as const;
export type UserRole = (typeof UserRole)[keyof typeof UserRole];

export const VehicleType = {
  BIKE: 'BIKE',
  CAR: 'CAR',
  MICROBUS: 'MICROBUS',
  PICKUP: 'PICKUP',
  TRUCK: 'TRUCK',
} as const;
export type VehicleType = (typeof VehicleType)[keyof typeof VehicleType];

export const TripType = {
  /** Point-to-point ride or delivery */
  ONE_WAY: 'ONE_WAY',
  /** Car rent up-down trip, waiting charge applies */
  ROUND_TRIP: 'ROUND_TRIP',
} as const;
export type TripType = (typeof TripType)[keyof typeof TripType];

export const PricingMode = {
  /** Admin-defined fixed fare (short trips) */
  FIXED: 'FIXED',
  /** Owners bid within the admin min/max (long routes) */
  BIDDING: 'BIDDING',
} as const;
export type PricingMode = (typeof PricingMode)[keyof typeof PricingMode];

export const TripStatus = {
  REQUESTED: 'REQUESTED',
  BIDDING: 'BIDDING',
  ACCEPTED: 'ACCEPTED',
  DRIVER_ARRIVING: 'DRIVER_ARRIVING',
  IN_PROGRESS: 'IN_PROGRESS',
  WAITING: 'WAITING',
  COMPLETED: 'COMPLETED',
  CANCELLED: 'CANCELLED',
} as const;
export type TripStatus = (typeof TripStatus)[keyof typeof TripStatus];

export const PaymentMethod = {
  CASH: 'CASH',
  ONLINE: 'ONLINE',
  WALLET: 'WALLET',
  /** Business account: added to the company's monthly bill */
  INVOICE: 'INVOICE',
} as const;
export type PaymentMethod = (typeof PaymentMethod)[keyof typeof PaymentMethod];

export const TicketStatus = {
  /** Waiting for the support team */
  OPEN: 'OPEN',
  /** Support replied, waiting for the user */
  ANSWERED: 'ANSWERED',
  CLOSED: 'CLOSED',
} as const;
export type TicketStatus = (typeof TicketStatus)[keyof typeof TicketStatus];

export const Locale = {
  BN: 'bn',
  EN: 'en',
} as const;
export type Locale = (typeof Locale)[keyof typeof Locale];

/** Online payment gateways. bKash direct; Nagad direct; cards (Visa/Mastercard/Amex) via SSLCommerz. */
export const PaymentGateway = {
  BKASH: 'bkash',
  NAGAD: 'nagad',
  CARD: 'card',
} as const;
export type PaymentGateway = (typeof PaymentGateway)[keyof typeof PaymentGateway];
export const PAYMENT_GATEWAYS: PaymentGateway[] = ['bkash', 'nagad', 'card'];

export const BusinessStatus = {
  PENDING: 'PENDING',
  ACTIVE: 'ACTIVE',
  REJECTED: 'REJECTED',
} as const;
export type BusinessStatus = (typeof BusinessStatus)[keyof typeof BusinessStatus];
