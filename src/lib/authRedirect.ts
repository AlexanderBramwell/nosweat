// Auth emails may only return to a host on the allow list.
// On the platform that is /gym/:slug. On a nosweat.fitness subdomain the
// link stays on that subdomain. A custom domain is not listed here; that
// belongs to the business route, so those links use the platform instead.

export type AuthReturnPage = 'reset-password' | 'email-verified' | 'dashboard';

const PLATFORM_FALLBACK = 'https://nosweat.fitness';

function isPlatformHost(hostname: string): boolean {
  if (hostname === 'localhost' || hostname === '127.0.0.1') return true;
  if (hostname === 'nosweat.fitness' || hostname === 'www.nosweat.fitness') return true;
  if (hostname === 'nosweatfitness.vercel.app' || hostname.endsWith('.vercel.app')) return true;
  if (hostname.endsWith('.localhost')) return true;
  return false;
}

function isGymSubdomain(hostname: string): boolean {
  return /^[a-z0-9-]+\.nosweat\.fitness$/.test(hostname) && hostname !== 'www.nosweat.fitness';
}

function safeSlug(slug: string | null | undefined): string | null {
  if (!slug) return null;
  return /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) ? slug : null;
}

function slugFromPath(pathname: string): string | null {
  const match = pathname.match(/^\/gym\/([a-z0-9]+(?:-[a-z0-9]+)*)(?:\/|$)/);
  return match?.[1] ?? null;
}

export function authReturnUrl(input: {
  page: AuthReturnPage;
  href: string;
  gymSlug?: string | null;
}): string {
  let url: URL;
  try {
    url = new URL(input.href);
  } catch {
    return `${PLATFORM_FALLBACK}/${input.page}`;
  }

  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    return `${PLATFORM_FALLBACK}/${input.page}`;
  }

  const host = url.hostname.toLowerCase();
  const slug = safeSlug(input.gymSlug) ?? slugFromPath(url.pathname);

  if (isGymSubdomain(host)) {
    return `${url.origin}/${input.page}`;
  }

  const path = slug ? `/gym/${slug}/${input.page}` : `/${input.page}`;
  const origin = isPlatformHost(host) ? url.origin : PLATFORM_FALLBACK;
  return `${origin}${path}`;
}
