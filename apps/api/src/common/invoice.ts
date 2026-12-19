import type { PrismaService } from '../prisma/prisma.service';

/** What a customer pays for a trip: fare + waiting − discount (poisha). */
export function tripTotal(t: {
  finalFare: number | null;
  estimatedFare?: number | null;
  waitingCharge: number;
  discount: number;
}) {
  const total = (t.finalFare ?? t.estimatedFare ?? 0) + t.waitingCharge;
  return total - Math.min(t.discount, total);
}

/** Unpaid monthly-bill amount of a business: completed INVOICE trips not paid yet. */
export async function unpaidInvoiceTotal(
  prisma: PrismaService,
  businessId: string,
): Promise<number> {
  const trips = await prisma.trip.findMany({
    where: {
      businessId,
      paymentMethod: 'INVOICE',
      paymentStatus: 'UNPAID',
      status: { not: 'CANCELLED' },
    },
    select: { finalFare: true, estimatedFare: true, waitingCharge: true, discount: true },
  });
  return trips.reduce((sum, t) => sum + tripTotal(t), 0);
}
