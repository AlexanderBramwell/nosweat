// =============================================================================
// AuthContext - Authentication & Role-Based Access Control
//
// ARCHITECTURE: Uses Supabase Auth as the auth layer, but enriches sessions
// with a `profiles` table for application-level data. The distinction matters:
//   - Supabase session: WHO the user is (id, email, JWT)
//   - Profile record:   WHAT they can do (role, membership type, coach assignment)
//
// ROLE HIERARCHY: member < staff < coach < admin
// Each role unlocks additional routes (see ProtectedRoute in App.tsx):
//   - member: dashboard, profile
//   - staff:  + coach view access
//   - coach:  + coach view, WOD editing
//   - admin:  + gym admin panel, site builder, coach dashboard
//
// EDGE CASES HANDLED:
//   - Duplicate account detection on signup (Supabase returns fake user with
//     empty identities for existing emails - anti-enumeration protection)
//   - Session fallback: if profile fetch fails, the person is a member.
//     The role is never taken from signup metadata.
//   - Logout cleanup: clears registration intents from sessionStorage to
//     prevent stale payment flows on re-login
//   - OAuth redirect flow (Google/Facebook)
//   - Email verification with resend capability
//   - Rate limit handling on password reset/change
// =============================================================================

import React, { createContext, useContext, useState, useEffect, type ReactNode } from 'react';
import { roleFromProfile } from '../lib/roleFromProfile';
import { authReturnUrl } from '../lib/authRedirect';
import { useTenant } from './TenantContext';
import { defaultAuthStorageKey } from '../lib/authStorageKey';
import { browserSupabaseKey } from '../../api/lib/supabaseKeys';
import { supabase } from '../lib/supabase';

export interface User {
  id: string;
  email: string;
  name: string;
  firstName?: string;
  lastName?: string;
  role: 'member' | 'staff' | 'coach' | 'admin';
  membershipType: string;  // dynamic per-gym (e.g. 'trial', 'crossfit', 'premium', etc.)
  joinDate: string;
  avatarUrl?: string;
  phone?: string;
  emergencyContact?: string;
  emergencyPhone?: string;
  coachId?: string;
}

interface AuthContextType {
  user: User | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (email: string, password: string) => Promise<void>;
  signup: (email: string, password: string, name: string, gymSlug?: string) => Promise<void>;
  logout: () => Promise<void>;
  resetPassword: (email: string) => Promise<void>;
  changePassword: (newPassword: string) => Promise<void>;
  updateProfile: (updates: Partial<User>) => Promise<void>;
  loginWithOAuth: (provider: 'google' | 'facebook') => Promise<void>;
  resendVerificationEmail: (email: string) => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

// Exported so tests/Storybook can supply a mock auth value via AuthContext.Provider
// without standing up the real Supabase-backed AuthProvider.
export { AuthContext };
export type { AuthContextType };

const JOIN_GYM_KEY = 'nosweat_join_gym';

async function joinPendingGym(): Promise<void> {
  const slug = sessionStorage.getItem(JOIN_GYM_KEY);
  if (!slug) return;

  const { error } = await supabase.rpc('join_gym', { gym_slug: slug });
  if (!error || /already belong|new member/i.test(error.message)) {
    sessionStorage.removeItem(JOIN_GYM_KEY);
  } else {
    console.error('Could not join gym:', error);
  }
}

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

interface AuthProviderProps {
  children: ReactNode;
}

// AuthProvider wraps the entire gym shell with authentication state.
// Uses Supabase Auth for the auth layer but enriches the session with
// a profile from our `profiles` table (which adds role, membership type,
// coach assignment, etc.). The profile is the source of truth for RBAC -
// Supabase session tells us WHO the user is, the profile tells us WHAT they can do.
export const AUTH_RETURN_GYM_KEY = 'nosweat_auth_return_gym';

function rememberAuthReturnGym(slug: string | null) {
  if (slug) sessionStorage.setItem(AUTH_RETURN_GYM_KEY, slug);
}

export const AuthProvider: React.FC<AuthProviderProps> = ({ children }) => {
  const { tenantSlug } = useTenant();
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  // Fetch user profile from database using direct API
  const fetchUserProfile = async (userId: string, accessToken?: string): Promise<User | null> => {
    try {
      const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
      const supabaseKey = browserSupabaseKey(
        import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
        import.meta.env.VITE_SUPABASE_ANON_KEY,
      );
      
      // Get access token from localStorage if not provided
      if (!accessToken) {
        const storageKey = defaultAuthStorageKey(supabaseUrl);
        const storedSession = localStorage.getItem(storageKey);
        if (storedSession) {
          const session = JSON.parse(storedSession);
          accessToken = session?.access_token;
        }
      }

      
      const response = await fetch(
        `${supabaseUrl}/rest/v1/profiles?id=eq.${userId}&select=*`,
        {
          headers: {
            'apikey': supabaseKey,
            'Authorization': `Bearer ${accessToken || supabaseKey}`,
          },
        }
      );

      if (!response.ok) {
        console.error('Profile fetch failed:', response.status);
        return null;
      }

      const data = await response.json();
      
      if (!data || data.length === 0) {
        return null;
      }

      const profile = data[0];
      return {
        id: profile.id,
        email: profile.email,
        name: profile.full_name,
        firstName: profile.first_name || undefined,
        lastName: profile.last_name || undefined,
        role: roleFromProfile(profile.role),
        membershipType: profile.membership_type,
        joinDate: profile.join_date,
        avatarUrl: profile.avatar_url || undefined,
        phone: profile.phone || undefined,
        emergencyContact: profile.emergency_contact || undefined,
        emergencyPhone: profile.emergency_phone || undefined,
        coachId: profile.coach_id || undefined,
      };
    } catch (error) {
      console.error('Error in fetchUserProfile:', error);
      return null;
    }
  };

  useEffect(() => {
    // Check active session on mount
    const initializeAuth = async () => {
      try {
        // Check localStorage directly for session (SDK getSession hangs)
        const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
        const storageKey = defaultAuthStorageKey(supabaseUrl);
        const storedSession = localStorage.getItem(storageKey);
        
        
        if (storedSession) {
          const session = JSON.parse(storedSession);
          
          if (session?.user?.id) {
            // Try to fetch profile, but use session data as fallback
            let profile: User | null = null;
            
            try {
              profile = await fetchUserProfile(session.user.id, session.access_token);
            } catch (e) {
              console.error('AuthContext: Profile fetch failed:', e);
            }
            
            // If the profile cannot be read, keep them as a member.
            // Signup metadata must not choose the role.
            if (!profile && session.user) {
              profile = {
                id: session.user.id,
                email: session.user.email || '',
                name: session.user.user_metadata?.name || session.user.email?.split('@')[0] || 'User',
                role: roleFromProfile(null),
                membershipType: 'trial',
                joinDate: session.user.created_at || new Date().toISOString(),
                coachId: session.user.user_metadata?.coach_id,
              };
            }
            
            if (profile) {
              setUser(profile);
            }
          }
        }
      } catch (error) {
        console.error('Error initializing auth:', error);
      } finally {
        setIsLoading(false);
      }
    };

    initializeAuth();

    // Listen for auth changes
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      async (_event, session) => {
        if (session?.user) {
          await joinPendingGym();
          const profile = await fetchUserProfile(session.user.id);
          setUser(profile);
        } else {
          setUser(null);
        }
        setIsLoading(false);
      }
    );

    return () => {
      subscription.unsubscribe();
    };
  }, []);

  const login = async (email: string, password: string) => {
    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (error) {
      throw new Error(error.message);
    }

    if (data.user) {
      // Don't block on profile fetch - let onAuthStateChange handle it
      fetchUserProfile(data.user.id).then(profile => {
        if (profile) setUser(profile);
      }).catch(err => {
        console.error('Error fetching profile after login:', err);
      });
    }
  };

  const signup = async (email: string, password: string, name: string, gymSlug?: string) => {
    const returnSlug = gymSlug || tenantSlug;
    if (gymSlug) {
      sessionStorage.setItem(JOIN_GYM_KEY, gymSlug);
    }
    rememberAuthReturnGym(returnSlug);

    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: {
          name,
        },
        emailRedirectTo: authReturnUrl({
          page: 'email-verified',
          href: window.location.href,
          gymSlug: returnSlug,
        }),
      },
    });

    if (error) {
      throw new Error(error.message);
    }

    // IMPORTANT EDGE CASE: Supabase's anti-enumeration protection. When someone
    // signs up with an email that already exists, Supabase does NOT return an error
    // (that would leak whether the email is registered). Instead, it returns a fake
    // user object with an empty `identities` array. We detect this pattern and
    // surface a user-friendly message rather than silently failing.
    if (data.user && (!data.user.identities || data.user.identities.length === 0)) {
      throw new Error('An account with this email already exists. Please sign in instead.');
    }

    // Additional check: if user exists but email is already confirmed, they're an existing user
    if (data.user && data.user.email_confirmed_at && !data.session) {
      throw new Error('An account with this email already exists. Please sign in instead.');
    }

    // Check if confirmation was actually sent (for new users)
    if (data.user && !data.session && !data.user.confirmation_sent_at) {
      throw new Error('An account with this email may already exist. Please try signing in, or use a different email.');
    }

    // If email confirmation is enabled, user won't have a session yet
    if (data.user && !data.session) {
      throw new Error('Please check your email to verify your account before signing in.');
    }

    if (data.user && data.session) {
      // The profile is created as a member. Join the gym from the page slug.
      await joinPendingGym();
      await new Promise(resolve => setTimeout(resolve, 500));
      const profile = await fetchUserProfile(data.user.id);
      setUser(profile);
    }
  };

  // LOGOUT: Three-step cleanup to ensure no stale state persists:
  //   1. Clear localStorage session token (Supabase stores it here)
  //   2. Call Supabase signOut (may fail for manually-set sessions - that's OK)
  //   3. Clear registration intents from sessionStorage (prevents resuming
  //      a stale payment flow if someone logs out mid-registration)
  const logout = async () => {
    const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
    const storageKey = defaultAuthStorageKey(supabaseUrl);
    localStorage.removeItem(storageKey);

    try {
      await supabase.auth.signOut();
    } catch {
      // signOut errors are non-fatal - we clear local state regardless
    }

    setUser(null);
    // Iterate backwards since we're removing items during iteration
    for (let i = sessionStorage.length - 1; i >= 0; i--) {
      const key = sessionStorage.key(i);
      if (key && key.endsWith('_registration_intent')) {
        sessionStorage.removeItem(key);
      }
    }
  };

  const resetPassword = async (email: string) => {
    rememberAuthReturnGym(tenantSlug);
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: authReturnUrl({
        page: 'reset-password',
        href: window.location.href,
        gymSlug: tenantSlug,
      }),
    });

    if (error) {
      // Provide better error message for rate limiting
      if (error.message.includes('429') || error.message.toLowerCase().includes('rate limit')) {
        throw new Error('Too many password reset requests. Please wait 1 hour before trying again.');
      }
      throw new Error(error.message);
    }
  };

  const changePassword = async (newPassword: string) => {
    if (!user) {
      throw new Error('No user logged in');
    }

    const { error } = await supabase.auth.updateUser({
      password: newPassword,
    });

    if (error) {
      // Provide better error message for rate limiting
      if (error.message.includes('429') || error.message.toLowerCase().includes('rate limit')) {
        throw new Error('Too many password change requests. Please wait a moment and try again.');
      }
      throw new Error(error.message);
    }
  };

  const updateProfile = async (updates: Partial<User>) => {
    if (!user) {
      throw new Error('No user logged in');
    }

    const { error } = await supabase
      .from('profiles')
      .update({
        full_name: updates.name,
        phone: updates.phone,
        membership_type: updates.membershipType,
        emergency_contact: updates.emergencyContact,
        emergency_phone: updates.emergencyPhone,
      })
      .eq('id', user.id);

    if (error) {
      throw new Error(error.message);
    }

    // Update local state
    setUser({ ...user, ...updates });
  };

  const loginWithOAuth = async (provider: 'google' | 'facebook') => {
    const { error } = await supabase.auth.signInWithOAuth({
      provider,
      options: {
        redirectTo: authReturnUrl({
          page: 'dashboard',
          href: window.location.href,
        }),
      },
    });

    if (error) {
      throw new Error(error.message);
    }
    // OAuth will redirect, so no need to set user here
  };

  const resendVerificationEmail = async (email: string) => {
    rememberAuthReturnGym(tenantSlug);
    const { error } = await supabase.auth.resend({
      type: 'signup',
      email: email,
      options: {
        emailRedirectTo: authReturnUrl({
          page: 'email-verified',
          href: window.location.href,
          gymSlug: tenantSlug,
        }),
      },
    });

    if (error) {
      throw new Error(error.message);
    }
  };

  const value: AuthContextType = {
    user,
    isAuthenticated: !!user,
    isLoading,
    login,
    signup,
    logout,
    resetPassword,
    changePassword,
    updateProfile,
    loginWithOAuth,
    resendVerificationEmail,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};
