export const CLASS_BOOKING_REQUIRES_MEMBERSHIP =
  'You need an active membership or trial before you can book a class.';

/** An active membership or a trial that has not ended is enough to book a class. */
export function hasClassBookingAccess(input: {
  subscriptionStatus?: string | null;
  trialStatus?: string | null;
  trialEndsAt?: string | null;
  now?: Date;
}): boolean {
  if (input.subscriptionStatus === 'active' || input.subscriptionStatus === 'trialing') {
    return true;
  }

  if (input.trialStatus !== 'active') return false;
  if (!input.trialEndsAt) return true;

  const ends = new Date(input.trialEndsAt);
  if (Number.isNaN(ends.getTime())) return false;
  return ends.getTime() > (input.now ?? new Date()).getTime();
}
