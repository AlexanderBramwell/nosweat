// MFA is optional until an owner enrols an authenticator app.
// Requiring it for every owner is Alex's decision before the trial.

export interface TotpFactor {
  id: string;
  status: string;
}

export function secondFactorRequired(input: {
  factors: { totp?: TotpFactor[] } | null;
  currentLevel: string | null;
  listFailed: boolean;
}): { required: boolean; factorId: string | null } {
  if (input.listFailed || !input.factors) {
    return { required: false, factorId: null };
  }
  const factor = input.factors.totp?.find((item) => item.status === 'verified');
  if (!factor || input.currentLevel === 'aal2') {
    return { required: false, factorId: null };
  }
  return { required: true, factorId: factor.id };
}
