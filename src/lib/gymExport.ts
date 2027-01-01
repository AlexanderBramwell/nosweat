// Owner CSV export for one gym. The table list matches the gym-owned tables
// in docs/personal-data-map.md. Sign-in accounts and tables that are not tied
// to one gym stay out of the export.

export const EXPORT_TABLES = [
  { table: 'gyms', label: 'Gym Info', idColumn: 'id' },
  { table: 'gym_branding', label: 'Branding', idColumn: 'gym_id' },
  { table: 'gym_features', label: 'Features', idColumn: 'gym_id' },
  { table: 'gym_programs', label: 'Programs', idColumn: 'gym_id' },
  { table: 'gym_schedule', label: 'Schedule', idColumn: 'gym_id' },
  { table: 'gym_stats', label: 'Stats', idColumn: 'gym_id' },
  { table: 'gym_memberships', label: 'Memberships', idColumn: 'gym_id' },
  { table: 'gym_feature_billing', label: 'Feature Billing', idColumn: 'gym_id' },
  { table: 'gym_promo_codes', label: 'Promo Codes', idColumn: 'gym_id' },
  { table: 'profiles', label: 'Members', idColumn: 'gym_id' },
  { table: 'bookings', label: 'Bookings', idColumn: 'gym_id' },
  { table: 'workout_bookings', label: 'Workout Bookings', idColumn: 'gym_id' },
  { table: 'workouts', label: 'Workouts', idColumn: 'gym_id' },
  { table: 'payments', label: 'Payments', idColumn: 'gym_id' },
  { table: 'trial_memberships', label: 'Trial Memberships', idColumn: 'gym_id' },
  { table: 'coach_services', label: 'Coach Services', idColumn: 'gym_id' },
  { table: 'coach_availability', label: 'Provider Hours', idColumn: 'gym_id' },
  { table: 'coach_days_off', label: 'Provider Days Off', idColumn: 'gym_id' },
  { table: 'provider_payouts', label: 'Provider Payouts', idColumn: 'gym_id' },
  { table: 'service_bookings', label: 'Service Bookings', idColumn: 'gym_id' },
  { table: 'stripe_customers', label: 'Stripe Customers', idColumn: 'gym_id' },
  { table: 'member_subscriptions', label: 'Member Subscriptions', idColumn: 'gym_id' },
] as const;

export const TABLES_NOT_IN_GYM_EXPORT = [
  'auth.users',
  'feature_votes',
  'rate_limits',
  'stripe_webhook_events',
] as const;

export function gymExportFilter(
  table: (typeof EXPORT_TABLES)[number]['table'],
  gymId: string,
): { column: 'id' | 'gym_id'; value: string } {
  const entry = EXPORT_TABLES.find((item) => item.table === table);
  return {
    column: entry?.idColumn ?? 'gym_id',
    value: gymId,
  };
}

export function rowsForGym(
  table: (typeof EXPORT_TABLES)[number]['table'],
  rows: Record<string, unknown>[],
  gymId: string,
): Record<string, unknown>[] {
  const { column } = gymExportFilter(table, gymId);
  return rows.filter((row) => row[column] === gymId);
}

export function escapeCSVField(value: unknown): string {
  if (value === null || value === undefined) return '';
  let str = typeof value === 'object' ? JSON.stringify(value) : String(value);
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (str.includes(',') || str.includes('"') || str.includes('\n') || str.includes('\r') || str.startsWith("'")) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function convertToCSV(rows: Record<string, unknown>[]): string {
  if (rows.length === 0) return '';
  const headers = Object.keys(rows[0]);
  const headerLine = headers.map(escapeCSVField).join(',');
  const dataLines = rows.map((row) =>
    headers.map((header) => escapeCSVField(row[header])).join(','),
  );
  return [headerLine, ...dataLines].join('\n');
}
