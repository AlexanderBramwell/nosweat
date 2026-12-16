import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Modal, Button } from '../common';
import { AuthModal } from '../AuthModal';
import { StripeCardSetupForm } from '../StripeCardSetupForm';
import { useAuth } from '../../contexts/AuthContext';
import { useRegistrationIntent } from '../../contexts/RegistrationContext';
import { useTenant, useGymPath } from '../../contexts/TenantContext';
import { nextTrialStep } from './trialStep';
import styles from './TrialModal.module.scss';

interface TrialModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const TrialModal: React.FC<TrialModalProps> = ({ isOpen, onClose }) => {
  const navigate = useNavigate();
  const gymPath = useGymPath();
  const { user, isAuthenticated } = useAuth();
  const { updateStep, clearIntent } = useRegistrationIntent();
  const { gym } = useTenant();
  const [step, setStep] = useState<1 | 2 | 3>(1);
  // Removed unused: authMode
  const [setupError, setSetupError] = useState<string | null>(null);

  const handleContinue = () => {
    const signedIn = isAuthenticated && !!user;
    if (signedIn) {
      updateStep('payment');
    }
    setStep(nextTrialStep(signedIn));
  };

  // Removed unused: handleSignIn

  const handleBack = () => {
    setStep(1);
  };

  const resetModal = () => {
    setStep(1);
    setSetupError(null);
  };

  const handleClose = () => {
    if (step !== 3) {
      resetModal();
      onClose();
    }
  };

  const handleAuthSuccess = () => {
    if (isAuthenticated && user) {
      updateStep('payment');
      setStep(3);
    }
  };

  const handleSetupSuccess = () => {
    clearIntent();
    navigate(gymPath('/schedule'));
    setTimeout(() => {
      resetModal();
      onClose();
    }, 100);
  };

  const handleSetupError = (error: string) => {
    setSetupError(error);
  };

  return (
    <Modal isOpen={isOpen} onClose={handleClose}>
      {step === 1 ? (
        <div className={styles.trialBody}>
          <div className={styles.stepIndicator}>
            <div className={`${styles.step} ${styles.active}`}>
              <span className={styles.stepNumber}>1</span>
              <span className={styles.stepLabel}>What's Included</span>
            </div>
            <div className={styles.stepDivider} />
            <div className={styles.step}>
              <span className={styles.stepNumber}>2</span>
              <span className={styles.stepLabel}>Create Account</span>
            </div>
            <div className={styles.stepDivider} />
            <div className={styles.step}>
              <span className={styles.stepNumber}>3</span>
              <span className={styles.stepLabel}>Card Setup</span>
            </div>
          </div>

          <h2 className={styles.trialTitle}>Start Your Free Trial</h2>
          <p className={styles.trialSubtitle}>
            Experience the {gym?.name} difference with no commitment
          </p>

          <div className={styles.benefits}>
            <div className={styles.benefit}>
              <div className={styles.benefitContent}>
                <h3 className={styles.benefitTitle}>
                  <span className={styles.trialBenefitIcon}>✓</span>
                  Personal Consultation
                </h3>
                <p className={styles.benefitText}>
                  Meet with a coach to discuss your fitness goals and experience level
                </p>
              </div>
            </div>

            <div className={styles.benefit}>
              <div className={styles.benefitContent}>
                <h3 className={styles.benefitTitle}>
                  <span className={styles.trialBenefitIcon}>✓</span>
                  Facility Tour
                </h3>
                <p className={styles.benefitText}>
                  Explore our gym and learn about our equipment and amenities
                </p>
              </div>
            </div>

            <div className={styles.benefit}>
              <div className={styles.benefitContent}>
                <h3 className={styles.benefitTitle}>
                  <span className={styles.trialBenefitIcon}>✓</span>
                  No Obligations
                </h3>
                <p className={styles.benefitText}>
                  Try us out with absolutely no pressure to join or commitment required
                </p>
              </div>
            </div>
          </div>

          <div className={styles.trialActions}>
            <Button
              variant="primary"
              size="prominent"
              fullWidth
              onClick={handleContinue}
            >
              {isAuthenticated ? 'Continue to Card Setup' : 'Continue to Create Account'}
            </Button>
          </div>
        </div>
      ) : step === 2 ? (
        <div className={styles.trialBody}>
          <div className={styles.stepIndicator}>
            <button className={`${styles.step} ${styles.clickable}`} onClick={handleBack}>
              <span className={styles.stepNumber}>1</span>
              <span className={styles.stepLabel}>What's Included</span>
            </button>
            <div className={styles.stepDivider} />
            <div className={`${styles.step} ${styles.active}`}>
              <span className={styles.stepNumber}>2</span>
              <span className={styles.stepLabel}>Create Account</span>
            </div>
            <div className={styles.stepDivider} />
            <div className={styles.step}>
              <span className={styles.stepNumber}>3</span>
              <span className={styles.stepLabel}>Card Setup</span>
            </div>
          </div>

          <div className={styles.authContainer}>
            <AuthModal
              isOpen={true}
              onClose={handleAuthSuccess}
              initialMode="signup"
              embedded={true}
            />
          </div>
        </div>
      ) : (
        <div className={styles.trialBody}>
          <div className={styles.stepIndicator}>
            <div className={`${styles.step} ${styles.completed}`}>
              <span className={styles.stepNumber}>1</span>
              <span className={styles.stepLabel}>What's Included</span>
            </div>
            <div className={styles.stepDivider} />
            <div className={`${styles.step} ${styles.completed}`}>
              <span className={styles.stepNumber}>2</span>
              <span className={styles.stepLabel}>Account Created</span>
            </div>
            <div className={styles.stepDivider} />
            <div className={`${styles.step} ${styles.active}`}>
              <span className={styles.stepNumber}>3</span>
              <span className={styles.stepLabel}>Card Setup</span>
            </div>
          </div>

          <h2 className={styles.trialTitle}>Verify Your Payment Method</h2>
          <p className={styles.trialSubtitle}>
            Complete your trial setup by adding a payment method. You won't be charged during your trial period.
          </p>

          {setupError && (
            <div className={styles.errorBanner}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <circle cx="12" cy="12" r="10"></circle>
                <line x1="12" y1="8" x2="12" y2="12"></line>
                <line x1="12" y1="16" x2="12.01" y2="16"></line>
              </svg>
              <p>{setupError}</p>
            </div>
          )}

          <div className={styles.setupFormContainer}>
            {user && (
              <StripeCardSetupForm
                userId={user.id}
                gymId={gym?.id}
                onSuccess={handleSetupSuccess}
                onError={handleSetupError}
              />
            )}
          </div>
        </div>
      )}
    </Modal>
  );
};

export default TrialModal;
