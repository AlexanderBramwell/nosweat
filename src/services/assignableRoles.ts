/** Roles update_user_role will accept. Staff accounts can still exist; they cannot be assigned here. */
export const ASSIGNABLE_ROLES = ['member', 'coach', 'admin'] as const;
export type AssignableRole = (typeof ASSIGNABLE_ROLES)[number];

export const ASSIGNABLE_ROLE_OPTIONS: { value: AssignableRole; label: string }[] = [
  { value: 'member', label: 'Member' },
  { value: 'coach', label: 'Coach' },
  { value: 'admin', label: 'Admin' },
];

export function isAssignableRole(role: string): role is AssignableRole {
  return (ASSIGNABLE_ROLES as readonly string[]).includes(role);
}

export function roleChangeErrorMessage(): string {
  return 'That role could not be changed. Choose member, coach or admin.';
}
