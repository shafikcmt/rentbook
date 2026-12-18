import { randomInt } from 'node:crypto';

// No 0/O/1/I so codes are easy to read out on the phone.
const ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';

export function randomCode(length: number): string {
  let out = '';
  for (let i = 0; i < length; i++) out += ALPHABET[randomInt(ALPHABET.length)];
  return out;
}

export const tripCode = () => `RB-${randomCode(5)}`;
export const referralCode = () => `RB${randomCode(5)}`;
