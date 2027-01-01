import { useCallback, useEffect, useState } from 'react';
import { authFetch } from '../../lib/auth';
import { Button, Card } from '../common';
import styles from './ProviderPayoutPanel.module.scss';

interface PayoutSettings {
  payout_mode: 'gym' | 'coach' | 'split';
  gym_split_percent: number | string;
  stripe_account_status: string;
  stripe_onboarding_complete: boolean;
}

const MODE_LABELS = {
  gym: 'Gym account',
  coach: 'Straight to me',
  split: 'Split with the gym',
} as const;

export function ProviderPayoutPanel() {
  const [payout, setPayout] = useState<PayoutSettings | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const data = await authFetch<{ payout: PayoutSettings }>('/api/connect/provider-payout', { action: 'read' });
    setPayout(data.payout);
    if (data.payout.stripe_account_status !== 'not_started') {
      await authFetch('/api/connect/provider-account', { action: 'status' });
      const refreshed = await authFetch<{ payout: PayoutSettings }>('/api/connect/provider-payout', { action: 'read' });
      setPayout(refreshed.payout);
    }
  }, []);

  useEffect(() => {
    load().catch((err: unknown) => {
      setError(err instanceof Error ? err.message : 'Could not load payout settings.');
    });
  }, [load]);

  const connect = async () => {
    setBusy(true);
    setError(null);
    try {
      await authFetch('/api/connect/provider-account', { action: 'create' });
      const link = await authFetch<{ url: string }>('/api/connect/provider-account', { action: 'onboarding-link' });
      window.location.href = link.url;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not start Stripe onboarding.');
      setBusy(false);
    }
  };

  const openDashboard = async () => {
    setBusy(true);
    setError(null);
    try {
      const link = await authFetch<{ url: string }>('/api/connect/provider-account', { action: 'dashboard-link' });
      window.location.href = link.url;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not open the Stripe dashboard.');
      setBusy(false);
    }
  };

  const saveMode = async (payoutMode: PayoutSettings['payout_mode']) => {
    setBusy(true);
    setError(null);
    try {
      const data = await authFetch<{ payout: PayoutSettings }>('/api/connect/provider-payout', {
        action: 'mode',
        payoutMode,
      });
      setPayout(data.payout);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save the payout setting.');
    } finally {
      setBusy(false);
    }
  };

  const ready = payout?.stripe_onboarding_complete === true;

  return (
    <Card variant="raised">
      <div className={styles.panel}>
        <h3>Service payouts</h3>
        <p>
          Connect your own Stripe account with your personal email. Until that account is ready,
          service payments go to the gym and members can still book.
        </p>
        {error && <p className={styles.error}>{error}</p>}
        <p>
          Stripe status: {payout?.stripe_account_status?.replace('_', ' ') || 'not started'}
        </p>
        <div className={styles.actions}>
          <Button variant="primary" size="compact" onClick={() => void connect()} disabled={busy}>
            {ready ? 'Update Stripe details' : 'Connect Stripe'}
          </Button>
          {ready && (
            <Button variant="secondary" size="compact" onClick={() => void openDashboard()} disabled={busy}>
              Open Stripe dashboard
            </Button>
          )}
        </div>
        <fieldset className={styles.modes}>
          <legend>Where service payments go</legend>
          {(Object.keys(MODE_LABELS) as Array<keyof typeof MODE_LABELS>).map((mode) => (
            <label key={mode} className={styles.mode}>
              <input
                type="radio"
                name="payout-mode"
                value={mode}
                checked={(payout?.payout_mode || 'gym') === mode}
                disabled={busy || !payout}
                onChange={() => void saveMode(mode)}
              />
              {MODE_LABELS[mode]}
            </label>
          ))}
        </fieldset>
        <p>
          Gym split: {payout ? `${Number(payout.gym_split_percent)}%` : '—'}
          {' '}(set by the gym owner, shown here for you to read)
        </p>
        {!ready && payout && payout.payout_mode !== 'gym' && (
          <p>Your Stripe account is not ready yet, so payments still go to the gym.</p>
        )}
      </div>
    </Card>
  );
}
