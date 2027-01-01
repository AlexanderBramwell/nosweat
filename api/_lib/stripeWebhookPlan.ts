// Decide what a verified Stripe event should do. A service payment must
// not create a day-pass booking. A replayed event does nothing. A failed
// invoice is its own action.

export type WebhookPlan =
  | { action: 'duplicate' }
  | { action: 'day-pass'; paymentIntentId: string }
  | { action: 'service-booking'; paymentIntentId: string; amount: number }
  | { action: 'invoice-payment-failed'; subscriptionId: string | null }
  | { action: 'other' };

export interface StripeEventLike {
  id: string;
  type: string;
  data: {
    object: {
      id?: string;
      amount?: number;
      metadata?: { payment_type?: string } | null;
      subscription?: string | { id?: string } | null;
    };
  };
}

function subscriptionId(value: StripeEventLike['data']['object']['subscription']): string | null {
  if (typeof value === 'string' && value.length > 0) return value;
  if (value && typeof value === 'object' && typeof value.id === 'string') return value.id;
  return null;
}

export function planStripeEvent(event: StripeEventLike, processedIds: ReadonlySet<string>): WebhookPlan {
  if (processedIds.has(event.id)) return { action: 'duplicate' };

  if (event.type === 'payment_intent.succeeded') {
    const paymentType = event.data.object.metadata?.payment_type;
    const paymentIntentId = event.data.object.id ?? '';
    if (paymentType === 'service-booking') {
      return {
        action: 'service-booking',
        paymentIntentId,
        amount: event.data.object.amount ?? 0,
      };
    }
    // Membership payments arrive here too. Their checkout event saves them.
    if (paymentType === 'day-pass') return { action: 'day-pass', paymentIntentId };
    return { action: 'other' };
  }

  if (event.type === 'invoice.payment_failed') {
    return {
      action: 'invoice-payment-failed',
      subscriptionId: subscriptionId(event.data.object.subscription),
    };
  }

  return { action: 'other' };
}
