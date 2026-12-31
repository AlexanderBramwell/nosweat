import { randomInt } from 'node:crypto';

export type InviteDecision =
  | { ok: true; gymId: string }
  | { ok: false; status: 400 | 403; error: string };

/** An owner may invite a coach only to a gym they own. */
export function decideCoachInvite(input: {
  ownedGymIds: string[];
  requestedGymId?: string | null;
  role?: string | null;
}): InviteDecision {
  if (input.role && input.role !== 'coach') {
    return {
      ok: false,
      status: 400,
      error: 'An owner can invite a coach to their own gym.',
    };
  }

  const owned = input.ownedGymIds.filter((id) => id.length > 0);
  if (input.requestedGymId) {
    if (!owned.includes(input.requestedGymId)) {
      return {
        ok: false,
        status: 403,
        error: 'You can only invite a coach to a gym you own.',
      };
    }
    return { ok: true, gymId: input.requestedGymId };
  }

  if (owned.length === 1) return { ok: true, gymId: owned[0] };
  return {
    ok: false,
    status: 403,
    error: 'You can only invite a coach to a gym you own.',
  };
}

export function temporaryPassword(): string {
  const upper = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  const lower = 'abcdefghijkmnopqrstuvwxyz';
  const digits = '23456789';
  const symbols = '!@#$%^&*';
  const all = upper + lower + digits + symbols;
  const chars = [
    upper[randomInt(upper.length)],
    lower[randomInt(lower.length)],
    digits[randomInt(digits.length)],
    symbols[randomInt(symbols.length)],
  ];
  while (chars.length < 16) chars.push(all[randomInt(all.length)]);
  for (let i = chars.length - 1; i > 0; i -= 1) {
    const j = randomInt(i + 1);
    const swap = chars[i];
    chars[i] = chars[j];
    chars[j] = swap;
  }
  return chars.join('');
}

export function inviteResetUrl(href: string | undefined, gymSlug: string): string {
  const fallback = `https://nosweat.fitness/gym/${gymSlug}/reset-password`;
  let url: URL;
  try {
    url = new URL(href || '');
  } catch {
    return fallback;
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return fallback;
  const host = url.hostname.toLowerCase();
  const platform =
    host === 'localhost' ||
    host === '127.0.0.1' ||
    host.endsWith('.localhost') ||
    host === 'nosweat.fitness' ||
    host === 'www.nosweat.fitness' ||
    host === 'nosweatfitness.vercel.app' ||
    host.endsWith('.vercel.app');
  const subdomain = /^[a-z0-9-]+\.nosweat\.fitness$/.test(host) && host !== 'www.nosweat.fitness';
  if (subdomain) return `${url.origin}/reset-password`;
  if (platform) return `${url.origin}/gym/${gymSlug}/reset-password`;
  return fallback;
}

export function safeCoachLabel(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim().toLowerCase();
  return /^[a-z0-9-]{1,40}$/.test(trimmed) ? trimmed : null;
}
