// Service payments go to the gym's Stripe Connect account today.
// A later change can send the money to the provider instead, without
// changing how a booking is held or confirmed.

import {
  destinationCharge,
  type DestinationCharge,
  type GymPayout,
} from './connectCharge.js';

export function servicePaymentDestination(
  gym: GymPayout | null | undefined,
  amountInPence: number,
): DestinationCharge {
  return destinationCharge(gym, amountInPence);
}
