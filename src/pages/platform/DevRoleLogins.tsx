import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '../../lib/supabase';
import { Button, modalStyles as m } from '../../components/common';
import styles from './PlatformAuth.module.scss';

const GYM_SLUG = 'role-demo';

type RoleKey = 'owner' | 'coach' | 'staff' | 'member';

interface DevRole {
  key: RoleKey;
  label: string;
  email: string;
  password: string;
  path: string;
}

function envValue(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

const ROLES: DevRole[] = [
  {
    key: 'owner',
    label: 'Owner',
    email: envValue(import.meta.env.VITE_DEV_LOGIN_OWNER_EMAIL),
    password: envValue(import.meta.env.VITE_DEV_LOGIN_OWNER_PASSWORD),
    path: `/gym/${GYM_SLUG}/gym-admin`,
  },
  {
    key: 'coach',
    label: 'Coach',
    email: envValue(import.meta.env.VITE_DEV_LOGIN_COACH_EMAIL),
    password: envValue(import.meta.env.VITE_DEV_LOGIN_COACH_PASSWORD),
    path: `/gym/${GYM_SLUG}/coach-view`,
  },
  {
    key: 'staff',
    label: 'Staff',
    email: envValue(import.meta.env.VITE_DEV_LOGIN_STAFF_EMAIL),
    password: envValue(import.meta.env.VITE_DEV_LOGIN_STAFF_PASSWORD),
    path: `/gym/${GYM_SLUG}/dashboard`,
  },
  {
    key: 'member',
    label: 'Member',
    email: envValue(import.meta.env.VITE_DEV_LOGIN_MEMBER_EMAIL),
    password: envValue(import.meta.env.VITE_DEV_LOGIN_MEMBER_PASSWORD),
    path: `/gym/${GYM_SLUG}/dashboard`,
  },
];

const DevRoleLogins = () => {
  const navigate = useNavigate();
  const [busy, setBusy] = useState<RoleKey | null>(null);
  const [error, setError] = useState('');
  const missing = ROLES.some((role) => !role.email || !role.password);

  const signIn = async (role: DevRole) => {
    setError('');
    setBusy(role.key);
    try {
      const { error: authError } = await supabase.auth.signInWithPassword({
        email: role.email,
        password: role.password,
      });
      if (authError) {
        throw authError;
      }
      if (role.path.startsWith('/gym/')) {
        window.location.assign(role.path);
        return;
      }
      navigate(role.path);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not sign in.');
      setBusy(null);
    }
  };

  return (
    <section
      className={styles.devRoleLogins}
      aria-label="Sign in as a test role"
      data-dev-role-logins=""
    >
      <h2 className={styles.devRoleLoginsTitle}>Sign in as…</h2>
      <p className={styles.devRoleLoginsNote}>
        Preview accounts for the role demo gym.
      </p>
      <div className={styles.devRoleLoginsActions}>
        {ROLES.map((role) => {
          const ready = Boolean(role.email && role.password);
          return (
            <Button
              key={role.key}
              type="button"
              variant="outline"
              size="compact"
              fullWidth
              disabled={!ready || busy !== null}
              aria-describedby={ready ? undefined : 'dev-role-logins-missing'}
              onClick={() => {
                void signIn(role);
              }}
            >
              {busy === role.key ? 'Signing in…' : `Sign in as ${role.label.toLowerCase()}`}
            </Button>
          );
        })}
      </div>
      {missing ? (
        <p id="dev-role-logins-missing" className={`${styles.devRoleLoginsNote} ${styles.devRoleLoginsMissing}`}>
          A role is not configured on this preview.
        </p>
      ) : null}
      {error ? (
        <div className={styles.devRoleLoginsMissing}>
          <div className={m.modalError} role="alert">
            {error}
          </div>
        </div>
      ) : null}
    </section>
  );
};

export default DevRoleLogins;
