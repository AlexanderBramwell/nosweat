import type { GymScheduleEntry } from '../types/tenant';

export const SCHEDULE_DAYS = [
  'monday',
  'tuesday',
  'wednesday',
  'thursday',
  'friday',
  'saturday',
  'sunday',
] as const;

export type ScheduleDay = (typeof SCHEDULE_DAYS)[number];

export const SCHEDULE_DAY_LABELS: Record<ScheduleDay, string> = {
  monday: 'Monday',
  tuesday: 'Tuesday',
  wednesday: 'Wednesday',
  thursday: 'Thursday',
  friday: 'Friday',
  saturday: 'Saturday',
  sunday: 'Sunday',
};

export interface ClassDraft {
  id: string | null;
  class_name: string;
  day_of_week: ScheduleDay;
  start_time: string;
  end_time: string;
  max_capacity: string;
  coach_id: string;
}

export function emptyClassDraft(day: ScheduleDay = 'monday'): ClassDraft {
  return {
    id: null,
    class_name: '',
    day_of_week: day,
    start_time: '06:00',
    end_time: '07:00',
    max_capacity: '16',
    coach_id: '',
  };
}

export function timeInputValue(value: string | null | undefined): string {
  if (!value) return '';
  return value.trim().slice(0, 5);
}

export function draftFromEntry(entry: GymScheduleEntry): ClassDraft {
  return {
    id: entry.id,
    class_name: entry.class_name,
    day_of_week: entry.day_of_week,
    start_time: timeInputValue(entry.start_time) || '06:00',
    end_time: timeInputValue(entry.end_time),
    max_capacity: String(entry.max_capacity ?? 16),
    coach_id: entry.coach_id ?? '',
  };
}

export function validateClassDraft(draft: ClassDraft): string | null {
  if (!draft.class_name.trim()) return 'Enter a class name.';
  if (!SCHEDULE_DAYS.includes(draft.day_of_week)) return 'Choose a day of the week.';
  if (!/^\d{2}:\d{2}$/.test(draft.start_time)) return 'Enter a start time.';
  if (draft.end_time && !/^\d{2}:\d{2}$/.test(draft.end_time)) return 'Enter a valid end time.';
  if (draft.end_time && draft.end_time <= draft.start_time) {
    return 'The end time must be after the start time.';
  }
  const capacity = Number(draft.max_capacity);
  if (!Number.isInteger(capacity) || capacity < 1) return 'Capacity must be a whole number of at least 1.';
  return null;
}

export function classWritePayload(draft: ClassDraft, gymId: string) {
  return {
    gym_id: gymId,
    class_name: draft.class_name.trim(),
    day_of_week: draft.day_of_week,
    start_time: draft.start_time,
    end_time: draft.end_time || null,
    max_capacity: Number(draft.max_capacity),
    coach_id: draft.coach_id || null,
    is_active: true,
  };
}

export function groupClassesByDay(entries: GymScheduleEntry[]): Record<ScheduleDay, GymScheduleEntry[]> {
  const grouped = Object.fromEntries(SCHEDULE_DAYS.map((day) => [day, [] as GymScheduleEntry[]])) as Record<
    ScheduleDay,
    GymScheduleEntry[]
  >;
  for (const entry of entries) {
    grouped[entry.day_of_week]?.push(entry);
  }
  for (const day of SCHEDULE_DAYS) {
    grouped[day].sort((a, b) => a.start_time.localeCompare(b.start_time));
  }
  return grouped;
}
