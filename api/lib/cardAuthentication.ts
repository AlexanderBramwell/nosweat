// Let the bank ask for 3-D Secure when the payment needs it.
// 'automatic' does not force a challenge on every card. A test card that
// requires authentication can still show one. The booking is not marked
// paid here; the webhook does that after Stripe confirms success.

export const cardAuthentication = {
  automatic_payment_methods: { enabled: true as const },
  payment_method_options: {
    card: { request_three_d_secure: 'automatic' as const },
  },
};
