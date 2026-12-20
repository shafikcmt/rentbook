/** Passwords: at least this many characters. Kept short so it is easy on a phone. */
export const PASSWORD_MIN = 6;

/** Simple check shared by the API and every login screen. */
export function isValidPassword(password: string): boolean {
  return password.length >= PASSWORD_MIN && password.length <= 100;
}
