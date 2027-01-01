export interface MemberCancelBooking {
  status: 'pending' | 'confirmed' | 'cancelled' | 'completed';
  paymentStatus?: string | null;
  refundEligibleUntil?: string | null;
}

export interface MemberCancelOption {
  canCancel: boolean;
  refunds: boolean;
  label: string;
  confirmMessage: string;
}

export function memberCancelOption(
  booking: MemberCancelBooking,
  now = new Date(),
): MemberCancelOption {
  if (booking.status === 'cancelled' || booking.status === 'completed') {
    return {
      canCancel: false,
      refunds: false,
      label: '',
      confirmMessage: '',
    };
  }

  const paid = booking.paymentStatus === 'paid';
  const deadline = booking.refundEligibleUntil ? new Date(booking.refundEligibleUntil) : null;
  const refunds = paid && deadline !== null && now < deadline;

  if (refunds) {
    return {
      canCancel: true,
      refunds: true,
      label: 'Cancel and refund',
      confirmMessage: 'Cancel this booking and refund the payment?',
    };
  }

  if (paid) {
    return {
      canCancel: true,
      refunds: false,
      label: 'Cancel (no refund)',
      confirmMessage:
        'This session starts within 24 hours, so the payment will not be refunded. Cancel anyway?',
    };
  }

  return {
    canCancel: true,
    refunds: false,
    label: 'Cancel',
    confirmMessage: 'Cancel this booking?',
  };
}
