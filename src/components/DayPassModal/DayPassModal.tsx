import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { Elements } from '@stripe/react-stripe-js';
import { Modal, Button, CardFields } from '../common';
import { useStripePayment } from '../../hooks/useStripePayment';
import { stripePromise } from '../../lib/stripe';
import { supabase } from '../../lib/supabase';
import { formatCurrency, formatPriceShort, friendlyPaymentError, DAY_PASS_PRICE_PENCE } from '../../utils/payment';
import { useAuth } from '../../contexts/AuthContext';
import { sanitizeInput } from '../../utils/security';
import { useTenant, useGymPath } from '../../contexts/TenantContext';
import type { User } from '@supabase/supabase-js';
import type { ClassSchedule } from '../../types';
import { createDayPassPaymentIntent, pollForBooking } from '../../services/dayPassService';
import { isPrimaryClass, getClassTypes, classifyClass } from '../../utils/classType';
import { datedClassId } from '../../lib/classSchedule';
import { formatDayPassTime, isPastClassToday } from './dayPassTimes';
import styles from './DayPassModal.module.scss';

interface DayPassModalProps {
  isOpen: boolean;
  onClose: () => void;
}

type Step = 'auth' | 'class-selection' | 'payment' | 'success';

interface PaymentFormProps {
  userId: string;
  clientSecret: string;
  onSuccess: (bookingId: string) => void;
  onError: (error: string) => void;
}

const PaymentForm: React.FC<PaymentFormProps> = ({
  userId,
  clientSecret,
  onSuccess,
  onError,
}) => {
  const { gym } = useTenant();
  const pricePence = gym?.day_pass_price_pence ?? DAY_PASS_PRICE_PENCE;
  const { submit, isProcessing, stripe } = useStripePayment({
    mode: 'payment',
    clientSecret,
    onError,
    onSuccess: async (intent) => {
      // Payment succeeded, poll for booking creation
      const bookingId = await pollForBooking(userId, intent.id);
      onSuccess(bookingId);
    },
  });

  return (
    <form onSubmit={submit} className={styles.paymentForm}>
      <CardFields />

      <Button
        type="submit"
        variant="primary"
        size="prominent"
        fullWidth
        disabled={!stripe || isProcessing}
      >
        {isProcessing ? 'Processing...' : `Pay ${formatCurrency(pricePence, 'gbp')} and Book Class`}
      </Button>
    </form>
  );
};

const DayPassModal: React.FC<DayPassModalProps> = ({ isOpen, onClose }) => {
  const navigate = useNavigate();
  const gymPath = useGymPath();
  const { schedule, gym, isDemoGym } = useTenant();
  const { login, signup } = useAuth();
  const dayPassPence = gym?.day_pass_price_pence ?? DAY_PASS_PRICE_PENCE;
  const dayPassLabel = formatPriceShort(dayPassPence);

  const weeklySchedule: ClassSchedule[] = useMemo(() =>
    schedule.map(entry => ({
      id: entry.id,
      day: entry.day_of_week,
      time: formatDayPassTime(entry.start_time),
      className: entry.class_name,
      coach: undefined,
      capacity: entry.max_capacity,
    })), [schedule]);
  const [currentStep, setCurrentStep] = useState<Step>('auth');
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [selectedClass, setSelectedClass] = useState<ClassSchedule | null>(null);
  const [clientSecret, setClientSecret] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [authMode, setAuthMode] = useState<'login' | 'signup'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [authNotice, setAuthNotice] = useState<string | null>(null);
  const [hasAgreedToDisclaimer, setHasAgreedToDisclaimer] = useState(false);
  const [selectedClassType, setSelectedClassType] = useState<'crossfit' | 'opengym'>('crossfit');

  // Check authentication status on mount
  useEffect(() => {
    checkAuth();
  }, []);

  // Reset state when modal closes
  useEffect(() => {
    if (!isOpen) {
      setCurrentStep('auth');
      setSelectedClass(null);
      setClientSecret(null);
      setError(null);
      setAuthError(null);
      setAuthNotice(null);
      setName('');
      setEmail('');
      setPassword('');
      setHasAgreedToDisclaimer(false);
      setSelectedClassType('crossfit');
    }
  }, [isOpen]);

  // Update step based on auth status
  useEffect(() => {
    if (isOpen && isAuthenticated) {
      setCurrentStep('class-selection');
    }
  }, [isOpen, isAuthenticated]);

  const checkAuth = async () => {
    const { data: { session } } = await supabase.auth.getSession();
    if (session?.user) {
      setIsAuthenticated(true);
      setUser(session.user);
      setCurrentStep('class-selection');
    } else {
      setIsAuthenticated(false);
      setUser(null);
      setCurrentStep('auth');
    }
  };

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthNotice(null);
    setIsLoading(true);

    try {
      // The shared sign-up saves their name and joins them to this gym.
      if (authMode === 'login') {
        await login(email.trim(), password);
      } else {
        await signup(email.trim(), password, sanitizeInput(name), gym?.slug);
      }

      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        setAuthMode('login');
        setAuthNotice('Check your email to confirm your account, then sign in here to carry on.');
        return;
      }
      setIsAuthenticated(true);
      setUser(session.user);
      setCurrentStep('class-selection');
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Authentication failed');
    } finally {
      setIsLoading(false);
    }
  };

  const handleClassSelection = (classInfo: ClassSchedule, selectedDate?: string, selectedType?: string) => {
    // Add the selected date and type to the class info
    const classWithDate = {
      ...classInfo,
      selectedDate: selectedDate || '',
      selectedType: selectedType || classInfo.className,
    };
    setSelectedClass(classWithDate as ClassSchedule);
    setCurrentStep('payment');
    createPaymentIntent(classWithDate as ClassSchedule);
  };

  const createPaymentIntent = async (classInfo: ClassSchedule) => {
    setIsLoading(true);
    setError(null);

    try {
      const clientSecret = await createDayPassPaymentIntent({
        userId: user?.id,
        classId: classInfo.id,
        gymId: gym?.id,
      });
      setClientSecret(clientSecret);
    } catch (err) {
      setError(friendlyPaymentError(err, 'day-pass'));
    } finally {
      setIsLoading(false);
    }
  };

  const handleSuccess = (bookingId: string) => {
    setCurrentStep('success');
    setTimeout(() => {
      navigate(gymPath(`/booking-confirmation?bookingId=${bookingId}`));
      onClose();
    }, 2000);
  };

  const handleError = (errorMessage: string) => {
    setError(friendlyPaymentError(errorMessage, 'day-pass'));
  };

  const handleBack = () => {
    if (currentStep === 'payment') {
      setCurrentStep('class-selection');
      setSelectedClass(null);
      setClientSecret(null);
    } else if (currentStep === 'class-selection') {
      setCurrentStep('auth');
    }
  };

  // Helper function to get next 7 days starting from today
  const getNext7Days = () => {
    const days = [];
    const today = new Date();

    for (let i = 0; i < 7; i++) {
      const date = new Date(today);
      date.setDate(today.getDate() + i);

      const dayName = date.toLocaleDateString('en-GB', { weekday: 'long' }).toLowerCase();
      const formattedDate = date.toLocaleDateString('en-GB', {
        day: 'numeric',
        month: 'short',
        year: 'numeric'
      });

      days.push({
        dayName,
        date: formattedDate,
        dateObj: date,
      });
    }

    return days;
  };

  const next7Days = getNext7Days();

  const getClassesByDay = (dayName: string, day: Date) => {
    // The id carries the date, so the pass is for that day and not every week.
    return weeklySchedule
      .filter(cls => cls.day === dayName && !isPastClassToday(day, cls.time))
      .map(cls => ({ ...cls, id: datedClassId(cls.id, day) }));
  };

  // Map the shared class-type classification to this modal's card styles.
  const classStyleByType: Record<string, string> = {
    specialty: styles.classSpecialty,
    both: styles.classBoth,
    'open-gym': styles.classOpenGym,
    crossfit: styles.classCrossFit,
  };
  const getClassTypeStyle = (className: string): string => classStyleByType[classifyClass(className)];

  // Label for the primary group class - generic on the demo gym.
  const primaryClassLabel = isDemoGym ? 'Group Training' : 'CrossFit';

  return (
    <Modal isOpen={isOpen} onClose={onClose}>
      <div className={`${styles.dayPassBody} ${styles.dayPassModal}`}>
        {/* Progress Indicator */}
        <div className={styles.progressBar}>
          <div className={`${styles.progressStep} ${currentStep === 'auth' || currentStep === 'class-selection' || currentStep === 'payment' || currentStep === 'success' ? styles.active : ''}`}>
            <div className={styles.stepNumber}>1</div>
            <div className={styles.stepLabel}>Sign In</div>
          </div>
          <div className={styles.progressLine} />
          <div className={`${styles.progressStep} ${currentStep === 'class-selection' || currentStep === 'payment' || currentStep === 'success' ? styles.active : ''}`}>
            <div className={styles.stepNumber}>2</div>
            <div className={styles.stepLabel}>Select Class</div>
          </div>
          <div className={styles.progressLine} />
          <div className={`${styles.progressStep} ${currentStep === 'payment' || currentStep === 'success' ? styles.active : ''}`}>
            <div className={styles.stepNumber}>3</div>
            <div className={styles.stepLabel}>Payment</div>
          </div>
        </div>

        {/* Step: Authentication */}
        {currentStep === 'auth' && (
          <div className={styles.dayPassStepBody}>
            <h2 className={styles.dayPassTitle}>Sign In to Book Day Pass</h2>
            <p className={styles.dayPassSubtitle}>Create an account or sign in to continue</p>

            <div className={styles.authToggle}>
              <button
                className={`${styles.toggleBtn} ${authMode === 'login' ? styles.active : ''}`}
                onClick={() => setAuthMode('login')}
                type="button"
              >
                Sign In
              </button>
              <button
                className={`${styles.toggleBtn} ${authMode === 'signup' ? styles.active : ''}`}
                onClick={() => setAuthMode('signup')}
                type="button"
              >
                Create Account
              </button>
            </div>

            <form onSubmit={handleAuth} className={styles.authForm}>
              {authNotice && <p role="status" className={styles.dayPassSubtitle}>{authNotice}</p>}

              {authMode === 'signup' && (
                <div className={styles.dayPassFieldGroup}>
                  <label htmlFor="day-pass-name">Full Name</label>
                  <input
                    type="text"
                    id="day-pass-name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    required
                    autoComplete="name"
                  />
                </div>
              )}

              <div className={styles.dayPassFieldGroup}>
                <label htmlFor="email">Email</label>
                <input
                  type="email"
                  id="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  placeholder="your@email.com"
                />
              </div>
              <div className={styles.dayPassFieldGroup}>
                <label htmlFor="password">Password</label>
                <input
                  type="password"
                  id="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  placeholder="••••••••"
                  minLength={8}
                />
              </div>

              {authError && (
                <div className={styles.dayPassError}>
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <circle cx="12" cy="12" r="10"></circle>
                    <line x1="12" y1="8" x2="12" y2="12"></line>
                    <line x1="12" y1="16" x2="12.01" y2="16"></line>
                  </svg>
                  <p>{authError}</p>
                </div>
              )}

              <Button
                type="submit"
                variant="primary"
                size="prominent"
                fullWidth
                disabled={isLoading}
              >
                {isLoading ? 'Please wait...' : authMode === 'login' ? 'Sign In' : 'Create Account'}
              </Button>
            </form>
          </div>
        )}

        {/* Step: Class Selection */}
        {currentStep === 'class-selection' && (
          <div className={styles.dayPassStepBody}>
            <h2 className={styles.dayPassTitle}>Select Your Class</h2>
            <p className={styles.dayPassSubtitle}>Choose from the next 7 days ({dayPassLabel} per class)</p>

            {/* Class Type Toggle */}
            <div className={styles.classTypeToggle}>
              <button
                type="button"
                className={`${styles.toggleButton} ${selectedClassType === 'crossfit' ? styles.active : ''}`}
                onClick={() => setSelectedClassType('crossfit')}
              >
                {primaryClassLabel}
              </button>
              <button
                type="button"
                className={`${styles.toggleButton} ${selectedClassType === 'opengym' ? styles.active : ''}`}
                onClick={() => setSelectedClassType('opengym')}
              >
                Open Gym
              </button>
            </div>

            {selectedClassType === 'crossfit' && (
              <div className={styles.disclaimer}>
                <label className={styles.disclaimerLabel}>
                  <input
                    type="checkbox"
                    checked={hasAgreedToDisclaimer}
                    onChange={(e) => setHasAgreedToDisclaimer(e.target.checked)}
                    className={styles.disclaimerCheckbox}
                  />
                  <span className={styles.disclaimerText}>
                    I confirm that I am competent in high-level {primaryClassLabel} movements and understand the risks involved in participating in {primaryClassLabel} classes.
                  </span>
                </label>
              </div>
            )}

            <div className={styles.classSchedule}>
              {next7Days.map(({ dayName, date, dateObj }) => {
                const classes = getClassesByDay(dayName, dateObj);
                if (classes.length === 0) return null;

                const dayLabel = dayName.charAt(0).toUpperCase() + dayName.slice(1);

                return (
                  <div key={dayName + date} className={styles.daySection}>
                    <h3 className={styles.dayHeader}>
                      {dayLabel} - {date}
                    </h3>
                    <div className={styles.classList}>
                      {classes.map(classInfo => {
                        const classTypes = getClassTypes(classInfo.className);
                        const hasBothTypes = classTypes.length > 1;

                        if (hasBothTypes) {
                          // Filter based on selected type
                          const matchingType = classTypes.find(type => {
                            if (selectedClassType === 'crossfit') {
                              return isPrimaryClass(type);
                            } else {
                              return !isPrimaryClass(type);
                            }
                          });

                          if (!matchingType) return null;

                          const isCrossFit = isPrimaryClass(matchingType);
                          const isDisabled = isCrossFit && !hasAgreedToDisclaimer;

                          return (
                            <button
                              key={classInfo.id}
                              className={`${styles.classCard} ${getClassTypeStyle(matchingType)}`}
                              onClick={() => handleClassSelection(classInfo, date, matchingType)}
                              type="button"
                              disabled={isDisabled}
                            >
                              <div className={styles.classTime}>{classInfo.time}</div>
                              <div className={styles.className}>{matchingType}</div>
                              {classInfo.coach && (
                                <div className={styles.classCoach}>Coach: {classInfo.coach}</div>
                              )}
                              {isCrossFit && !hasAgreedToDisclaimer && (
                                <div className={styles.requiresDisclaimer}>
                                  ⚠️ Requires disclaimer
                                </div>
                              )}
                            </button>
                          );
                        } else {
                          // Single class type - check if it matches filter
                          const isCrossFit = isPrimaryClass(classInfo.className);
                          const matchesFilter = selectedClassType === 'crossfit' ? isCrossFit : !isCrossFit;

                          if (!matchesFilter) return null;

                          const isDisabled = isCrossFit && !hasAgreedToDisclaimer;

                          return (
                            <button
                              key={classInfo.id}
                              className={`${styles.classCard} ${getClassTypeStyle(classInfo.className)}`}
                              onClick={() => handleClassSelection(classInfo, date, classInfo.className)}
                              type="button"
                              disabled={isDisabled}
                            >
                              <div className={styles.classTime}>{classInfo.time}</div>
                              <div className={styles.className}>{classInfo.className}</div>
                              {classInfo.coach && (
                                <div className={styles.classCoach}>Coach: {classInfo.coach}</div>
                              )}
                              {isCrossFit && !hasAgreedToDisclaimer && (
                                <div className={styles.requiresDisclaimer}>
                                  ⚠️ Requires disclaimer
                                </div>
                              )}
                            </button>
                          );
                        }
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Step: Payment */}
        {currentStep === 'payment' && selectedClass && (
          <div className={styles.dayPassStepBody}>
            <h2 className={styles.dayPassTitle}>Complete Payment</h2>

            <div className={styles.classDetails}>
              <h3>Class Details</h3>
              {(selectedClass as { selectedDate?: string }).selectedDate && (
                <div className={styles.detailRow}>
                  <span className={styles.dayPassDetailLabel}>Date:</span>
                  <span className={styles.dayPassDetailValue}>{(selectedClass as { selectedDate?: string }).selectedDate}</span>
                </div>
              )}
              <div className={styles.detailRow}>
                <span className={styles.dayPassDetailLabel}>Time:</span>
                <span className={styles.dayPassDetailValue}>{selectedClass.time}</span>
              </div>
              <div className={styles.detailRow}>
                <span className={styles.dayPassDetailLabel}>Class Type:</span>
                <span className={styles.dayPassDetailValue}>
                  {(selectedClass as { selectedType?: string }).selectedType || selectedClass.className}
                </span>
              </div>
              {selectedClass.coach && (
                <div className={styles.detailRow}>
                  <span className={styles.dayPassDetailLabel}>Coach:</span>
                  <span className={styles.dayPassDetailValue}>{selectedClass.coach}</span>
                </div>
              )}
              <div className={styles.detailRow}>
                <span className={styles.dayPassDetailLabel}>Price:</span>
                <span className={styles.priceValue}>{formatCurrency(dayPassPence, 'gbp')}</span>
              </div>
            </div>

            {isLoading && (
              <div className={styles.dayPassLoading}>
                <div className={styles.dayPassSpinner}></div>
                <p>Preparing secure payment...</p>
              </div>
            )}

            {error && (
              <div className={styles.dayPassError}>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <circle cx="12" cy="12" r="10"></circle>
                  <line x1="12" y1="8" x2="12" y2="12"></line>
                  <line x1="12" y1="16" x2="12.01" y2="16"></line>
                </svg>
                <p>{error}</p>
                <Button variant="secondary" size="default" onClick={() => createPaymentIntent(selectedClass)}>
                  Try Again
                </Button>
              </div>
            )}

            {!isLoading && !error && clientSecret && user && (
              <Elements stripe={stripePromise}>
                <PaymentForm
                  userId={user.id}
                  clientSecret={clientSecret}
                  onSuccess={handleSuccess}
                  onError={handleError}
                />
              </Elements>
            )}

            <Button
              variant="outline"
              size="default"
              onClick={handleBack}
              disabled={isLoading}
            >
              Back to Class Selection
            </Button>
          </div>
        )}

        {/* Step: Success */}
        {currentStep === 'success' && (
          <div className={styles.dayPassStepBody}>
            <div className={styles.dayPassConfirmation}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"></path>
                <polyline points="22 4 12 14.01 9 11.01"></polyline>
              </svg>
              <h3>Payment Successful!</h3>
              <p>Your day pass has been booked. Redirecting to confirmation...</p>
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
};

export default DayPassModal;
