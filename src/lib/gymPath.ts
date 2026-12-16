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
