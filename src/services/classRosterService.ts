import { supabase } from '../lib/supabase';

export interface RosterEntry {
  bookingId: string;
  classId: string;
  name: string;
  bookingType: 'membership' | 'trial' | 'day-pass';
  /** True if they turned up, false if they did not, null if not marked. */
  attended: boolean | null;
}

export const classRosterService = {
  /**
   * Who is booked into these classes, in booking order. Row-level security
   * limits the names to coaches and the owner, in their own gym.
   */
  async getRoster(gymId: string, classIds: string[]): Promise<RosterEntry[]> {
    if (classIds.length === 0) return [];

    const { data: bookings, error } = await supabase
      .from('bookings')
      .select('id, class_id, user_id, booking_type, attended')
      .eq('gym_id', gymId)
      .in('class_id', classIds)
      .in('status', ['pending', 'confirmed'])
      .order('booked_at', { ascending: true });
    if (error) throw error;
    if (!bookings?.length) return [];

    // user_id points at auth.users, not profiles, so the names cannot be
    // embedded in the query above.
    const { data: people, error: peopleError } = await supabase
      .from('profiles')
      .select('id, full_name')
      .in('id', [...new Set(bookings.map((row) => row.user_id))]);
    if (peopleError) throw peopleError;

    const names = new Map((people ?? []).map((person) => [person.id, person.full_name]));
    return bookings.map((row) => ({
      bookingId: row.id,
      classId: row.class_id,
      name: names.get(row.user_id) || 'Name not given',
      bookingType: row.booking_type,
      attended: row.attended,
    }));
  },

  /** Record whether someone turned up. Null clears the mark. */
  async markAttendance(bookingId: string, attended: boolean | null): Promise<void> {
    const { error } = await supabase.rpc('mark_class_attendance', {
      p_booking_id: bookingId,
      p_attended: attended,
    });
    if (error) throw error;
  },
};
