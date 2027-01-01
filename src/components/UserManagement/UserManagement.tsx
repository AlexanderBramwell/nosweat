import { useState, useEffect } from 'react';
import { Card, Button, Select } from '../common';
import { DeleteIcon } from '../common/Icons';
import Modal from '../common/Modal/Modal';
import { useTenant } from '../../contexts/TenantContext';
import { usePermissions } from '../../hooks/usePermissions';
import { useMessage } from '../../hooks/useMessage';
import { userManagementService, isAssignableRole, roleChangeErrorMessage, ASSIGNABLE_ROLE_OPTIONS, type UserProfile, type InviteUserData, type AssignableRole } from '../../services/userManagementService';
import { coachServicesService, type ServiceType, type CoachService, SERVICE_LABELS } from '../../services/coachServicesService';
import { authFetch } from '../../lib/auth';
import styles from './UserManagement.module.scss';

interface UserManagementProps {
  /** Fixed role filter - when set, only shows users of this role. Use array for multiple roles. */
  fixedRoleFilter?: 'member' | 'staff' | 'coach' | 'admin' | ('member' | 'staff' | 'coach' | 'admin')[];
  /** Custom title for the header */
  title?: string;
  /** Hide the invite user button */
  hideInvite?: boolean;
  /** Open the invite form as soon as this list is shown */
  openInvite?: boolean;
}

export const UserManagement: React.FC<UserManagementProps> = ({
  fixedRoleFilter,
  title = 'User Management',
  hideInvite = false,
  openInvite = false,
}) => {
  const { gym } = useTenant();
  const permissions = usePermissions();
  const { message, showError } = useMessage();
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [filteredUsers, setFilteredUsers] = useState<UserProfile[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showInviteForm, setShowInviteForm] = useState(openInvite && !hideInvite);
  const [roleFilter, setRoleFilter] = useState<'all' | 'member' | 'staff' | 'coach' | 'admin'>(
    Array.isArray(fixedRoleFilter) ? 'all' : (fixedRoleFilter || 'all')
  );
  const [searchQuery, setSearchQuery] = useState('');

  // Invite form state
  const [inviteData, setInviteData] = useState<InviteUserData>({
    email: '',
    name: '',
    role: 'coach',
    coachId: '',
    sendEmail: true,
  });
  const [inviteLoading, setInviteLoading] = useState(false);
  const [inviteError, setInviteError] = useState<string | null>(null);
  const [inviteSuccess, setInviteSuccess] = useState(false);
  const [inviteEmailSent, setInviteEmailSent] = useState(false);

  // Delete confirmation modal state
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [userToDelete, setUserToDelete] = useState<{ id: string; name: string } | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);

  // Coach services state
  const [coachServices, setCoachServices] = useState<Record<string, CoachService[]>>({});
  const [servicesModalCoach, setServicesModalCoach] = useState<UserProfile | null>(null);
  const [servicesLoading, setServicesLoading] = useState<Record<string, boolean>>({});
  const [gymSplitPercent, setGymSplitPercent] = useState('0');
  const [savingSplit, setSavingSplit] = useState(false);

  useEffect(() => {
    // Only admins can see this gym's people
    if (permissions.canManageUsers) {
      loadUsers();
    } else {
      setIsLoading(false);
    }
  }, [permissions.canManageUsers, gym?.id]);

  useEffect(() => {
    filterUsers();
  }, [users, roleFilter, searchQuery, fixedRoleFilter]);

  useEffect(() => {
    if (openInvite && !hideInvite) {
      setShowInviteForm(true);
      setInviteData((current) => ({ ...current, role: 'coach' }));
    }
  }, [openInvite, hideInvite]);

  const loadUsers = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const allUsers = await userManagementService.getAllUsers(gym?.id);
      setUsers(allUsers);

      // Load services for all coaches
      const providers = allUsers.filter(u => u.role === 'coach' || u.role === 'admin');
      for (const provider of providers) {
        loadCoachServices(provider.id);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load users');
    } finally {
      setIsLoading(false);
    }
  };

  const filterUsers = () => {
    let filtered = users;

    // Filter by fixedRoleFilter first (if set)
    if (fixedRoleFilter) {
      if (Array.isArray(fixedRoleFilter)) {
        // Filter by multiple roles
        filtered = filtered.filter(user => fixedRoleFilter.includes(user.role));
      } else {
        // Filter by single role
        filtered = filtered.filter(user => user.role === fixedRoleFilter);
      }
    } else if (roleFilter !== 'all') {
      // Only apply roleFilter dropdown if fixedRoleFilter is not set
      filtered = filtered.filter(user => user.role === roleFilter);
    }

    // Filter by search query
    if (searchQuery) {
      const query = searchQuery.toLowerCase();
      filtered = filtered.filter(
        user =>
          user.name.toLowerCase().includes(query) ||
          user.email.toLowerCase().includes(query) ||
          (user.coachId && user.coachId.toLowerCase().includes(query))
      );
    }

    setFilteredUsers(filtered);
  };

  const handleInviteUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setInviteLoading(true);
    setInviteError(null);
    setInviteSuccess(false);

    try {
      const result = await userManagementService.inviteUser({
        ...inviteData,
        gymId: gym?.id,
      });

      if (result.success) {
        setInviteSuccess(true);
        setInviteEmailSent(Boolean(result.emailSent));
        setInviteData({
          email: '',
          name: '',
          role: 'coach',
          coachId: '',
          sendEmail: true,
        });

        // Reload users list
        await loadUsers();

        // Close form after 2 seconds
        setTimeout(() => {
          setShowInviteForm(false);
          setInviteSuccess(false);
        }, 2000);
      } else {
        setInviteError(result.error || 'Failed to invite user');
      }
    } catch (err) {
      setInviteError(err instanceof Error ? err.message : 'Failed to invite user');
    } finally {
      setInviteLoading(false);
    }
  };

  const handleUpdateRole = async (userId: string, newRole: string, coachId?: string) => {
    if (!isAssignableRole(newRole)) {
      showError(roleChangeErrorMessage());
      return;
    }

    try {
      await userManagementService.updateUserRole({
        userId,
        role: newRole,
        coachId,
      });
      await loadUsers();
    } catch (err) {
      console.error('Failed to update user role:', err);
      showError(roleChangeErrorMessage());
    }
  };

  const openDeleteModal = (userId: string, userName: string) => {
    setUserToDelete({ id: userId, name: userName });
    setDeleteModalOpen(true);
  };

  const closeDeleteModal = () => {
    setDeleteModalOpen(false);
    setUserToDelete(null);
  };

  const confirmDeleteUser = async () => {
    if (!userToDelete) return;

    setDeleteLoading(true);
    try {
      await userManagementService.deleteUser(userToDelete.id, gym?.id);
      await loadUsers();
      closeDeleteModal();
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Failed to delete user');
    } finally {
      setDeleteLoading(false);
    }
  };

  // Load services for a coach when expanded
  const loadCoachServices = async (coachId: string) => {
    if (coachServices[coachId]) return; // Already loaded

    setServicesLoading(prev => ({ ...prev, [coachId]: true }));
    try {
      const services = await coachServicesService.getCoachServices(coachId);
      setCoachServices(prev => ({ ...prev, [coachId]: services }));
    } catch (err) {
      console.error('Failed to load coach services:', err);
    } finally {
      setServicesLoading(prev => ({ ...prev, [coachId]: false }));
    }
  };

  // Toggle a service for a coach
  const handleToggleService = async (coachId: string, serviceType: ServiceType, currentlyActive: boolean) => {
    try {
      await coachServicesService.toggleService(coachId, serviceType, !currentlyActive);
      // Refresh the services for this coach
      const services = await coachServicesService.getCoachServices(coachId);
      setCoachServices(prev => ({ ...prev, [coachId]: services }));
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Failed to toggle service');
    }
  };

  // Open services modal for a coach
  const openServicesModal = (coach: UserProfile) => {
    setServicesModalCoach(coach);
    loadCoachServices(coach.id);
    setGymSplitPercent('0');
    void authFetch<{ payouts: Array<{ coach_id: string; gym_split_percent: number | string }> }>(
      '/api/connect/provider-payout',
      { action: 'list' },
    ).then((data) => {
      const row = data.payouts.find((item) => item.coach_id === coach.id);
      setGymSplitPercent(row ? String(row.gym_split_percent) : '0');
    }).catch(() => {
      setGymSplitPercent('0');
    });
  };

  const saveGymSplit = async () => {
    if (!servicesModalCoach) return;
    setSavingSplit(true);
    try {
      await authFetch('/api/connect/provider-payout', {
        action: 'split',
        coachId: servicesModalCoach.id,
        gymSplitPercent: Number(gymSplitPercent),
      });
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Failed to save the gym split');
    } finally {
      setSavingSplit(false);
    }
  };

  // Close services modal
  const closeServicesModal = () => {
    setServicesModalCoach(null);
  };

  // Get active services for a coach
  const getActiveServices = (coachId: string): ServiceType[] => {
    const services = coachServices[coachId] || [];
    return services.filter(s => s.isActive).map(s => s.serviceType);
  };

  // Check if a service is active for a coach
  const isServiceActive = (coachId: string, serviceType: ServiceType): boolean => {
    const services = coachServices[coachId] || [];
    const service = services.find(s => s.serviceType === serviceType);
    return service?.isActive || false;
  };

  const ALL_SERVICE_TYPES: ServiceType[] = ['pt', 'specialty_class', 'sports_massage', 'nutrition', 'physio'];

  const canOfferServices = (role: string) => role === 'coach' || role === 'admin';

  const serviceFor = (coachId: string, serviceType: ServiceType): CoachService | undefined =>
    (coachServices[coachId] || []).find(service => service.serviceType === serviceType);

  const handleSaveServiceDetails = async (
    coachId: string,
    serviceType: ServiceType,
    hourlyRate: string,
    description: string,
    durationMinutes: string,
  ) => {
    const current = serviceFor(coachId, serviceType);
    if (!current) return;
    try {
      const rate = hourlyRate.trim() === '' ? null : Number(hourlyRate);
      if (rate !== null && (!Number.isFinite(rate) || rate < 0)) {
        throw new Error('Enter a valid hourly rate.');
      }
      if (rate !== null) await coachServicesService.updateServiceRate(current.id, rate);
      await coachServicesService.updateServiceDuration(current.id, Number(durationMinutes) || 60);
      await coachServicesService.updateServiceDescription(current.id, description);
      const services = await coachServicesService.getCoachServices(coachId);
      setCoachServices(prev => ({ ...prev, [coachId]: services }));
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Failed to save service details');
    }
  };

  // Only admins can access user management
  if (!permissions.canManageUsers) {
    return (
      <Card variant="raised">
        <p>You do not have permission to manage users.</p>
      </Card>
    );
  }

  const availableRoles = ASSIGNABLE_ROLE_OPTIONS;

  return (
    <div className={styles.userManagement}>
      {message && (
        <div className={styles.userMgmtError} role="alert">
          {message.text}
        </div>
      )}
      <div className={styles.userMgmtHeader}>
        <h2>{title}</h2>
        {!hideInvite && (
          <Button
            variant="primary"
            onClick={() => setShowInviteForm(!showInviteForm)}
          >
            {showInviteForm ? 'Cancel' : 'Invite User'}
          </Button>
        )}
      </div>

      {showInviteForm && !hideInvite && (
        <Card variant="raised" className={styles.inviteForm}>
          <h3>Invite New User</h3>
          <form onSubmit={handleInviteUser}>
            <div className={styles.userMgmtFieldGroup}>
              <label htmlFor="email">Email *</label>
              <input
                type="email"
                id="email"
                value={inviteData.email}
                onChange={(e) => setInviteData({ ...inviteData, email: e.target.value })}
                required
                placeholder="user@example.com"
              />
            </div>

            <div className={styles.userMgmtFieldGroup}>
              <label htmlFor="name">Name *</label>
              <input
                type="text"
                id="name"
                value={inviteData.name}
                onChange={(e) => setInviteData({ ...inviteData, name: e.target.value })}
                required
                placeholder="John Doe"
              />
            </div>

            <div className={styles.userMgmtFieldGroup}>
              <label htmlFor="role">Role *</label>
              <select
                id="role"
                value={inviteData.role}
                onChange={(e) => setInviteData({ ...inviteData, role: e.target.value as AssignableRole })}
                required
              >
                {availableRoles.map(role => (
                  <option key={role.value} value={role.value}>{role.label}</option>
                ))}
              </select>
            </div>

            {inviteData.role === 'coach' && (
              <div className={styles.userMgmtFieldGroup}>
                <label htmlFor="coachId">Coach ID</label>
                <input
                  type="text"
                  id="coachId"
                  value={inviteData.coachId}
                  onChange={(e) => setInviteData({ ...inviteData, coachId: e.target.value })}
                  placeholder="e.g., dan, lizzie, lewis"
                />
                <small>Used for linking to coach profiles on the website</small>
              </div>
            )}

            <div className={styles.userMgmtFieldGroup}>
              <label className={styles.checkboxRow}>
                <div className={styles.checkboxWrapper}>
                  <input
                    type="checkbox"
                    className={styles.checkboxInput}
                    checked={inviteData.sendEmail}
                    onChange={(e) => setInviteData({ ...inviteData, sendEmail: e.target.checked })}
                  />
                  <span className={styles.checkboxVisual} />
                </div>
                Send password reset email to their personal address
              </label>
              <small>User will receive an email to set their password</small>
            </div>

            {inviteError && (
              <div className={styles.userMgmtError}>{inviteError}</div>
            )}

            {inviteSuccess && (
              <div className={styles.userMgmtSuccess}>
                Coach invited to your gym. {inviteEmailSent ? 'They can set a password from the reset email.' : 'The reset email was not sent.'}
              </div>
            )}

            <div className={styles.formActions}>
              <Button
                type="button"
                variant="secondary"
                onClick={() => setShowInviteForm(false)}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                variant="primary"
                disabled={inviteLoading}
              >
                {inviteLoading ? 'Inviting...' : 'Invite User'}
              </Button>
            </div>
          </form>
        </Card>
      )}

      {/* User list and filters - admin only */}
      {permissions.canManageUsers && (
        <>
          <Card variant="raised" className={styles.filtersCard}>
            <div className={styles.filters}>
              <div className={styles.filterGroup}>
                <label htmlFor="search">Search</label>
                <input
                  type="text"
                  id="search"
                  placeholder="Search by name, email, or coach ID..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
              </div>

              {!fixedRoleFilter && (
                <div className={styles.filterGroup}>
                  <label htmlFor="roleFilter">Filter by Role</label>
                  <Select
                    options={[
                      { value: 'all', label: 'All Users' },
                      { value: 'admin', label: 'Admins' },
                      { value: 'coach', label: 'Coaches' },
                      { value: 'staff', label: 'Staff' },
                      { value: 'member', label: 'Members' },
                    ]}
                    value={roleFilter}
                    onChange={(value) => setRoleFilter(value as typeof roleFilter)}
                  />
                </div>
              )}
            </div>
          </Card>

          {isLoading ? (
        <Card variant="raised">
          <p>Loading users...</p>
        </Card>
      ) : error ? (
        <Card variant="raised">
          <p className={styles.userMgmtError}>{error}</p>
          <Button onClick={loadUsers}>Retry</Button>
        </Card>
      ) : (
        <div className={styles.usersList}>
          <div className={styles.usersHeader}>
            <p>{filteredUsers.length} {filteredUsers.length === 1 ? 'user' : 'users'} found</p>
          </div>

          {filteredUsers.map(user => (
            <Card key={user.id} variant="raised" className={styles.userCard}>
              <div className={styles.userContent}>
                <div className={styles.userHeader}>
                  <h3>{user.name}</h3>
                  <div className={styles.badges}>
                    <span className={`${styles.roleBadge} ${styles[user.role]}`}>
                      {user.role}
                    </span>
                    {user.membershipType && (
                      <span className={styles.membershipBadge}>{user.membershipType}</span>
                    )}
                  </div>
                </div>
                <p className={styles.userEmail}>{user.email}</p>
                <div className={styles.userMeta}>
                  {user.coachId && (
                    <span className={styles.userCoachId}>Coach ID: {user.coachId}</span>
                  )}
                  <span className={styles.joinDate}>
                    Joined: {new Date(user.joinDate).toLocaleDateString('en-GB')}
                  </span>
                </div>

                {/* Coach Active Services Display */}
                {canOfferServices(user.role) && getActiveServices(user.id).length > 0 && (
                  <div className={styles.activeServices}>
                    {getActiveServices(user.id).map(serviceType => (
                      <span key={serviceType} className={styles.serviceBadge}>
                        {SERVICE_LABELS[serviceType]}
                      </span>
                    ))}
                  </div>
                )}

                {/* Coach Services Button */}
                {canOfferServices(user.role) && (
                  <div className={styles.servicesButtonWrapper}>
                    <Button
                      variant="primary"
                      size="compact"
                      onClick={() => openServicesModal(user)}
                    >
                      Manage Services
                    </Button>
                  </div>
                )}
              </div>

              <div className={styles.userActions}>
                <Select
                  options={ASSIGNABLE_ROLE_OPTIONS}
                  value={user.role}
                  placeholder={user.role === 'staff' ? 'Staff' : 'Choose a role'}
                  onChange={(value) => handleUpdateRole(user.id, value, user.coachId)}
                  className={styles.roleSelect}
                />

                <Button
                  variant="secondary"
                  size="compact"
                  onClick={() => openDeleteModal(user.id, user.name)}
                  className={styles.deleteButton}
                  title="Delete user"
                >
                  <DeleteIcon size={18} />
                </Button>
              </div>

            </Card>
          ))}

          {filteredUsers.length === 0 && (
            <Card variant="raised">
              <p>No users found matching your filters.</p>
            </Card>
          )}
        </div>
      )}
        </>
      )}

      {/* Delete Confirmation Modal - admin only */}
      {permissions.canManageUsers && (
      <Modal isOpen={deleteModalOpen} onClose={closeDeleteModal}>
        <div className={styles.deleteModal}>
          <h3>Delete User</h3>
          <p>
            Are you sure you want to delete <strong>{userToDelete?.name}</strong>?
          </p>
          <p className={styles.warningText}>
            This cannot be undone. Their account is removed, including their data and bookings.
          </p>
          <div className={styles.modalActions}>
            <Button
              variant="secondary"
              onClick={closeDeleteModal}
              disabled={deleteLoading}
            >
              Cancel
            </Button>
            <Button
              variant="primary"
              onClick={confirmDeleteUser}
              disabled={deleteLoading}
              className={styles.modalDeleteButton}
            >
              {deleteLoading ? 'Deleting...' : 'Delete User'}
            </Button>
          </div>
        </div>
      </Modal>
      )}

      {/* Coach Services Modal */}
      <Modal isOpen={!!servicesModalCoach} onClose={closeServicesModal}>
        <div className={styles.servicesModal}>
          <h3>Manage Services</h3>
          {servicesModalCoach && (
            <>
              <p className={styles.servicesModalSubtitle}>
                Configure services offered by <strong>{servicesModalCoach.name}</strong>
              </p>
              <div className={styles.serviceDetails}>
                <label className={styles.serviceDetailLabel} htmlFor="gym-split-percent">
                  Gym split (%)
                </label>
                <input
                  id="gym-split-percent"
                  className={styles.serviceDetailInput}
                  type="number"
                  min="0"
                  max="100"
                  step="0.01"
                  value={gymSplitPercent}
                  onChange={(event) => setGymSplitPercent(event.target.value)}
                />
                <Button
                  variant="secondary"
                  size="compact"
                  onClick={() => void saveGymSplit()}
                  disabled={savingSplit}
                >
                  {savingSplit ? 'Saving...' : 'Save gym split'}
                </Button>
              </div>
              {servicesLoading[servicesModalCoach.id] ? (
                <p className={styles.servicesLoading}>Loading services...</p>
              ) : (
                <div className={styles.servicesList}>
                  {ALL_SERVICE_TYPES.map(serviceType => {
                    const isActive = isServiceActive(servicesModalCoach.id, serviceType);
                    const current = serviceFor(servicesModalCoach.id, serviceType);
                    return (
                      <div key={serviceType} className={styles.serviceItem}>
                        <div className={styles.serviceInfo}>
                          <span id={`service-${servicesModalCoach.id}-${serviceType}`} className={styles.serviceLabel}>{SERVICE_LABELS[serviceType]}</span>
                          {isActive && current && (
                            <div className={styles.serviceDetails}>
                              <label className={styles.serviceDetailLabel} htmlFor={`rate-${current.id}`}>
                                Hourly rate (£)
                              </label>
                              <input
                                id={`rate-${current.id}`}
                                className={styles.serviceDetailInput}
                                type="number"
                                min="0"
                                step="0.01"
                                defaultValue={current.hourlyRate ?? ''}
                              />
                              <label className={styles.serviceDetailLabel} htmlFor={`duration-${current.id}`}>
                                Duration (minutes)
                              </label>
                              <input
                                id={`duration-${current.id}`}
                                className={styles.serviceDetailInput}
                                type="number"
                                min="15"
                                max="240"
                                step="15"
                                defaultValue={current.durationMinutes || 60}
                              />
                              <label className={styles.serviceDetailLabel} htmlFor={`description-${current.id}`}>
                                Description
                              </label>
                              <textarea
                                id={`description-${current.id}`}
                                className={styles.serviceDetailInput}
                                rows={2}
                                defaultValue={current.description ?? ''}
                              />
                              <Button
                                variant="secondary"
                                size="compact"
                                onClick={() => {
                                  const rate = (document.getElementById(`rate-${current.id}`) as HTMLInputElement | null)?.value || '';
                                  const description = (document.getElementById(`description-${current.id}`) as HTMLTextAreaElement | null)?.value || '';
                                  const duration = (document.getElementById(`duration-${current.id}`) as HTMLInputElement | null)?.value || '60';
                                  void handleSaveServiceDetails(servicesModalCoach.id, serviceType, rate, description, duration);
                                }}
                              >
                                Save price and description
                              </Button>
                            </div>
                          )}
                        </div>
                        <button
                          type="button"
                          className={`${styles.toggle} ${isActive ? styles.toggleActive : ''}`}
                          onClick={() => handleToggleService(
                            servicesModalCoach.id,
                            serviceType,
                            isActive
                          )}
                          aria-pressed={isActive}
                          aria-labelledby={`service-${servicesModalCoach.id}-${serviceType}`}
                        >
                          <span className={styles.toggleTrack}>
                            <span className={styles.toggleThumb} />
                          </span>
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
              <div className={styles.modalActions}>
                <Button variant="primary" onClick={closeServicesModal}>
                  Done
                </Button>
              </div>
            </>
          )}
        </div>
      </Modal>
    </div>
  );
};