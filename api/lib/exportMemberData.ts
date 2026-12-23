/** Tables that can hold a signed-in person's own rows. Gym-wide tables are left out. */
export const MEMBER_EXPORT_SOURCES = [
  { key: 'profile', table: 'profiles', columns: ['id'] },
  { key: 'bookings', table: 'bookings', columns: ['user_id'] },
  { key: 'workout_bookings', table: 'workout_bookings', columns: ['user_id'] },
  { key: 'service_bookings', table: 'service_bookings', columns: ['member_id', 'coach_id'] },
  { key: 'trial_memberships', table: 'trial_memberships', columns: ['user_id'] },
  { key: 'payments', table: 'payments', columns: ['user_id'] },
  { key: 'stripe_customers', table: 'stripe_customers', columns: ['user_id'] },
  { key: 'member_subscriptions', table: 'member_subscriptions', columns: ['user_id'] },
  { key: 'coach_services', table: 'coach_services', columns: ['coach_id'] },
  { key: 'workouts', table: 'workouts', columns: ['created_by', 'updated_by'] },
  { key: 'gym_schedule', table: 'gym_schedule', columns: ['coach_id'] },
  { key: 'feature_votes', table: 'feature_votes', columns: ['user_id'] },
] as const;

export type MemberExport = {
  exported_at: string;
  user_id: string;
  email: string | null;
  profile: Record<string, unknown> | null;
  bookings: Record<string, unknown>[];
  workout_bookings: Record<string, unknown>[];
  service_bookings: Record<string, unknown>[];
  trial_memberships: Record<string, unknown>[];
  payments: Record<string, unknown>[];
  stripe_customers: Record<string, unknown>[];
  member_subscriptions: Record<string, unknown>[];
  coach_services: Record<string, unknown>[];
  workouts: Record<string, unknown>[];
  gym_schedule: Record<string, unknown>[];
  feature_votes: Record<string, unknown>[];
};

function rowBelongsToUser(
  row: Record<string, unknown>,
  userId: string,
  columns: readonly string[],
): boolean {
  return columns.some((column) => row[column] === userId);
}

/** Keep only rows that belong to this user. A requested id from the client is never used. */
export function onlyOwnRows(
  userId: string,
  rows: Record<string, unknown>[] | null | undefined,
  columns: readonly string[],
): Record<string, unknown>[] {
  return (rows || []).filter((row) => rowBelongsToUser(row, userId, columns));
}

export function buildMemberExport(input: {
  userId: string;
  email: string | null;
  exportedAt?: string;
  tables: Partial<Record<(typeof MEMBER_EXPORT_SOURCES)[number]['key'], Record<string, unknown>[]>>;
}): MemberExport {
  const own = (key: (typeof MEMBER_EXPORT_SOURCES)[number]['key']) => {
    const source = MEMBER_EXPORT_SOURCES.find((item) => item.key === key);
    return onlyOwnRows(input.userId, input.tables[key], source?.columns || ['user_id']);
  };

  const profiles = own('profile');

  return {
    exported_at: input.exportedAt || new Date().toISOString(),
    user_id: input.userId,
    email: input.email,
    profile: profiles[0] || null,
    bookings: own('bookings'),
    workout_bookings: own('workout_bookings'),
    service_bookings: own('service_bookings'),
    trial_memberships: own('trial_memberships'),
    payments: own('payments'),
    stripe_customers: own('stripe_customers'),
    member_subscriptions: own('member_subscriptions'),
    coach_services: own('coach_services'),
    workouts: own('workouts'),
    gym_schedule: own('gym_schedule'),
    feature_votes: own('feature_votes'),
  };
}

/** The export always uses the signed-in user. A body or query id is ignored. */
export function exportUserId(sessionUserId: string, _requestedUserId?: unknown): string {
  return sessionUserId;
}
