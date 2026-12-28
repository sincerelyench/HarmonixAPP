export const GUEST_EMAIL_SUFFIX = "@guest.ha2.local";

export function isGuestEmail(email: string | null | undefined): boolean {
  if (!email) return false;
  return email.trim().toLowerCase().endsWith(GUEST_EMAIL_SUFFIX);
}
