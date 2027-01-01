import { supabase } from '../lib/supabase';
import { classWritePayload, type ClassDraft } from '../lib/classSchedule';
import type { GymScheduleEntry } from '../types/tenant';

export interface ScheduleCoach {
  id: string;
  full_name: string | null;
}

export const scheduleService = {
  async listClasses(gymId: string): Promise<GymScheduleEntry[]> {
    const { data, error } = await supabase
      .from('gym_schedule')
      .select('*')
      .eq('gym_id', gymId)
      .eq('is_active', true)
      .order('start_time');

    if (error) throw error;
    return (data ?? []) as GymScheduleEntry[];
  },

  async listCoaches(gymId: string): Promise<ScheduleCoach[]> {
    const { data, error } = await supabase
      .from('profiles')
      .select('id, full_name')
      .eq('gym_id', gymId)
      .in('role', ['coach', 'admin', 'staff'])
      .order('full_name');

    if (error) throw error;
    return (data ?? []) as ScheduleCoach[];
  },

  async saveClass(gymId: string, draft: ClassDraft): Promise<GymScheduleEntry> {
    const payload = classWritePayload(draft, gymId);
    const query = draft.id
      ? supabase.from('gym_schedule').update(payload).eq('id', draft.id).eq('gym_id', gymId)
      : supabase.from('gym_schedule').insert(payload);

    const { data, error } = await query.select('*').single();
    if (error) throw error;
    return data as GymScheduleEntry;
  },

  async deleteClass(gymId: string, classId: string): Promise<void> {
    const { error } = await supabase
      .from('gym_schedule')
      .delete()
      .eq('id', classId)
      .eq('gym_id', gymId);

    if (error) throw error;
  },
};
