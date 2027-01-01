// Provider payout settings. A missing row, or a provider whose Stripe
// account is not ready, keeps today's behaviour: the gym receives the money.

export type PayoutMode = 'gym' | 'coach' | 'split';

export interface ProviderPayoutRow {
  coach_id: string;
  gym_id: string;
  payout_mode: PayoutMode;
  gym_split_percent: number | string;
  stripe_account_id: string | null;
  stripe_account_status: string;
  stripe_onboarding_complete: boolean;
}

export function isPayoutMode(value: unknown): value is PayoutMode {
  return value === 'gym' || value === 'coach' || value === 'split';
}

export function gymSplitPercent(value: unknown): number | null {
  const percent = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(percent) || percent < 0 || percent > 100) return null;
  return Math.round(percent * 100) / 100;
}

export function providerAccountReady(row: ProviderPayoutRow | null | undefined): boolean {
  return Boolean(row?.stripe_account_id && row.stripe_onboarding_complete);
}

export function connectAccountStatus(account: {
  charges_enabled?: boolean | null;
  payouts_enabled?: boolean | null;
  details_submitted?: boolean | null;
}): 'active' | 'restricted' | 'onboarding' {
  if (account.charges_enabled && account.payouts_enabled) return 'active';
  if (account.details_submitted) return 'restricted';
  return 'onboarding';
}
