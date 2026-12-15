export type ProfileRole = 'member' | 'staff' | 'coach' | 'admin';

const PROFILE_ROLES: readonly ProfileRole[] = ['member', 'staff', 'coach', 'admin'];

// The role comes from the profiles row. Signup metadata is not a role.
export function roleFromProfile(role: string | null | undefined): ProfileRole {
  if (role && PROFILE_ROLES.includes(role as ProfileRole)) {
    return role as ProfileRole;
  }
  return 'member';
}
