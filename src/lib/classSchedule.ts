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

// Convert a 'HH:MM:SS' time string into a friendly '6:00 AM' label.
export function formatClassTime(time: string): string {
  const [hourStr, minuteStr] = time.split(':');
  const hour = Number(hourStr);
  const minute = Number(minuteStr);
  const period = hour >= 12 ? 'PM' : 'AM';
  const hour12 = hour % 12 === 0 ? 12 : hour % 12;
  return `${hour12}:${String(minute).padStart(2, '0')} ${period}`;
}

export interface DatedClass {
  classId: string;
  time: string;
  className: string;
  maxCapacity: number;
  classDateISO: string;
}

/**
 * A weekly slot has no date of its own, so each date gets an id of
 * `<slot id>__<year>-<month>-<day>`. Members and day pass visitors book that id,
 * coaches read it back and the database checks it, so always build it here.
 */
export function datedClassId(slotId: string, date: Date): string {
  return `${slotId}__${date.getFullYear()}-${date.getMonth() + 1}-${date.getDate()}`;
}

/** The classes that run on one date. */
export function classesOnDate(schedule: GymScheduleEntry[], date: Date): DatedClass[] {
  const day = SCHEDULE_DAYS[(date.getDay() + 6) % 7];

  return schedule
    .filter((slot) => slot.is_active && slot.day_of_week === day)
    .sort((a, b) => a.start_time.localeCompare(b.start_time))
    .map((slot) => {
      const [hour, minute] = slot.start_time.split(':').map(Number);
      const startsAt = new Date(date);
      startsAt.setHours(hour, minute, 0, 0);
      return {
        classId: datedClassId(slot.id, date),
        time: formatClassTime(slot.start_time),
        className: slot.class_name,
        maxCapacity: slot.max_capacity,
        classDateISO: startsAt.toISOString(),
      };
    });
}
