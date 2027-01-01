import { supabase } from '../lib/supabase';

export interface WeeklyHours {
  id: string;
  weekday: number;
  startTime: string;
  endTime: string;
}

export interface DayOff {
  id: string;
  offDate: string;
}

async function gymIdForProvider(coachId: string): Promise<string> {
  const { data, error } = await supabase
    .from('profiles')
    .select('gym_id')
    .eq('id', coachId)
    .maybeSingle();
  if (error || !data?.gym_id) throw new Error('This provider is not attached to a gym.');
  return data.gym_id;
}

export const WEEKDAY_LABELS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export const availabilityService = {
  async getWeeklyHours(coachId: string): Promise<WeeklyHours[]> {
    const { data, error } = await supabase
      .from('coach_availability')
      .select('id, weekday, start_time, end_time')
      .eq('coach_id', coachId)
      .order('weekday')
      .order('start_time');
    if (error) throw error;
    return (data || []).map((row) => ({
      id: row.id,
      weekday: row.weekday,
      startTime: String(row.start_time).slice(0, 5),
      endTime: String(row.end_time).slice(0, 5),
    }));
  },

  async saveDayHours(coachId: string, weekday: number, startTime: string, endTime: string): Promise<void> {
    const gymId = await gymIdForProvider(coachId);
    const { error: deleteError } = await supabase
      .from('coach_availability')
      .delete()
      .eq('coach_id', coachId)
      .eq('weekday', weekday);
    if (deleteError) throw deleteError;
    if (!startTime || !endTime) return;
    const { error } = await supabase.from('coach_availability').insert({
      gym_id: gymId,
      coach_id: coachId,
      weekday,
      start_time: startTime,
      end_time: endTime,
    });
    if (error) throw error;
  },

  async getDaysOff(coachId: string): Promise<DayOff[]> {
    const { data, error } = await supabase
      .from('coach_days_off')
      .select('id, off_date')
      .eq('coach_id', coachId)
      .order('off_date');
    if (error) throw error;
    return (data || []).map((row) => ({ id: row.id, offDate: row.off_date }));
  },

  async addDayOff(coachId: string, offDate: string): Promise<void> {
    const gymId = await gymIdForProvider(coachId);
    const { error } = await supabase.from('coach_days_off').upsert({
      gym_id: gymId,
      coach_id: coachId,
      off_date: offDate,
    }, { onConflict: 'coach_id,off_date' });
    if (error) throw error;
  },

  async removeDayOff(id: string): Promise<void> {
    const { error } = await supabase.from('coach_days_off').delete().eq('id', id);
    if (error) throw error;
  },
};
