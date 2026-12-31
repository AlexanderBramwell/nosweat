// A stored 0% stays 0%. The gym still receives the transfer. A missing
// fee stays at the 10% default. A gym that has not finished Connect
// cannot be charged.

export const CONNECT_NOT_READY = 'Gym has not completed payment setup';

export class ConnectNotReadyError extends Error {
  constructor() {
    super(CONNECT_NOT_READY);
    this.name = 'ConnectNotReadyError';
  }
}

export interface GymPayout {
  stripe_account_id?: string | null;
  stripe_onboarding_complete?: boolean | null;
  platform_fee_percent?: number | string | null;
}

export interface DestinationCharge {
  destination: string;
  applicationFeeAmount: number;
  applicationFeePercent: number;
}

export function platformFeePercent(stored: number | string | null | undefined): number {
  if (stored === null || stored === undefined || stored === '') return 10;
  const percent = typeof stored === 'number' ? stored : Number(stored);
  if (!Number.isFinite(percent)) return 10;
  return percent;
}

export function destinationCharge(
  gym: GymPayout | null | undefined,
  amountInPence: number,
): DestinationCharge {
  if (!gym?.stripe_account_id || !gym.stripe_onboarding_complete) {
    throw new ConnectNotReadyError();
  }

  const applicationFeePercent = platformFeePercent(gym.platform_fee_percent);
  return {
    destination: gym.stripe_account_id,
    applicationFeeAmount: Math.round(amountInPence * (applicationFeePercent / 100)),
    applicationFeePercent,
  };
}

// Stripe rejects an application fee of 0 on a payment, so a 0% fee is sent
// as a transfer with no fee. The destination is always set.
export function paymentIntentShare(charge: DestinationCharge): {
  transfer_data: { destination: string };
  application_fee_amount?: number;
} {
  return {
    transfer_data: { destination: charge.destination },
    ...(charge.applicationFeeAmount > 0
      ? { application_fee_amount: charge.applicationFeeAmount }
      : {}),
  };
}
