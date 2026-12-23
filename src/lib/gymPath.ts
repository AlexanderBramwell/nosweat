// One helper for gym links and redirects.
// On /gym/:slug the path stays inside that gym.
// On a custom domain, or with no gym, the path is left as given.

export function gymAwarePath(
  path: string,
  tenantSlug: string | null | undefined,
  isCustomDomain: boolean,
): string {
  if (!tenantSlug || isCustomDomain) return path;
  const cleanPath = path === '/' ? '' : path;
  return `/gym/${tenantSlug}${cleanPath}`;
}

/** Gym home with the sign-in form open, remembering the signed-in page to return to. */
export function gymSignInRedirect(
  homePath: string,
  returnPath: string,
): string {
  const params = new URLSearchParams({ signin: '1', next: returnPath });
  return `${homePath}?${params.toString()}`;
}

/** Only a path on this gym, never another host. */
export function safeGymReturnPath(
  next: string | null | undefined,
  tenantSlug: string | null | undefined,
  isCustomDomain: boolean,
): string | null {
  if (!next || !next.startsWith('/') || next.startsWith('//') || next.includes('://')) {
    return null;
  }
  if (!tenantSlug || isCustomDomain) return next;
  const root = `/gym/${tenantSlug}`;
  if (next === root || next.startsWith(`${root}/`)) return next;
  return null;
}
