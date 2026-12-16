/** Show a class start as 24-hour HH:MM, for example 06:00. */
export function formatDayPassTime(time: string): string {
  const trimmed = time.trim();
  const clock = trimmed.match(/^(\d{1,2}):(\d{2})(?::\d{2})?(?:\s*([ap]m))?$/i);
  if (!clock) return trimmed;

  let hour = Number(clock[1]);
  const minute = clock[2];
  const period = clock[3]?.toLowerCase();
  if (period === 'pm' && hour < 12) hour += 12;
  if (period === 'am' && hour === 12) hour = 0;
  if (!Number.isInteger(hour) || hour < 0 || hour > 23) return trimmed;

  return `${String(hour).padStart(2, '0')}:${minute}`;
}

/** A class that has already started today is not offered. Later today and later days stay. */
export function isPastClassToday(day: Date, time: string, now: Date = new Date()): boolean {
  const classDay = new Date(day.getFullYear(), day.getMonth(), day.getDate());
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  if (classDay.getTime() !== today.getTime()) return false;

  const formatted = formatDayPassTime(time);
  const match = formatted.match(/^(\d{2}):(\d{2})$/);
  if (!match) return false;

  const start = new Date(now);
  start.setHours(Number(match[1]), Number(match[2]), 0, 0);
  return start.getTime() < now.getTime();
}
