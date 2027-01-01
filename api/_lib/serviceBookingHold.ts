// A paid service booking is held before Stripe is charged. The webhook
// confirms it. An unpaid hold that is left behind is released after this
// window so the provider's time can be booked again.

export const SERVICE_HOLD_MINUTES = 30;

export function refundEligibleUntil(bookingDate: string, startTime: string): Date {
  const start = new Date(`${bookingDate}T${normalizeTime(startTime)}`);
  return new Date(start.getTime() - 24 * 60 * 60 * 1000);
}

export function holdExpired(createdAt: string, now = new Date()): boolean {
  const created = new Date(createdAt).getTime();
  if (!Number.isFinite(created)) return false;
  return now.getTime() - created >= SERVICE_HOLD_MINUTES * 60 * 1000;
}

export function normalizeTime(value: string): string {
  const parts = String(value || '').split(':');
  const hours = parts[0]?.padStart(2, '0') || '00';
  const minutes = (parts[1] || '00').padStart(2, '0');
  const seconds = (parts[2] || '00').padStart(2, '0');
  return `${hours}:${minutes}:${seconds}`;
}

export function timesOverlap(
  startA: string,
  endA: string,
  startB: string,
  endB: string,
): boolean {
  const aStart = normalizeTime(startA);
  const aEnd = normalizeTime(endA);
  const bStart = normalizeTime(startB);
  const bEnd = normalizeTime(endB);
  return aStart < bEnd && bStart < aEnd;
}

export function bookingMatchesService(input: {
  serviceCoachId: string;
  serviceGymId: string | null;
  requestedCoachId: string;
  memberGymId: string | null;
}): string | null {
  if (!input.serviceGymId || !input.memberGymId) {
    return 'This service is not attached to a gym.';
  }
  if (input.serviceCoachId !== input.requestedCoachId) {
    return 'This service does not belong to that provider.';
  }
  if (input.serviceGymId !== input.memberGymId) {
    return 'This service is not offered at your gym.';
  }
  return null;
}
