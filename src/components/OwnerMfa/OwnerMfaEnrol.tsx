import { useState } from 'react';
import { supabase } from '../../lib/supabase';
import { Button } from '../common';

const OwnerMfaEnrol: React.FC = () => {
  const [secret, setSecret] = useState('');
  const [factorId, setFactorId] = useState('');
  const [code, setCode] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const enrol = async () => {
    setBusy(true);
    setError('');
    const { data, error: enrolError } = await supabase.auth.mfa.enroll({
      factorType: 'totp',
      friendlyName: 'Authenticator app',
    });
    setBusy(false);
    if (enrolError || !data?.totp) {
      setError(enrolError?.message || 'Could not start authenticator setup.');
      return;
    }
    setFactorId(data.id);
    setSecret(data.totp.secret);
  };

  const confirm = async (event: React.FormEvent) => {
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
    setSecret('');
    setMessage('Authenticator app is on. Sign-in will ask for a code.');
  };

  return (
    <section>
      <h3>Authenticator app</h3>
      <p>Optional. After you enrol, sign-in asks for a code from your authenticator app.</p>
      {message && <p>{message}</p>}
      {error && <p role="alert">{error}</p>}
      {!secret && !message && (
        <Button type="button" onClick={enrol} disabled={busy}>Add authenticator app</Button>
      )}
      {secret && (
        <form onSubmit={confirm}>
          <p>Enter this secret in your authenticator app, then type the 6-digit code.</p>
          <p><code>{secret}</code></p>
          <label htmlFor="owner-mfa-code">Code</label>
          <input
            id="owner-mfa-code"
            inputMode="numeric"
            autoComplete="one-time-code"
            value={code}
            onChange={(event) => setCode(event.target.value)}
          />
          <Button type="submit" disabled={busy || code.trim().length < 6}>Confirm</Button>
        </form>
      )}
    </section>
  );
};

export default OwnerMfaEnrol;
