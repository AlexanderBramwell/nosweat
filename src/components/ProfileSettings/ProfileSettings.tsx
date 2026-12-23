import React, { useState } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { useTenant } from '../../contexts/TenantContext';
import { authFetch, getAccessToken } from '../../lib/auth';
import { Button, Modal } from '../common';
import { checkPasswordCompromised, validatePassword, calculatePasswordStrength } from '../../utils/security';
import styles from './ProfileSettings.module.scss';

const ProfileSettings: React.FC = () => {
  const { user, updateProfile, changePassword, logout } = useAuth();
  const { memberships, gym } = useTenant();
  const [name, setName] = useState(user?.name || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [emergencyContact, setEmergencyContact] = useState(user?.emergencyContact || '');
  const [emergencyPhone, setEmergencyPhone] = useState(user?.emergencyPhone || '');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  // Password change state
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [isPasswordLoading, setIsPasswordLoading] = useState(false);
  const [passwordError, setPasswordError] = useState('');
  const [passwordSuccess, setPasswordSuccess] = useState('');
  const [isCheckingPassword, setIsCheckingPassword] = useState(false);
  const [passwordCompromised, setPasswordCompromised] = useState<{ compromised: boolean; count?: number } | null>(null);
  const [isExporting, setIsExporting] = useState(false);
  const [exportError, setExportError] = useState('');
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deleteConfirmText, setDeleteConfirmText] = useState('');
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');
  const ownsGym = Boolean(user && gym && user.id === gym.owner_id);
  const isDeleteConfirmed = deleteConfirmText.toLowerCase() === 'delete';

  const passwordRequirements = validatePassword(newPassword);
  const passwordStrength = newPassword ? calculatePasswordStrength(newPassword) : null;
  const isPasswordValid = newPassword
    ? Object.values(passwordRequirements).every(Boolean)
    : false;

  // Check password against Have I Been Pwned database
  React.useEffect(() => {
    if (newPassword && isPasswordValid) {
      const timer = setTimeout(async () => {
        setIsCheckingPassword(true);
        const result = await checkPasswordCompromised(newPassword);
        setPasswordCompromised(result);
        setIsCheckingPassword(false);
      }, 500);

      return () => clearTimeout(timer);
    } else {
      setPasswordCompromised(null);
    }
  }, [newPassword, isPasswordValid]);

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordError('');
    setPasswordSuccess('');

    if (!newPassword || !confirmPassword) {
      setPasswordError('Please fill in all password fields');
      return;
    }

    if (!isPasswordValid) {
      setPasswordError('Password does not meet security requirements');
      return;
    }

    if (newPassword !== confirmPassword) {
      setPasswordError('Passwords do not match');
      return;
    }

    if (passwordCompromised?.compromised) {
      setPasswordError(
        `This password has been found in ${passwordCompromised.count?.toLocaleString()} data breaches. Please choose a different password.`
      );
      return;
    }

    setIsPasswordLoading(true);

    try {
      await changePassword(newPassword);
      setPasswordSuccess('Password changed successfully!');
      setNewPassword('');
      setConfirmPassword('');
      setTimeout(() => setPasswordSuccess(''), 3000);
    } catch (err) {
      setPasswordError(err instanceof Error ? err.message : 'Failed to change password');
    } finally {
      setIsPasswordLoading(false);
    }
  };

  const handleDownloadData = async () => {
    setExportError('');
    setIsExporting(true);
    try {
      const token = await getAccessToken();
      const response = await fetch('/api/members/export-data', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!response.ok) {
        const body = await response.json().catch(() => ({}));
        throw new Error(typeof body.error === 'string' ? body.error : 'Failed to download your data');
      }
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = 'my-data.json';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    } catch (downloadError) {
      setExportError(downloadError instanceof Error ? downloadError.message : 'Failed to download your data');
    } finally {
      setIsExporting(false);
    }
  };

  const handleDeleteAccount = async () => {
    setDeleteError('');
    setIsDeleting(true);
    try {
      await authFetch('/api/members/delete-account', {});
      await logout();
      window.location.href = gym ? `/gym/${gym.slug}` : '/';
    } catch (deleteAccountError) {
      setDeleteError(deleteAccountError instanceof Error ? deleteAccountError.message : 'Failed to delete account');
      setIsDeleting(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    setIsLoading(true);

    try {
      if (!name) {
        throw new Error('Name is required');
      }

      await updateProfile({
        name,
        phone: phone || undefined,
        emergencyContact: emergencyContact || undefined,
        emergencyPhone: emergencyPhone || undefined,
      });

      setSuccess('Profile updated successfully!');
      setTimeout(() => setSuccess(''), 3000);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update profile');
    } finally {
      setIsLoading(false);
    }
  };

  const getMembershipTypeName = (type: string) => {
    if (!type) return 'No membership yet';
    const membership = memberships.find(m => m.slug === type);
    if (membership) return membership.display_name;
    return type.replace(/-/g, ' ').replace(/\b\w/g, l => l.toUpperCase());
  };

  if (!user) {
    return null;
  }

  return (
    <div className={styles.profileSettingsPage}>
      <div className={styles.profileSettingsHeader}>
        <h2 className={styles.profileSettingsTitle}>Profile Settings</h2>
        <p className={styles.profileSettingsSubtitle}>Manage your membership, personal information and security</p>
      </div>

      <form onSubmit={handleSubmit} className={styles.profileForm}>
        <div className={styles.profileSection}>
          <h3 className={styles.profileSectionTitle}>Personal Information</h3>

          <div className={styles.profileFieldGroup}>
            <label htmlFor="email" className={styles.profileFieldLabel}>Email</label>
            <input
              id="email"
              type="email"
              value={user.email}
              className={styles.profileInput}
              disabled
            />
            <p className={styles.helpText}>Email cannot be changed</p>
          </div>

          <div className={styles.profileFieldGroup}>
            <label htmlFor="name" className={styles.profileFieldLabel}>Full Name *</label>
            <input
              id="name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className={styles.profileInput}
              placeholder="Enter your full name"
              disabled={isLoading}
              required
            />
          </div>

          <div className={styles.profileFieldGroup}>
            <label htmlFor="phone" className={styles.profileFieldLabel}>Phone Number</label>
            <input
              id="phone"
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className={styles.profileInput}
              placeholder="07700 900123"
              disabled={isLoading}
            />
          </div>

          <div className={styles.profileFieldGroup}>
            <label className={styles.profileFieldLabel}>Membership Type</label>
            <div className={styles.badge}>
              {getMembershipTypeName(user.membershipType)}
            </div>
            <p className={styles.helpText}>Contact us to change your membership</p>
          </div>
        </div>

        <div className={styles.profileSection}>
          <h3 className={styles.profileSectionTitle}>Emergency Contact</h3>

          <div className={styles.profileFieldGroup}>
            <label htmlFor="emergencyContact" className={styles.profileFieldLabel}>Emergency Contact Name</label>
            <input
              id="emergencyContact"
              type="text"
              value={emergencyContact}
              onChange={(e) => setEmergencyContact(e.target.value)}
              className={styles.profileInput}
              placeholder="Contact name"
              disabled={isLoading}
            />
          </div>

          <div className={styles.profileFieldGroup}>
            <label htmlFor="emergencyPhone" className={styles.profileFieldLabel}>Emergency Contact Phone</label>
            <input
              id="emergencyPhone"
              type="tel"
              value={emergencyPhone}
              onChange={(e) => setEmergencyPhone(e.target.value)}
              className={styles.profileInput}
              placeholder="07700 900123"
              disabled={isLoading}
            />
          </div>
        </div>

        {error && <div className={styles.profileError}>{error}</div>}
        {success && <div className={styles.profileSuccess}>{success}</div>}

        <div className={styles.profileFormActions}>
          <Button
            type="submit"
            variant="primary"
            disabled={isLoading}
          >
            {isLoading ? 'Saving...' : 'Save Changes'}
          </Button>
        </div>
      </form>

      <div className={styles.profileSectionDivider} />

      <form onSubmit={handlePasswordChange} className={styles.profileForm}>
        <div className={styles.profileSection}>
          <h3 className={styles.profileSectionTitle}>Change Password</h3>
          <p className={styles.profileSettingsSubtitle}>Update your account password</p>

          <div className={styles.profileFieldGroup}>
            <label htmlFor="newPassword" className={styles.profileFieldLabel}>New Password *</label>
            <div className={styles.passwordInputWrapper}>
              <input
                id="newPassword"
                type={showPassword ? 'text' : 'password'}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className={styles.profileInput}
                placeholder="Enter your new password"
                disabled={isPasswordLoading}
                autoComplete="new-password"
              />
              <button
                type="button"
                className={styles.passwordToggle}
                onClick={() => setShowPassword(!showPassword)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? (
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24" />
                    <line x1="1" y1="1" x2="23" y2="23" />
                  </svg>
                ) : (
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                    <circle cx="12" cy="12" r="3" />
                  </svg>
                )}
              </button>
            </div>

            {showPassword && (
              <div className={styles.securityWarning}>
                <svg className={styles.warningIcon} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
                  <line x1="12" y1="9" x2="12" y2="13" />
                  <line x1="12" y1="17" x2="12.01" y2="17" />
                </svg>
                <span>Password is visible</span>
              </div>
            )}

            {passwordStrength && (
              <div className={styles.passwordStrength}>
                <div className={styles.strengthBar}>
                  <div
                    className={styles.strengthFill}
                    style={{
                      width: `${passwordStrength.strength}%`,
                      backgroundColor: passwordStrength.color,
                    }}
                  />
                </div>
                <span className={styles.strengthLabel} style={{ color: passwordStrength.color }}>
                  {passwordStrength.label}
                </span>
              </div>
            )}

            {newPassword && (
              <div className={styles.passwordRequirementsBox}>
                <div className={styles.requirementsList}>
                  <div className={`${styles.requirement} ${passwordRequirements.minLength ? styles.met : ''}`}>
                    <span className={styles.checkmark}>{passwordRequirements.minLength ? '✓' : '✗'}</span>
                    <span>At least 12 characters</span>
                  </div>
                  <div className={`${styles.requirement} ${passwordRequirements.hasUppercase ? styles.met : ''}`}>
                    <span className={styles.checkmark}>{passwordRequirements.hasUppercase ? '✓' : '✗'}</span>
                    <span>One uppercase letter</span>
                  </div>
                  <div className={`${styles.requirement} ${passwordRequirements.hasLowercase ? styles.met : ''}`}>
                    <span className={styles.checkmark}>{passwordRequirements.hasLowercase ? '✓' : '✗'}</span>
                    <span>One lowercase letter</span>
                  </div>
                  <div className={`${styles.requirement} ${passwordRequirements.hasNumber ? styles.met : ''}`}>
                    <span className={styles.checkmark}>{passwordRequirements.hasNumber ? '✓' : '✗'}</span>
                    <span>One number</span>
                  </div>
                  <div className={`${styles.requirement} ${passwordRequirements.hasSpecial ? styles.met : ''}`}>
                    <span className={styles.checkmark}>{passwordRequirements.hasSpecial ? '✓' : '✗'}</span>
                    <span>One special character</span>
                  </div>
                </div>
                <div className={styles.passwordTip}>
                  <svg className={styles.tipIcon} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M9 18h6" />
                    <path d="M10 22h4" />
                    <path d="M12 2a7 7 0 0 1 7 7c0 2.38-1.19 4.47-3 5.74V17a1 1 0 0 1-1 1H9a1 1 0 0 1-1-1v-2.26C6.19 13.47 5 11.38 5 9a7 7 0 0 1 7-7z" />
                  </svg>
                  <span>Tip: Use your browser's password manager to generate a strong password for easier sign in</span>
                </div>
              </div>
            )}

            {isCheckingPassword && (
              <div className={styles.checkingPassword}>Checking password security...</div>
            )}

            {passwordCompromised && passwordCompromised.compromised && (
              <div className={styles.compromisedWarning}>
                <svg className={styles.warningIcon} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
                  <line x1="12" y1="9" x2="12" y2="13" />
                  <line x1="12" y1="17" x2="12.01" y2="17" />
                </svg>
                <div>
                  <div className={styles.compromisedTitle}>Password Found in Data Breach</div>
                  <div className={styles.compromisedText}>
                    This password has been found in {passwordCompromised.count?.toLocaleString()} data breaches.
                    Please choose a different password.
                  </div>
                </div>
              </div>
            )}
          </div>

          <div className={styles.profileFieldGroup}>
            <label htmlFor="confirmPassword" className={styles.profileFieldLabel}>Confirm New Password *</label>
            <div className={styles.passwordInputWrapper}>
              <input
                id="confirmPassword"
                type={showConfirmPassword ? 'text' : 'password'}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className={styles.profileInput}
                placeholder="Confirm your new password"
                disabled={isPasswordLoading}
                autoComplete="new-password"
              />
              <button
                type="button"
                className={styles.passwordToggle}
                onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                aria-label={showConfirmPassword ? 'Hide password' : 'Show password'}
              >
                {showConfirmPassword ? (
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24" />
                    <line x1="1" y1="1" x2="23" y2="23" />
                  </svg>
                ) : (
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                    <circle cx="12" cy="12" r="3" />
                  </svg>
                )}
              </button>
            </div>
            {confirmPassword && newPassword !== confirmPassword && (
              <div className={styles.mismatchWarning}>Passwords do not match</div>
            )}
            {confirmPassword && newPassword === confirmPassword && newPassword && (
              <div className={styles.matchSuccess}>Passwords match</div>
            )}
          </div>
        </div>

        {passwordError && <div className={styles.profileError}>{passwordError}</div>}
        {passwordSuccess && <div className={styles.profileSuccess}>{passwordSuccess}</div>}

        <div className={styles.profileFormActions}>
          <Button
            type="submit"
            variant="primary"
            disabled={isPasswordLoading || !isPasswordValid || (passwordCompromised?.compromised ?? false)}
          >
            {isPasswordLoading ? 'Changing Password...' : 'Change Password'}
          </Button>
        </div>
      </form>

      <div className={styles.profileSectionDivider} />

      <div className={styles.profileSection}>
        <h3 className={styles.profileSectionTitle}>Your data</h3>
        <p className={styles.helpText}>
          Download a copy of your profile, bookings, memberships and payments.
          The file includes only your own data.
        </p>
        {exportError && <div className={styles.profileError}>{exportError}</div>}
        <div className={styles.profileFormActions}>
          <Button
            type="button"
            variant="outline"
            disabled={isExporting}
            onClick={handleDownloadData}
          >
            {isExporting ? 'Preparing download...' : 'Download my data'}
          </Button>
        </div>
      </div>

      <div className={styles.profileSectionDivider} />

      <div className={styles.profileSection}>
        <h3 className={styles.profileSectionTitle}>Delete my account</h3>
        {ownsGym ? (
          <p className={styles.helpText}>
            You still own this gym. Delete the gym from the Data tab before deleting this account.
          </p>
        ) : (
          <>
            <p className={styles.helpText}>
              This removes your profile, bookings and memberships. Anonymised payment records are kept for tax.
            </p>
            {deleteError && <div className={styles.profileError}>{deleteError}</div>}
            <div className={styles.profileFormActions}>
              <Button
                type="button"
                variant="outline"
                onClick={() => setShowDeleteModal(true)}
              >
                Delete my account
              </Button>
            </div>
          </>
        )}
      </div>

      <Modal isOpen={showDeleteModal} onClose={() => !isDeleting && setShowDeleteModal(false)} size="compact">
        <div className={styles.profileSection}>
          <h3 className={styles.profileSectionTitle}>Delete my account</h3>
          <p className={styles.helpText}>
            This permanently deletes your account. Type delete to confirm.
          </p>
          <div className={styles.profileFieldGroup}>
            <label htmlFor="delete-account-confirm" className={styles.profileFieldLabel}>
              Type delete to confirm
            </label>
            <input
              id="delete-account-confirm"
              type="text"
              className={styles.profileInput}
              value={deleteConfirmText}
              onChange={(e) => setDeleteConfirmText(e.target.value)}
              autoComplete="off"
              disabled={isDeleting}
            />
          </div>
          {deleteError && <div className={styles.profileError}>{deleteError}</div>}
          <div className={styles.profileFormActions}>
            <Button
              type="button"
              variant="outline"
              disabled={isDeleting}
              onClick={() => setShowDeleteModal(false)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="primary"
              disabled={!isDeleteConfirmed || isDeleting}
              onClick={handleDeleteAccount}
            >
              {isDeleting ? 'Deleting...' : 'Delete my account'}
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
};

export default ProfileSettings;
