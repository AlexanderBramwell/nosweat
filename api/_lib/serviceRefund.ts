// A service refund sends the member's money back in full.
// A destination charge reverses the transfer to the gym or the coach.
// A split charge has no destination transfer, so the coach and gym
// transfers are reversed first, then the platform charge is refunded.
// refund_application_fee is true on a destination charge so the platform
// returns its fee as well.

export const serviceRefundParams = {
  reverse_transfer: true,
  refund_application_fee: true,
} as const;

export function serviceRefundCreateParams(
  paymentIntentId: string,
  payoutMode: string | null | undefined = 'gym',
) {
  if (payoutMode === 'split') {
    return { payment_intent: paymentIntentId };
  }
  return {
    payment_intent: paymentIntentId,
    ...serviceRefundParams,
  };
}
