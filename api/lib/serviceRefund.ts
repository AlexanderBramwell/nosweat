// A service refund sends the member's money back in full.
// reverse_transfer pulls the gym's share back from its Connect account.
// refund_application_fee is true on purpose: the platform returns its fee
// as well, so the member is not left short by the platform cut.

export const serviceRefundParams = {
  reverse_transfer: true,
  refund_application_fee: true,
} as const;

export function serviceRefundCreateParams(paymentIntentId: string) {
  return {
    payment_intent: paymentIntentId,
    ...serviceRefundParams,
  };
}
