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
   * Who is booked into these classes, in booking order. The database function
   * answers only a coach or the owner, and only for their own gym.
   */
  async getRoster(classIds: string[]): Promise<RosterEntry[]> {
    if (classIds.length === 0) return [];

    const { data, error } = await supabase.rpc('class_roster', { p_class_ids: classIds });
    if (error) throw error;

    return (data ?? []).map((row: {
      booking_id: string;
      class_id: string;
      full_name: string | null;
      booking_type: RosterEntry['bookingType'];
      attended: boolean | null;
    }) => ({
      bookingId: row.booking_id,
      classId: row.class_id,
      name: row.full_name || 'Name not given',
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
