export const ADMIN_TABS = ['members', 'schedule', 'memberships', 'payments', 'settings', 'billing', 'data'] as const;
export type AdminTab = (typeof ADMIN_TABS)[number];

export function adminTabFromSearch(value: string | null | undefined): AdminTab {
  return ADMIN_TABS.includes(value as AdminTab) ? (value as AdminTab) : 'members';
}

/** Keep the chosen owner tab in the query so a remount after save stays put. */
export function adminTabSearchParams(current: URLSearchParams, tab: AdminTab): URLSearchParams {
  const next = new URLSearchParams(current);
  if (tab === 'members') next.delete('tab');
  else next.set('tab', tab);
  next.delete('add');
  return next;
}
