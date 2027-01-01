import React, { useState, useEffect } from 'react';
import { Elements } from '@stripe/react-stripe-js';
import { Button, CardFields } from '../common';
import { authFetch } from '../../lib/auth';
import { useStripePayment } from '../../hooks/useStripePayment';
import { stripePromise } from '../../lib/stripe';
import { supabase } from '../../lib/supabase';
import { handlePaymentError } from '../../utils/payment';
import styles from './StripeCardSetupForm.module.scss';

interface StripeCardSetupFormProps {
  userId: string;
  gymId?: string;
  onSuccess: () => void;
  onError: (error: string) => void;
}

interface SetupFormProps {
  userId: string;
  clientSecret: string;
  onSuccess: () => void;
  onError: (error: string) => void;
}

/** The card step itself. Exported so Storybook can show it without a server. */
export const SetupForm: React.FC<SetupFormProps> = ({ userId, clientSecret, onSuccess, onError }) => {
  const pollForTrialSetup = async (userId: string, maxAttempts = 10): Promise<void> => {
    for (let i = 0; i < maxAttempts; i++) {
      const { data: trialMembership } = await supabase
        .from('trial_memberships')
        .select('status, stripe_payment_method_id')
        .eq('user_id', userId)
        .maybeSingle();

      if (trialMembership && trialMembership.stripe_payment_method_id) {
        return;
      }

      // Wait 1 second before next attempt
      await new Promise(resolve => setTimeout(resolve, 1000));
    }

    throw new Error('Trial setup timeout');
  };

  const { submit, isProcessing, stripe } = useStripePayment({
    mode: 'setup',
    clientSecret,
    onError,
    onSuccess: async () => {
      // Setup succeeded, wait for webhook to process
      await pollForTrialSetup(userId);
      onSuccess();
    },
  });

  return (
    <form onSubmit={submit} className={styles.setupForm}>
      <div className={styles.infoSection}>
        <div className={styles.infoIcon}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <circle cx="12" cy="12" r="10"></circle>
            <line x1="12" y1="16" x2="12" y2="12"></line>
            <line x1="12" y1="8" x2="12.01" y2="8"></line>
          </svg>
        </div>
        <div className={styles.infoText}>
          <h4>Your card won't be charged</h4>
          <p>
            We save your card with Stripe to confirm your free trial. Nothing is taken
            now, or when the trial ends.
          </p>
        </div>
      </div>

      <CardFields />

      <div className={styles.trialInfo}>
        <p>
          <strong>What happens next:</strong>
        </p>
        <ul>
          <li>Your 7-day trial starts once your card is confirmed</li>
          <li>Book and attend classes during your trial</li>
          <li>After 7 days, your trial simply ends</li>
          <li>To keep training, choose a membership from your dashboard</li>
        </ul>
      </div>

      <Button
        type="submit"
        variant="primary"
        size="prominent"
        fullWidth
        disabled={!stripe || isProcessing}
      >
        {isProcessing ? 'Setting up...' : 'Complete Trial Setup'}
      </Button>

      <p className={styles.secureNote}>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <rect x="3" y="11" width="18" height="11" rx="2" ry="2"></rect>
          <path d="M7 11V7a5 5 0 0 1 10 0v4"></path>
        </svg>
        Your payment information is securely processed by Stripe
      </p>
    </form>
  );
};

const StripeCardSetupForm: React.FC<StripeCardSetupFormProps> = ({
  userId,
  gymId,
  onSuccess,
  onError,
}) => {
  const [clientSecret, setClientSecret] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    if (userId) {
      createSetupIntent();
    }
  }, [userId]);

  const createSetupIntent = async () => {
    setIsLoading(true);

    try {
      const data = await authFetch<{ clientSecret: string }>('/api/payments/create-setup-intent', { userId, gymId });
      setClientSecret(data.clientSecret);
    } catch (err) {
      onError(handlePaymentError(err));
    } finally {
      setIsLoading(false);
    }
  };

  if (isLoading) {
    return (
      <div className={styles.stripeSetupLoading}>
        <div className={styles.stripeSetupSpinner}></div>
        <p>Setting up the card form...</p>
      </div>
    );
  }

  if (!clientSecret) {
    return (
      <div className={styles.stripeSetupError}>
        <p>The card form could not be loaded</p>
        <Button variant="secondary" size="default" onClick={createSetupIntent}>
          Try Again
        </Button>
      </div>
    );
  }

  return (
    <Elements stripe={stripePromise}>
      <SetupForm
        userId={userId}
        clientSecret={clientSecret}
        onSuccess={onSuccess}
        onError={onError}
      />
    </Elements>
  );
};

export default StripeCardSetupForm;
