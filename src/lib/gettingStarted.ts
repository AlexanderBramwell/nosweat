import type { GymBranding, GymScheduleEntry } from '../types/tenant';

/** Starter theme written when a gym is created. Not an owner action. */
export const STARTER_BRAND_COLOURS = {
  color_bg: '#181820',
  color_bg_light: '#2a2a38',
  color_bg_dark: '#0f0f14',
  color_surface: '#23232e',
  color_accent: '#ff4f1f',
  color_accent2: '#ff1f4f',
  color_secondary: '#00d4ff',
  color_secondary2: '#00ff88',
  color_specialty: '#9d4edd',
  color_text: '#ffffff',
  color_muted: '#888888',
  color_header: '#ffffff',
  color_footer: '#ffffff',
} as const;

/** Starter timetable written when a gym is created. Not an owner action. */
export const STARTER_SCHEDULE: ReadonlyArray<
  Pick<GymScheduleEntry, 'day_of_week' | 'start_time' | 'class_name' | 'max_capacity'>
> = [
  ...(['monday', 'tuesday', 'wednesday', 'thursday', 'friday'] as const).flatMap((day) => [
    { day_of_week: day, start_time: '06:00', class_name: 'Group Training', max_capacity: 16 },
    { day_of_week: day, start_time: '07:00', class_name: 'Group Training', max_capacity: 16 },
    { day_of_week: day, start_time: '09:30', class_name: 'Group Training', max_capacity: 16 },
    { day_of_week: day, start_time: '16:30', class_name: 'Group Training', max_capacity: 16 },
  ]),
  { day_of_week: 'saturday', start_time: '08:00', class_name: 'Group Training', max_capacity: 16 },
  { day_of_week: 'saturday', start_time: '09:00', class_name: 'Group Training', max_capacity: 16 },
  { day_of_week: 'saturday', start_time: '10:00', class_name: 'Open Gym', max_capacity: 16 },
];

const BRAND_COLOUR_FIELDS = Object.keys(STARTER_BRAND_COLOURS) as Array<keyof typeof STARTER_BRAND_COLOURS>;

function normaliseHex(value: string): string {
  return value.trim().toLowerCase();
}

function normaliseTime(value: string): string {
  return value.trim().slice(0, 5);
}

function scheduleKey(
  entry: Pick<GymScheduleEntry, 'day_of_week' | 'start_time' | 'class_name' | 'max_capacity'>,
): string {
  return `${entry.day_of_week}|${normaliseTime(entry.start_time)}|${entry.class_name}|${entry.max_capacity}`;
}

/** True when the owner has changed a brand colour from the starter theme. */
export function brandColoursCustomised(
  branding: Pick<GymBranding, keyof typeof STARTER_BRAND_COLOURS>,
): boolean {
  return BRAND_COLOUR_FIELDS.some(
    (field) => normaliseHex(branding[field]) !== normaliseHex(STARTER_BRAND_COLOURS[field]),
  );
}

/**
 * True when the gym has classes the owner added or changed.
 * The onboarding starter timetable does not count.
 */
export function ownerHasSetSchedule(
  entries: Array<Pick<GymScheduleEntry, 'day_of_week' | 'start_time' | 'class_name' | 'max_capacity'>>,
): boolean {
  if (entries.length === 0) return false;
  if (entries.length !== STARTER_SCHEDULE.length) return true;

  const current = entries.map(scheduleKey).sort();
  const starter = STARTER_SCHEDULE.map(scheduleKey).sort();
  return current.some((key, index) => key !== starter[index]);
}
