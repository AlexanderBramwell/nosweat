// Membership checkout must return to the gym the member was on.
// On the platform that is /gym/:slug. On the gym's own verified domain
// the /gym/:slug prefix is not used. An unknown origin is not trusted.

const PLATFORM_FALLBACK = 'https://nosweat.fitness';

const PLATFORM_HOSTS = new Set([
  'localhost',
  '127.0.0.1',
  'nosweat.fitness',
  'www.nosweat.fitness',
  'nosweatfitness.vercel.app',
]);

export interface GymReturnTarget {
  slug: string;
  custom_domain?: string | null;
  custom_domain_status?: string | null;
}

function isPlatformHost(hostname: string): boolean {
  if (PLATFORM_HOSTS.has(hostname)) return true;
  if (hostname.endsWith('.vercel.app')) return true;
  if (hostname.endsWith('.localhost')) return true;
  return false;
}

function parsedOrigin(originHeader: string | undefined): URL | null {
  if (!originHeader) return null;
  try {
    const url = new URL(originHeader);
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return null;
    return url;
  } catch {
    return null;
  }
}

export function membershipReturnUrls(
  originHeader: string | undefined,
  gym: GymReturnTarget,
): { successUrl: string; cancelUrl: string } {
  const origin = parsedOrigin(originHeader);
  const host = origin?.hostname.toLowerCase() ?? '';
  const domain = (gym.custom_domain ?? '').trim().toLowerCase();
  const onOwnDomain = gym.custom_domain_status === 'verified' && domain.length > 0 && host === domain;

  const base = onOwnDomain
    ? `https://${domain}`
    : origin && isPlatformHost(host)
      ? origin.origin
      : PLATFORM_FALLBACK;

  const path = onOwnDomain
    ? '/dashboard'
    : `/gym/${encodeURIComponent(gym.slug)}/dashboard`;

  return {
    successUrl: `${base}${path}?subscription=success`,
    cancelUrl: `${base}${path}?subscription=cancelled`,
  };
}
