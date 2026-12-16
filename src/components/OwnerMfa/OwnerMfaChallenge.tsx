import { useState } from 'react';
import { supabase } from '../../lib/supabase';
import { Button } from '../common';

interface OwnerMfaChallengeProps {
  factorId: string;
  onSuccess: () => void;
}

const OwnerMfaChallenge: React.FC<OwnerMfaChallengeProps> = ({ factorId, onSuccess }) => {
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError('');
    const challenge = await supabase.auth.mfa.challenge({ factorId });
    if (challenge.error || !challenge.data) {
      setBusy(false);
      setError(challenge.error?.message || 'Could not check that code.');
      return;
    }
    const verified = await supabase.auth.mfa.verify({
      factorId,
      challengeId: challenge.data.id,
      code,
    });
    setBusy(false);
    if (verified.error) {
      setError(verified.error.message);
      return;
    }
    onSuccess();
  };

  return (
    <form onSubmit={submit}>
      <h2>Authenticator code</h2>
      <p>Enter the 6-digit code from your authenticator app.</p>
      {error && <p role="alert">{error}</p>}
      <label htmlFor="owner-mfa-challenge">Code</label>
      <input
        id="owner-mfa-challenge"
        inputMode="numeric"
        autoComplete="one-time-code"
        value={code}
        onChange={(event) => setCode(event.target.value)}
      />
      <Button type="submit" disabled={busy || code.trim().length < 6}>Continue</Button>
    </form>
  );
};

export default OwnerMfaChallenge;
