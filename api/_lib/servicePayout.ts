// Service payments go to the gym until the provider's own Stripe account
// is ready. Straight to me is a destination charge to the coach. Split
// with the gym uses separate charges and transfers, because one payment
// has to reach two connected accounts. The platform fee stays the same.

import {
  destinationCharge,
  platformFeePercent,
  type DestinationCharge,
  type GymPayout,
} from './connectCharge.js';
import {
  providerAccountReady,
  type PayoutMode,
  type ProviderPayoutRow,
} from './providerPayout.js';

export interface ServicePayoutPlan {
  mode: PayoutMode;
  charge: 'destination' | 'separate';
  destination: string | null;
  applicationFeeAmount: number;
  applicationFeePercent: number;
  coachAccountId: string | null;
  gymAccountId: string;
  coachAmount: number;
  gymAmount: number;
}

export function servicePaymentDestination(
  gym: GymPayout | null | undefined,
  amountInPence: number,
): DestinationCharge {
  return destinationCharge(gym, amountInPence);
}

export function planServicePayout(
  gym: GymPayout | null | undefined,
  provider: ProviderPayoutRow | null | undefined,
  amountInPence: number,
): ServicePayoutPlan {
  const gymCharge = destinationCharge(gym, amountInPence);
  const fee = gymCharge.applicationFeeAmount;
  const remainder = amountInPence - fee;
  const requested = provider?.payout_mode || 'gym';
  const ready = providerAccountReady(provider);

  if (!ready || requested === 'gym') {
    return {
      mode: 'gym',
      charge: 'destination',
      destination: gymCharge.destination,
      applicationFeeAmount: fee,
      applicationFeePercent: gymCharge.applicationFeePercent,
      coachAccountId: provider?.stripe_account_id || null,
      gymAccountId: gymCharge.destination,
      coachAmount: 0,
      gymAmount: remainder,
    };
  }

  const coachAccountId = provider!.stripe_account_id!;

  if (requested === 'coach') {
    return {
      mode: 'coach',
      charge: 'destination',
      destination: coachAccountId,
      applicationFeeAmount: fee,
      applicationFeePercent: gymCharge.applicationFeePercent,
      coachAccountId,
      gymAccountId: gymCharge.destination,
      coachAmount: remainder,
      gymAmount: 0,
    };
  }

  const split = Number(provider?.gym_split_percent || 0);
  const gymAmount = Math.round(remainder * (split / 100));
  const coachAmount = remainder - gymAmount;

  return {
    mode: 'split',
    charge: 'separate',
    destination: null,
    applicationFeeAmount: fee,
    applicationFeePercent: platformFeePercent(gym?.platform_fee_percent),
    coachAccountId,
    gymAccountId: gymCharge.destination,
    coachAmount,
    gymAmount,
  };
}

export function paymentIntentPayout(plan: ServicePayoutPlan): {
  transfer_data?: { destination: string };
  application_fee_amount?: number;
  transfer_group?: string;
} {
  if (plan.charge === 'separate') {
    return {};
  }
  return {
    transfer_data: { destination: plan.destination! },
    ...(plan.applicationFeeAmount > 0
      ? { application_fee_amount: plan.applicationFeeAmount }
      : {}),
  };
}
