import { useEffect, useState } from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { useGymPath } from '../contexts/TenantContext';
import { supabase } from '../lib/supabase';
import { secondFactorRequired } from '../lib/ownerMfa';
import OwnerMfaChallenge from './OwnerMfa/OwnerMfaChallenge';

interface ProtectedRouteProps {
  children: React.ReactNode;
  requiredRole?: 'member' | 'staff' | 'coach' | 'admin';
  redirectTo?: string;
}

const ProtectedRoute: React.FC<ProtectedRouteProps> = ({
  children,
  requiredRole,
  redirectTo = '/'
}) => {
  const { isAuthenticated, isLoading, user } = useAuth();
  const gymPath = useGymPath();
  const [mfaFactorId, setMfaFactorId] = useState<string | null>(null);
  const [mfaChecked, setMfaChecked] = useState(requiredRole !== 'admin');

  useEffect(() => {
    if (requiredRole !== 'admin' || !isAuthenticated) return;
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
  }, [isAuthenticated, requiredRole]);

  if (isLoading || (requiredRole === 'admin' && isAuthenticated && !mfaChecked)) {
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
    return <Navigate to={gymPath(redirectTo)} replace />;
  }

  // Role-based access control
  if (requiredRole) {
    const roleHierarchy = { member: 0, staff: 1, coach: 2, admin: 3 };
    const userRoleLevel = roleHierarchy[user?.role || 'member'];
    const requiredRoleLevel = roleHierarchy[requiredRole];

    if (userRoleLevel < requiredRoleLevel) {
      // Redirect based on user's role
      if (user?.role === 'coach' || user?.role === 'staff') {
        return <Navigate to={gymPath('/coach-dashboard')} replace />;
      }
      return <Navigate to={gymPath('/dashboard')} replace />;
    }
  }

  if (requiredRole === 'admin' && mfaFactorId) {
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
