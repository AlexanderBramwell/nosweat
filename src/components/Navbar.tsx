import React, { useState, useEffect } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { useTenant, useFeature, useGymPath } from '../contexts/TenantContext';
import { useBrandingWithOverrides } from '../hooks/useBrandingWithOverrides';
import { useViewAs } from '../contexts/ViewAsContext';
import { useBuilderNavigate } from '../contexts/BrandingOverrideContext';
import { supabase } from '../lib/supabase';
import { AuthModal } from './AuthModal';
import styles from './Navbar.module.scss';

// The gym logo / name block, shared by the desktop bar and the mobile menu.
const NavBrand: React.FC<{ className: string; onClick: () => void }> = ({ className, onClick }) => {
  const { gym } = useTenant();
  const branding = useBrandingWithOverrides();
  const { user } = useAuth();
  const gymPath = useGymPath();
  return (
    <Link to={gymPath('/')} className={className} onClick={onClick}>
      {branding.logo_url ? (
        <img src={branding.logo_url} alt={gym?.name || 'Gym'} className={styles.navBrandImage} />
      ) : user?.role === 'admin' ? (
        <div className={styles.navBrandPlaceholder}>Upload your logo</div>
      ) : (
        <>
          <div className={styles.navBrandName}>{gym?.name || 'Gym'}</div>
          <div className={styles.navBrandSubtitle}>Fitness</div>
        </>
      )}
    </Link>
  );
};

const LogoutIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"></path>
    <polyline points="16 17 21 12 16 7"></polyline>
    <line x1="21" y1="12" x2="9" y2="12"></line>
  </svg>
);

const Navbar: React.FC = () => {
  const { isAuthenticated, user, logout } = useAuth();
  const { gym } = useTenant();
  const branding = useBrandingWithOverrides();
  const viewAsRole = useViewAs();
  const builderNavigate = useBuilderNavigate();

  // When view-as is active, simulate a different role for rendering
  const effectiveUser = viewAsRole
    ? (viewAsRole === 'public' ? null : (user ? { ...user, role: viewAsRole as typeof user.role } : null))
    : user;
  const effectiveIsAuthenticated = viewAsRole ? viewAsRole !== 'public' : isAuthenticated;
  const gymPath = useGymPath();
  const hasClassBooking = useFeature('class_booking');
  const hasCoachProfiles = useFeature('coach_profiles');
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const signInRequested = searchParams.get('signin');
  const resetExpired = searchParams.get('reset-expired');
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [authModalMode, setAuthModalMode] = useState<'login' | 'signup' | 'reset' | 'changePassword'>('login');
  const [authModalInitialError, setAuthModalInitialError] = useState('');
  const [isScrolled, setIsScrolled] = useState(false);
  const [activeSection, setActiveSection] = useState('');
  const [isUserDropdownOpen, setIsUserDropdownOpen] = useState(false);
  const [isNavDropdownOpen, setIsNavDropdownOpen] = useState(false);

  useEffect(() => {
    const handleScroll = () => {
      const scrollPosition = window.scrollY;
      setIsScrolled(scrollPosition > 50);

      // Check if WOD section is in view
      const wodSection = document.getElementById('wod');
      if (wodSection) {
        const rect = wodSection.getBoundingClientRect();
        const isInView = rect.top <= 100 && rect.bottom >= 100;
        setActiveSection(isInView ? 'wod' : '');
      }
    };

    window.addEventListener('scroll', handleScroll);

    // Check hash on mount and location change
    if (location.hash === '#wod') {
      setActiveSection('wod');
    }

    return () => window.removeEventListener('scroll', handleScroll);
  }, [location]);

  // Listen for Supabase PASSWORD_RECOVERY event to open modal
  // But NOT when we're on the /reset-password page (it handles itself)
  useEffect(() => {
    // Skip setting up the listener if we're on the reset-password page
    if (location.pathname === gymPath('/reset-password')) {
      return;
    }

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event) => {
      // Don't handle PASSWORD_RECOVERY if on reset-password page
      if (event === 'PASSWORD_RECOVERY' && location.pathname !== gymPath('/reset-password')) {
        setAuthModalMode('changePassword');
        setAuthModalInitialError('');
        setIsAuthModalOpen(true);
      }
    });

    // Also check for expired token in query params
    if (resetExpired === 'true') {
      setAuthModalMode('reset');
      setAuthModalInitialError('Your password reset link has expired or been used already. Please request a new one.');
      setIsAuthModalOpen(true);
      searchParams.delete('reset-expired');
      setSearchParams(searchParams, { replace: true });
    }

    if (signInRequested === '1' && !isAuthenticated) {
      setAuthModalMode('login');
      setAuthModalInitialError('');
      setIsAuthModalOpen(true);
    }

    return () => {
      subscription.unsubscribe();
    };
  }, [location.pathname, signInRequested, resetExpired, isAuthenticated]);

  const toggleMenu = () => {
    setIsMenuOpen(!isMenuOpen);
  };

  const closeMenu = () => {
    setIsMenuOpen(false);
  };

  const openAuthModal = () => {
    setAuthModalMode('login');
    setAuthModalInitialError('');
    setIsAuthModalOpen(true);
    closeMenu();
  };

  const closeAuthModal = () => {
    setIsAuthModalOpen(false);
    setAuthModalMode('login');
    setAuthModalInitialError('');
  };

  const toggleUserDropdown = () => {
    setIsUserDropdownOpen(!isUserDropdownOpen);
  };

  const closeUserDropdown = () => {
    setIsUserDropdownOpen(false);
  };

  const toggleNavDropdown = () => {
    setIsNavDropdownOpen(!isNavDropdownOpen);
  };

  const closeNavDropdown = () => {
    setIsNavDropdownOpen(false);
  };

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as HTMLElement;
      if (isUserDropdownOpen && !target.closest(`.${styles.userMenu}`)) {
        closeUserDropdown();
      }
      if (isNavDropdownOpen && !target.closest(`.${styles.navMenu}`)) {
        closeNavDropdown();
      }
    };

    const handleEscape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      if (isUserDropdownOpen) closeUserDropdown();
      if (isNavDropdownOpen) closeNavDropdown();
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [isUserDropdownOpen, isNavDropdownOpen]);

  // Get display name — show role label when previewing or on admin pages
  const getDisplayName = () => {
    if (viewAsRole && viewAsRole !== 'public') {
      return viewAsRole.charAt(0).toUpperCase() + viewAsRole.slice(1);
    }
    // Show role on admin-specific pages
    const path = location.pathname;
    if (user?.role === 'admin' && (path.includes('/coach-dashboard') || path.includes('/gym-admin') || path.includes('/site-builder'))) {
      return 'Admin';
    }
    if (!user?.name) return 'User';
    return user.name.split(' ')[0];
  };

  const navStyle = branding.nav_style || 'floating';

  return (
    <div className={`${styles.navbarWrapper} ${navStyle === 'standard' ? styles.navbarStandard : ''}`}>
      <nav className={`${styles.navBar} ${isScrolled ? styles.navBarScrolled : ''}`}>
        <NavBrand className={styles.navBrand} onClick={closeMenu} />

        {/* Hamburger Button - Mobile Only */}
        <button
          className={`${styles.navToggle} ${isMenuOpen ? styles.navToggleOpen : ''}`}
          onClick={toggleMenu}
          aria-label="Toggle menu"
        >
          <span></span>
          <span></span>
          <span></span>
        </button>

        {/* Navigation Dropdown - Desktop Only */}
        <div className={styles.navMenu}>
          <button
            className={styles.navMenuButton}
            onClick={toggleNavDropdown}
            aria-label="Navigation menu"
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <line x1="3" y1="6" x2="21" y2="6"></line>
              <line x1="3" y1="12" x2="21" y2="12"></line>
              <line x1="3" y1="18" x2="21" y2="18"></line>
            </svg>
            <span>Menu</span>
          </button>
          {isNavDropdownOpen && (
            <div className={styles.navMenuContent}>
              {[
                { label: 'Home', path: '/' },
                { label: 'About', path: '/about' },
                ...(hasCoachProfiles ? [{ label: 'Coaches', path: '/coaches' }] : []),
                ...(hasClassBooking ? [{ label: 'Schedule', path: '/schedule' }] : []),
              ].map(({ label, path }) => {
                const fullPath = gymPath(path);
                const isActive = location.pathname === fullPath;
                return builderNavigate ? (
                  <button
                    key={path}
                    className={isActive ? styles.navMenuItemActive : styles.navMenuItem}
                    onClick={() => {
                      builderNavigate(fullPath);
                      closeNavDropdown();
                      closeMenu();
                    }}
                  >
                    <span>{label}</span>
                  </button>
                ) : (
                  <Link
                    key={path}
                    to={fullPath}
                    className={isActive ? styles.navMenuItemActive : styles.navMenuItem}
                    onClick={() => {
                      closeNavDropdown();
                      closeMenu();
                    }}
                  >
                    <span>{label}</span>
                  </Link>
                );
              })}
              {!builderNavigate && (
                <a
                  href={`${gymPath('/')}#wod`}
                  className={`${styles.navMenuItem} ${activeSection === 'wod' ? styles.navMenuItemHighlighted : ''}`}
                  onClick={() => {
                    closeNavDropdown();
                    closeMenu();
                  }}
                >
                  <span>Today's WOD</span>
                </a>
              )}
            </div>
          )}
        </div>

        {/* Desktop User Menu / Sign In */}
        <div className={styles.navActions}>
          {effectiveIsAuthenticated ? (
            <div className={styles.userMenu}>
              <button
                className={`${styles.userMenuButton} ${(location.pathname === gymPath('/dashboard') || location.pathname === gymPath('/coach-dashboard')) ? styles.userMenuButtonActive : ''}`}
                onClick={toggleUserDropdown}
                aria-label={`${getDisplayName()} menu`}
                aria-expanded={isUserDropdownOpen}
                aria-haspopup="menu"
              >
                <span className={styles.userDisplayName}>{getDisplayName()}</span>
                <svg className={styles.userMenuIcon} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <polyline points="6 9 12 15 18 9"></polyline>
                </svg>
              </button>
              {isUserDropdownOpen && (
                <div className={styles.userMenuDropdown}>
                  {/* Workouts - only for admins */}
                  {effectiveUser?.role === 'admin' && (
                    builderNavigate ? (
                      <button
                        className={styles.userMenuItem}
                        onClick={() => {
                          builderNavigate(gymPath('/coach-dashboard'));
                          closeUserDropdown();
                          closeMenu();
                        }}
                      >
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                          <rect x="3" y="3" width="18" height="18" rx="2" ry="2"></rect>
                          <line x1="9" y1="3" x2="9" y2="21"></line>
                        </svg>
                        Workouts
                      </button>
                    ) : (
                      <Link
                        to={gymPath('/coach-dashboard')}
                        className={styles.userMenuItem}
                        onClick={() => {
                          closeUserDropdown();
                          closeMenu();
                        }}
                      >
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                          <rect x="3" y="3" width="18" height="18" rx="2" ry="2"></rect>
                          <line x1="9" y1="3" x2="9" y2="21"></line>
                        </svg>
                        Workouts
                      </Link>
                    )
                  )}

                  {/* Coach View - for staff, coaches, and admins */}
                  {(effectiveUser?.role === 'staff' || effectiveUser?.role === 'coach' || effectiveUser?.role === 'admin') && (
                    <Link
                      to={gymPath('/coach-view')}
                      className={styles.userMenuItem}
                      onClick={() => {
                        closeUserDropdown();
                        closeMenu();
                      }}
                    >
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"></path>
                        <path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"></path>
                      </svg>
                      Coach View
                    </Link>
                  )}

                  {/* Member View / Dashboard */}
                  {builderNavigate ? (
                    <button
                      className={styles.userMenuItem}
                      onClick={() => {
                        builderNavigate(gymPath('/dashboard'));
                        closeUserDropdown();
                        closeMenu();
                      }}
                    >
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <circle cx="12" cy="12" r="10"></circle>
                        <path d="M12 16v-4"></path>
                        <path d="M12 8h.01"></path>
                      </svg>
                      {effectiveUser?.role === 'staff' || effectiveUser?.role === 'coach' || effectiveUser?.role === 'admin' ? 'Member View' : 'Dashboard'}
                    </button>
                  ) : (
                    <Link
                      to={gymPath('/dashboard')}
                      className={styles.userMenuItem}
                      onClick={() => {
                        closeUserDropdown();
                        closeMenu();
                      }}
                    >
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <circle cx="12" cy="12" r="10"></circle>
                        <path d="M12 16v-4"></path>
                        <path d="M12 8h.01"></path>
                      </svg>
                      {effectiveUser?.role === 'staff' || effectiveUser?.role === 'coach' || effectiveUser?.role === 'admin' ? 'Member View' : 'Dashboard'}
                    </Link>
                  )}

                  <button
                    className={styles.userMenuItem}
                    onClick={async () => {
                      closeUserDropdown();
                      closeMenu();
                      try {
                        await logout();
                        window.location.href = gymPath('/');
                      } catch (error) {
                        console.error('Logout failed:', error);
                      }
                    }}
                  >
                    <LogoutIcon />
                    Sign Out
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div className={styles.authActions}>
              <button className={styles.signInAction} onClick={() => {
                openAuthModal();
              }}>
                Sign In
              </button>
            </div>
          )}
        </div>
      </nav>

      {/* Full Screen Mobile Menu */}
      <div className={`${styles.mobileMenu} ${isMenuOpen ? styles.mobileMenuOpen : ''}`}>
        <div className={styles.mobileMenuHeader}>
          <NavBrand className={styles.mobileNavBrand} onClick={closeMenu} />
          <button
            className={styles.mobileMenuClose}
            onClick={closeMenu}
            aria-label="Close menu"
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <line x1="18" y1="6" x2="6" y2="18"></line>
              <line x1="6" y1="6" x2="18" y2="18"></line>
            </svg>
          </button>
        </div>

        <div className={styles.mobileMenuContent}>
          {/* Navigation Links */}
          <nav className={styles.mobileNav}>
            <Link
              to={gymPath('/')}
              className={`${styles.mobileNavItem} ${location.pathname === gymPath('/') ? styles.mobileNavItemActive : ''}`}
              onClick={closeMenu}
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"></path>
                <polyline points="9 22 9 12 15 12 15 22"></polyline>
              </svg>
              Home
            </Link>
            <Link
              to={gymPath('/about')}
              className={`${styles.mobileNavItem} ${location.pathname === gymPath('/about') ? styles.mobileNavItemActive : ''}`}
              onClick={closeMenu}
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="12" cy="12" r="10"></circle>
                <line x1="12" y1="16" x2="12" y2="12"></line>
                <line x1="12" y1="8" x2="12.01" y2="8"></line>
              </svg>
              About
            </Link>
            {hasCoachProfiles && (
            <Link
              to={gymPath('/coaches')}
              className={`${styles.mobileNavItem} ${location.pathname === gymPath('/coaches') ? styles.mobileNavItemActive : ''}`}
              onClick={closeMenu}
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path>
                <circle cx="9" cy="7" r="4"></circle>
                <path d="M23 21v-2a4 4 0 0 0-3-3.87"></path>
                <path d="M16 3.13a4 4 0 0 1 0 7.75"></path>
              </svg>
              Coaches
            </Link>
            )}
            {hasClassBooking && (
            <Link
              to={gymPath('/schedule')}
              className={`${styles.mobileNavItem} ${location.pathname === gymPath('/schedule') ? styles.mobileNavItemActive : ''}`}
              onClick={closeMenu}
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <rect x="3" y="4" width="18" height="18" rx="2" ry="2"></rect>
                <line x1="16" y1="2" x2="16" y2="6"></line>
                <line x1="8" y1="2" x2="8" y2="6"></line>
                <line x1="3" y1="10" x2="21" y2="10"></line>
              </svg>
              Schedule
            </Link>
            )}
            <a
              href={`${gymPath('/')}#wod`}
              className={`${styles.mobileNavItem} ${styles.mobileNavItemWod} ${activeSection === 'wod' ? styles.mobileNavItemActive : ''}`}
              onClick={closeMenu}
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"></polygon>
              </svg>
              Today's WOD
            </a>
          </nav>

          {/* Divider */}
          <div className={styles.mobileDivider} />

          {/* User Section */}
          <div className={styles.mobileUserSection}>
            {effectiveIsAuthenticated ? (
              <>
                <div className={styles.mobileUserInfo}>
                  <div className={styles.mobileUserAvatar}>
                    {getDisplayName().charAt(0).toUpperCase()}
                  </div>
                  <div className={styles.mobileUserDetails}>
                    <span className={styles.mobileUserName}>{effectiveUser?.name || user?.name || 'User'}</span>
                    <span className={styles.mobileUserEmail}>{effectiveUser?.email || user?.email}</span>
                  </div>
                </div>
                <Link
                  to={gymPath('/dashboard')}
                  className={styles.mobileUserLink}
                  onClick={closeMenu}
                >
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <rect x="3" y="3" width="18" height="18" rx="2" ry="2"></rect>
                    <line x1="9" y1="3" x2="9" y2="21"></line>
                  </svg>
                  Dashboard
                </Link>
                <button
                  className={styles.mobileSignOutButton}
                  onClick={async () => {
                    closeMenu();
                    try {
                      await logout();
                      window.location.href = gymPath('/');
                    } catch (error) {
                      console.error('Logout failed:', error);
                    }
                  }}
                >
                  <LogoutIcon />
                  Sign Out
                </button>
              </>
            ) : (
              <>
                <div className={styles.mobileGuestInfo}>
                  <div className={styles.mobileGuestIcon}>
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path>
                      <circle cx="12" cy="7" r="4"></circle>
                    </svg>
                  </div>
                  <div className={styles.mobileGuestDetails}>
                    <span className={styles.mobileGuestTitle}>Welcome to {gym?.name || 'our gym'}</span>
                    <span className={styles.mobileGuestSubtitle}>Sign in to access your account</span>
                  </div>
                </div>
                <button className={styles.mobileSignInButton} onClick={openAuthModal}>
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4"></path>
                    <polyline points="10 17 15 12 10 7"></polyline>
                    <line x1="15" y1="12" x2="3" y2="12"></line>
                  </svg>
                  Sign In
                </button>
                <button className={styles.mobileSignUpButton} onClick={() => {
                  setAuthModalMode('signup');
                  setAuthModalInitialError('');
                  setIsAuthModalOpen(true);
                  closeMenu();
                }}>
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path>
                    <circle cx="8.5" cy="7" r="4"></circle>
                    <line x1="20" y1="8" x2="20" y2="14"></line>
                    <line x1="23" y1="11" x2="17" y2="11"></line>
                  </svg>
                  Create Account
                </button>
              </>
            )}
          </div>
        </div>
      </div>

      <AuthModal
        isOpen={isAuthModalOpen}
        onClose={closeAuthModal}
        initialMode={authModalMode}
        initialError={authModalInitialError}
      />
    </div>
  );
};

export default Navbar;
