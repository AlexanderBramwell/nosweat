import { supabase } from '../lib/supabase';
import { authFetch } from '../lib/auth';
import { type AssignableRole } from './assignableRoles';

export type { AssignableRole } from './assignableRoles';
export {
  ASSIGNABLE_ROLES,
  ASSIGNABLE_ROLE_OPTIONS,
  isAssignableRole,
  roleChangeErrorMessage,
} from './assignableRoles';

export type UserRole = 'member' | 'staff' | 'coach' | 'admin';

export interface UserProfile {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  membershipType?: string;
  joinDate: string;
  phone?: string;
  coachId?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface InviteUserData {
  email: string;
  name: string;
  role: AssignableRole;
  gymId?: string;
  coachId?: string;
  sendEmail?: boolean;
}

export interface UpdateUserRoleData {
  userId: string;
  role: AssignableRole;
  coachId?: string;
}

class UserManagementService {
  /**
   * Get all users (admin only)
   */
  async getAllUsers(gymId?: string): Promise<UserProfile[]> {
    if (!gymId) return [];
    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .eq('gym_id', gymId)
      .order('created_at', { ascending: false });

    if (error) {
      console.error('Error fetching users:', error);
      throw new Error(`Failed to fetch users: ${error.message}`);
    }

    return (data || []).map(profile => ({
      id: profile.id,
      email: profile.email,
      name: profile.full_name,
      role: profile.role || 'member',
      membershipType: profile.membership_type,
      joinDate: profile.join_date || profile.created_at,
      phone: profile.phone,
      coachId: profile.coach_id,
      createdAt: profile.created_at,
      updatedAt: profile.updated_at,
    }));
  }

  /**
   * Get users by role (admin only)
   */
  async getUsersByRole(role: 'member' | 'coach' | 'admin', gymId?: string): Promise<UserProfile[]> {
    if (!gymId) return [];
    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .eq('gym_id', gymId)
      .eq('role', role)
      .order('full_name', { ascending: true });

    if (error) {
      console.error('Error fetching users by role:', error);
      throw new Error(`Failed to fetch ${role}s: ${error.message}`);
    }

    return (data || []).map(profile => ({
      id: profile.id,
      email: profile.email,
      name: profile.full_name,
      role: profile.role || 'member',
      membershipType: profile.membership_type,
      joinDate: profile.join_date || profile.created_at,
      phone: profile.phone,
      coachId: profile.coach_id,
      createdAt: profile.created_at,
      updatedAt: profile.updated_at,
    }));
  }

  /**
   * Invite a coach to the owner's gym. The server holds the service key.
   */
  async inviteUser(userData: InviteUserData): Promise<{ success: boolean; userId?: string; emailSent?: boolean; error?: string }> {
    try {
      const data = await authFetch<{ userId: string; emailSent: boolean }>('/api/users/invite', {
        email: userData.email,
        name: userData.name,
        role: userData.role,
        gymId: userData.gymId,
        coachId: userData.coachId || undefined,
        sendEmail: userData.sendEmail !== false,
        pageUrl: window.location.href,
      });
      return { success: true, userId: data.userId, emailSent: data.emailSent };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to invite coach',
      };
    }
  }

  /**
   * Update a user's role (admin only)
   */
  async updateUserRole(updateData: UpdateUserRoleData): Promise<void> {
    const { error } = await supabase.rpc('update_user_role', {
      target_user_id: updateData.userId,
      new_role: updateData.role,
      new_coach_id: updateData.coachId || null,
    });

    if (error) {
      console.error('Error updating user role:', error);
      throw new Error(`Failed to update user role: ${error.message}`);
    }
  }

  /**
   * Delete a user (admin only)
   * This uses the database function which handles the deletion with proper RLS
   */
  async deleteUser(userId: string, gymId?: string): Promise<void> {
    if (!gymId) {
      throw new Error('You can only delete people in your own gym.');
    }
    await authFetch('/api/users/delete', { userId, gymId });
  }

  /**
   * Get user details by ID (admin only)
   */
  async getUserById(userId: string): Promise<UserProfile | null> {
    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', userId)
      .single();

    if (error) {
      console.error('Error fetching user:', error);
      return null;
    }

    if (!data) return null;

    return {
      id: data.id,
      email: data.email,
      name: data.full_name,
      role: data.role || 'member',
      membershipType: data.membership_type,
      joinDate: data.join_date || data.created_at,
      phone: data.phone,
      coachId: data.coach_id,
      createdAt: data.created_at,
      updatedAt: data.updated_at,
    };
  }
}

export const userManagementService = new UserManagementService();
