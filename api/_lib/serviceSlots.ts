import { timesOverlap } from './serviceBookingHold.js';
import { endTimeFromStart, serviceDurationMinutes } from './servicePrice.js';

export interface HourWindow {
  weekday: number;
  startTime: string;
  endTime: string;
}

export interface BusySlot {
  bookingDate: string;
  startTime: string;
  endTime: string;
}

function minutesOf(time: string): number {
  const [hours, minutes] = time.split(':').map(Number);
  return hours * 60 + (minutes || 0);
}

function labelOf(total: number): string {
  const hours = Math.floor(total / 60);
  const minutes = total % 60;
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
}

export function freeSlotsForDate(input: {
  date: string;
  durationMinutes: number;
  hours: HourWindow[];
  daysOff: string[];
  busy: BusySlot[];
}): string[] {
  if (input.daysOff.includes(input.date)) return [];
  const weekday = new Date(`${input.date}T00:00:00`).getDay();
  const windows = input.hours.filter((row) => row.weekday === weekday);
  const duration = serviceDurationMinutes(input.durationMinutes);
  const slots: string[] = [];

  for (const window of windows) {
    for (let start = minutesOf(window.startTime); start + duration <= minutesOf(window.endTime); start += duration) {
      const startTime = labelOf(start);
      const endTime = endTimeFromStart(startTime, duration);
      const taken = input.busy.some(
        (row) => row.bookingDate === input.date && timesOverlap(startTime, endTime, row.startTime, row.endTime),
      );
      if (!taken) slots.push(startTime);
    }
  }

  return slots;
}
