// The class a day pass is for, as the database describes it.

export interface DayPassClass {
  class_day: string;
  class_time: string;
  class_name: string;
  class_date: string;
  is_full: boolean;
  already_booked: boolean;
}

/** Why this day pass cannot be sold, or null when it can. Checked before any payment. */
export function dayPassRefusal(booked: DayPassClass | null, now: Date = new Date()): string | null {
  if (!booked) return 'That class is not on the timetable. Go back and choose another.';
  if (new Date(booked.class_date).getTime() <= now.getTime()) {
    return 'That class has already started. Go back and choose another.';
  }
  if (booked.already_booked) return 'You are already booked into that class.';
  if (booked.is_full) return 'That class is full. Go back and choose another.';
  return null;
}
