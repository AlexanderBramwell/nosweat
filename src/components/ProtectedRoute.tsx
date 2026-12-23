import { useEffect, useState } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { useGymPath } from '../contexts/TenantContext';
import { gymSignInRedirect } from '../lib/gymPath';
import { supabase } from '../lib/supabase';
import { secondFactorRequired } from '../lib/ownerMfa';
import OwnerMfaChallenge from './OwnerMfa/OwnerMfaChallenge';

interface ProtectedRouteProps {
  children: React.ReactNode;
  requiredRole?: 'member' | 'staff' | 'coach' | 'admin';
  redirectTo?: string;
  /** Ask an enrolled gym owner for their authenticator code. Never required for other roles. */
  ownerMfa?: boolean;
}

const ProtectedRoute: React.FC<ProtectedRouteProps> = ({
  children,
  requiredRole,
  redirectTo = '/',
  ownerMfa = false,
}) => {
  const { isAuthenticated, isLoading, user } = useAuth();
  const gymPath = useGymPath();
  const location = useLocation();
  const mfaGate = requiredRole === 'admin' || ownerMfa;
  const [mfaFactorId, setMfaFactorId] = useState<string | null>(null);
  const [mfaChecked, setMfaChecked] = useState(!mfaGate);

  useEffect(() => {
    if (!mfaGate || !isAuthenticated || user?.role !== 'admin') return;
    let cancel = false;
    (async () => {
      try {
        const factors = await supabase.auth.mfa.listFactors();
        const assurance = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
        if (cancel) return;
        const decision = secondFactorRequired({
          factors: factors.error ? null : factors.data,
          currentLevel: assurance.data?.currentLevel ?? null,
          listFailed: Boolean(factors.error),
        });
        setMfaFactorId(decision.required ? decision.factorId : null);
      } catch {
        if (!cancel) setMfaFactorId(null);
      } finally {
        if (!cancel) setMfaChecked(true);
      }
    })();
    return () => {
      cancel = true;
    };
  }, [isAuthenticated, mfaGate, user?.role]);

  if (isLoading || (mfaGate && isAuthenticated && user?.role === 'admin' && !mfaChecked)) {
    return (
      <div style={{
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'center',
        minHeight: '60vh',
        color: 'var(--color-text)',
        fontSize: '1.2rem'
      }}>
        Loading...
      </div>
    );
  }

  if (!isAuthenticated) {
    // Stay on this gym, open its sign-in, and remember the page they asked for.
    const returnPath = `${location.pathname}${location.search}`;
    return <Navigate to={gymSignInRedirect(gymPath(redirectTo), returnPath)} replace />;
  }

  // Role-based access control
  if (requiredRole) {
    const roleHierarchy = { member: 0, staff: 1, coach: 2, admin: 3 };
    const userRoleLevel = roleHierarchy[user?.role || 'member'];
    const requiredRoleLevel = roleHierarchy[requiredRole];

    if (userRoleLevel < requiredRoleLevel) {
      // Stay on this gym. A coach goes to their own page; everyone else to the gym dashboard.
      const fallback = user?.role === 'coach' ? '/coach-view' : '/dashboard';
      return <Navigate to={gymPath(fallback)} replace />;
    }
  }

  if (mfaGate && user?.role === 'admin' && mfaFactorId) {
    return (
      <OwnerMfaChallenge
        factorId={mfaFactorId}
        onSuccess={() => setMfaFactorId(null)}
      />
    );
  }

  return <>{children}</>;
};

export default ProtectedRoute;
