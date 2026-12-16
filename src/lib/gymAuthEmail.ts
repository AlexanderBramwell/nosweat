// Gym-branded wording for sign-up and password-reset email.
// Nothing here sends mail. Delivery stays off until a hosted project
// and a Resend key exist (step S.18).

export type GymAuthEmailKind = 'signup' | 'reset';

export interface GymAuthEmail {
  subject: string;
  text: string;
  html: string;
}

function gymLabel(name: string): string {
  const trimmed = name.trim();
  return trimmed || 'your gym';
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function safeHttpUrl(url: string): string | null {
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

export function gymAuthEmail(input: {
  kind: GymAuthEmailKind;
  gymName: string;
  actionUrl: string;
}): GymAuthEmail {
  const gym = gymLabel(input.gymName);
  const action = safeHttpUrl(input.actionUrl);
  const isReset = input.kind === 'reset';
  const subject = isReset
    ? `Reset your password for ${gym}`
    : `Confirm your email for ${gym}`;
  const lead = isReset
    ? `Use this link to reset your password for ${gym}.`
    : `Use this link to confirm your email for ${gym}.`;
  const text = action
    ? `${lead}\n\n${action}\n\nIf you did not ask for this, you can ignore this email.`
    : `${lead}\n\nIf you did not ask for this, you can ignore this email.`;
  const link = action
    ? `<p><a href="${escapeHtml(action)}">${escapeHtml(action)}</a></p>`
    : '';
  const html = `<p>${escapeHtml(lead)}</p>${link}<p>If you did not ask for this, you can ignore this email.</p>`;
  return { subject, text, html };
}
