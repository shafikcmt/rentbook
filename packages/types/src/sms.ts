// ---------------------------------------------------------------------------
// SMS accounting: how many SMS parts a text uses and what it costs.
// ---------------------------------------------------------------------------

/** What an SMS was sent for. Keep in sync with the Prisma `SmsPurpose` enum. */
export const SMS_PURPOSES = [
  'OTP',
  'TRIP',
  'PARTNER',
  'INVITE',
  'BUSINESS',
  'SAFETY',
  'REMINDER',
  'ADMIN',
  'OTHER',
] as const;
export type SmsPurpose = (typeof SMS_PURPOSES)[number];

/** SENT = handed to the gateway, FAILED = gateway refused, TEST = test mode (nothing sent). */
export const SMS_STATUSES = ['SENT', 'FAILED', 'TEST'] as const;
export type SmsStatus = (typeof SMS_STATUSES)[number];

// GSM 03.38 basic set; anything outside it (Bangla, emoji) makes the SMS Unicode.
const GSM_BASIC =
  '@£$¥èéùìòÇ\nØø\rÅåΔ_ΦΓΛΩΠΨΣΘΞÆæßÉ !"#¤%&\'()*+,-./0123456789:;<=>?¡ABCDEFGHIJKLMNOPQRSTUVWXYZÄÖÑÜ§¿abcdefghijklmnopqrstuvwxyzäöñüà';
// These take two characters (escape + char) in GSM encoding.
const GSM_EXTENDED = '^{}\\[~]|€\f';

/**
 * Number of SMS parts the gateway bills for this text.
 * English (GSM): 160 chars in one SMS, 153 per part when longer.
 * Bangla / Unicode: 70 chars in one SMS, 67 per part when longer.
 */
export function smsParts(text: string): number {
  let gsmLength = 0;
  let unicode = false;
  const chars = [...text];
  for (const ch of chars) {
    if (GSM_BASIC.includes(ch)) gsmLength += 1;
    else if (GSM_EXTENDED.includes(ch)) gsmLength += 2;
    else {
      unicode = true;
      break;
    }
  }
  if (unicode) {
    // UCS-2 counts UTF-16 code units (an emoji is two).
    const length = text.length;
    if (length === 0) return 1;
    return length <= 70 ? 1 : Math.ceil(length / 67);
  }
  if (gsmLength === 0) return 1;
  return gsmLength <= 160 ? 1 : Math.ceil(gsmLength / 153);
}

/** Cost in poisha: parts × rate per part. Failed and test SMS cost nothing. */
export function smsCost(parts: number, ratePoisha: number, status: SmsStatus): number {
  if (status !== 'SENT') return 0;
  return Math.max(0, Math.round(parts)) * Math.max(0, Math.round(ratePoisha));
}

/** Money still owed to the SMS account: everything spent minus everything recharged back. */
export function smsDue(totalCostPoisha: number, totalRechargedPoisha: number): number {
  return totalCostPoisha - totalRechargedPoisha;
}
