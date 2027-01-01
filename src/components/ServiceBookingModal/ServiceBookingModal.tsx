import { useEffect, useState } from 'react';
import { Button, Modal } from '../common';
import { ServicePaymentForm } from '../ServicePaymentForm';
import { type CoachService, SERVICE_LABELS, type ServiceType } from '../../services/coachServicesService';
import { authFetch } from '../../lib/auth';
import styles from './ServiceBookingModal.module.scss';

interface ServiceBookingModalProps {
  service: CoachService;
  memberId: string;
  onClose: () => void;
  onSuccess: () => void;
}

interface PaymentData {
  clientSecret?: string;
  paymentIntentId?: string;
  bookingId: string;
  requiresPayment: boolean;
  amount?: number;
  refundEligibleUntil: string;
  bookingDetails: {
    bookingId: string;
    serviceId: string;
    coachId: string;
    memberId: string;
    bookingDate: string;
    startTime: string;
    endTime: string;
    notes?: string;
    coachName: string;
    serviceType: ServiceType;
    hourlyRate: number;
  };
}

interface DayAvailability {
  date: string;
  slots: string[];
}

const formatTimeSlot = (time: string): string => time.slice(0, 5);

const monthKey = (date: Date): string =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;

const isoDate = (date: Date): string =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;

export const ServiceBookingModal = ({
  service,
  memberId,
  onClose,
  onSuccess,
}: ServiceBookingModalProps) => {
  const [selectedDate, setSelectedDate] = useState<Date | null>(null);
  const [selectedTime, setSelectedTime] = useState<string | null>(null);
  const [notes, setNotes] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [step, setStep] = useState<'select' | 'payment' | 'success'>('select');
  const [paymentData, setPaymentData] = useState<PaymentData | null>(null);
  const [month, setMonth] = useState(() => new Date(new Date().getFullYear(), new Date().getMonth(), 1));
  const [days, setDays] = useState<DayAvailability[]>([]);
  const [loadingDays, setLoadingDays] = useState(true);

  const hasRate = service.hourlyRate && service.hourlyRate > 0;
  const selectedKey = selectedDate ? isoDate(selectedDate) : '';
  const selectedSlots = days.find((day) => day.date === selectedKey)?.slots || [];

  useEffect(() => {
    let cancelled = false;
    setLoadingDays(true);
    authFetch<{ days: DayAvailability[] }>('/api/payments/service-availability', {
      serviceId: service.id,
      month: monthKey(month),
    })
      .then((data) => {
        if (!cancelled) setDays(data.days || []);
      })
      .catch(() => {
        if (!cancelled) setDays([]);
      })
      .finally(() => {
        if (!cancelled) setLoadingDays(false);
      });
    return () => {
      cancelled = true;
    };
  }, [service.id, month]);

  const releaseHold = async (bookingId: string) => {
    try {
      await authFetch('/api/payments/refund-service-booking', {
        bookingId,
        userId: memberId,
      });
    } catch (err) {
      console.error('Error releasing the held booking:', err);
    }
  };

  const handleContinueToPayment = async () => {
    if (!selectedDate || !selectedTime) return;

    setIsSubmitting(true);
    setError(null);

    try {
      const bookingDate = isoDate(selectedDate);
      const startTime = selectedTime;
      const durationMinutes = service.durationMinutes || 60;
      const [hours, minutes] = selectedTime.split(':').map(Number);
      const endTotal = hours * 60 + (minutes || 0) + durationMinutes;
      const endTime = `${String(Math.floor(endTotal / 60)).padStart(2, '0')}:${String(endTotal % 60).padStart(2, '0')}`;

      // Hold the booking on the server first. A paid booking is confirmed by the webhook.
      const data = await authFetch<PaymentData>('/api/payments/create-service-payment-intent', {
        serviceId: service.id,
        coachId: service.coachId,
        memberId,
        bookingDate,
        startTime,
        endTime,
        notes: notes || undefined,
      });

      if (!data.requiresPayment) {
        setStep('success');
        setTimeout(() => {
          onSuccess();
        }, 2000);
        return;
      }

      setPaymentData(data);
      setStep('payment');
    } catch (err) {
      console.error('Error holding the booking:', err);
      setError(err instanceof Error ? err.message : 'Failed to hold this booking');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handlePaymentSuccess = async () => {
    setStep('success');
    setTimeout(() => {
      onSuccess();
    }, 2000);
  };

  const handlePaymentError = (errorMessage: string) => {
    setError(errorMessage);
  };

  const handleClose = () => {
    if (paymentData?.bookingId && step === 'payment') {
      void releaseHold(paymentData.bookingId);
    }
    onClose();
  };

  const canProceed = selectedDate && selectedTime;

  return (
    <Modal isOpen onClose={handleClose}>
      <div className={styles.modal}>
        <div className={styles.serviceBookingHeader}>
          <h2>Book {SERVICE_LABELS[service.serviceType]}</h2>
        </div>

        <div className={styles.coachInfo}>
          <div className={styles.coachAvatar}>
            {service.coachName?.charAt(0).toUpperCase() || 'C'}
          </div>
          <div>
            <p className={styles.coachName}>{service.coachName}</p>
            {service.hourlyRate && (
              <p className={styles.rate}>
                £{((service.hourlyRate * (service.durationMinutes || 60)) / 60).toFixed(2)} for {service.durationMinutes || 60} minutes
              </p>
            )}
          </div>
        </div>

        {step === 'select' && (
          <>
            <div className={styles.serviceBookingSection}>
              <div className={styles.calendarHeader}>
                <Button
                  variant="secondary"
                  size="compact"
                  onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1))}
                >
                  Previous month
                </Button>
                <h3>{month.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })}</h3>
                <Button
                  variant="secondary"
                  size="compact"
                  onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1))}
                >
                  Next month
                </Button>
              </div>
              {loadingDays ? (
                <p>Loading free days...</p>
              ) : (
                <div className={styles.dateGrid}>
                  {days.map((day) => {
                    const date = new Date(`${day.date}T00:00:00`);
                    const isSelected = selectedKey === day.date;
                    const hasSlots = day.slots.length > 0;
                    return (
                      <button
                        key={day.date}
                        type="button"
                        disabled={!hasSlots}
                        className={`${styles.dateButton} ${isSelected ? styles.selected : ''} ${hasSlots ? styles.hasSlots : ''}`}
                        onClick={() => {
                          setSelectedDate(date);
                          setSelectedTime(null);
                        }}
                      >
                        <span className={styles.dayName}>
                          {date.toLocaleDateString('en-GB', { weekday: 'short' })}
                        </span>
                        <span className={styles.dayNumber}>{date.getDate()}</span>
                        <span className={styles.monthName}>
                          {hasSlots ? `${day.slots.length} free` : 'None'}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <div className={styles.serviceBookingSection}>
              <h3>Select a Time</h3>
              {selectedDate && selectedSlots.length === 0 ? (
                <p>No free times on this day.</p>
              ) : (
                <div className={styles.timeGrid}>
                  {selectedSlots.map((time) => {
                    const isSelected = selectedTime === time;
                    return (
                      <button
                        key={time}
                        type="button"
                        className={`${styles.timeButton} ${isSelected ? styles.selected : ''}`}
                        onClick={() => setSelectedTime(time)}
                      >
                        {formatTimeSlot(time)}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <div className={styles.serviceBookingSection}>
              <h3>Notes (Optional)</h3>
              <textarea
                className={styles.notesInput}
                placeholder="Any specific requirements or goals for this session..."
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                rows={3}
              />
            </div>

            {error && <p className={styles.serviceBookingError}>{error}</p>}

            <div className={styles.serviceBookingActions}>
              <Button variant="secondary" onClick={handleClose}>
                Cancel
              </Button>
              <Button
                variant="primary"
                onClick={handleContinueToPayment}
                disabled={!canProceed || isSubmitting}
              >
                {isSubmitting
                  ? 'Loading...'
                  : hasRate
                    ? `Continue to Payment (£${((Number(service.hourlyRate) * (service.durationMinutes || 60)) / 60).toFixed(2)})`
                    : 'Confirm Booking'}
              </Button>
            </div>
          </>
        )}

        {step === 'payment' && paymentData && (
          <>
            {error && <p className={styles.serviceBookingError}>{error}</p>}
            <ServicePaymentForm
              clientSecret={paymentData.clientSecret || ''}
              paymentIntentId={paymentData.paymentIntentId || ''}
              bookingDetails={paymentData.bookingDetails}
              amount={paymentData.amount || 0}
              onSuccess={handlePaymentSuccess}
              onError={handlePaymentError}
              onCancel={() => {
                void releaseHold(paymentData.bookingId);
                setStep('select');
                setPaymentData(null);
                setError(null);
              }}
            />
          </>
        )}

        {step === 'success' && (
          <div className={styles.successSection}>
            <div className={styles.successIcon}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"></path>
                <polyline points="22 4 12 14.01 9 11.01"></polyline>
              </svg>
            </div>
            <h3>Booking requested</h3>
            <p>Your booking is held. If you paid, it is confirmed once Stripe accepts the payment. Otherwise the coach will confirm it shortly.</p>
          </div>
        )}
      </div>
    </Modal>
  );
};
