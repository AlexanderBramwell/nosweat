import type { VercelRequest, VercelResponse } from '@vercel/node';
import { supabase } from '../../supabase.js';
import { verifyAuth, assertMethod } from '../../auth.js';
import { captureError } from '../../sentry.js';
import { freeSlotsForDate } from '../../serviceSlots.js';
import { serviceDurationMinutes } from '../../servicePrice.js';

function isoDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (!assertMethod(req, res, 'POST')) return;

  try {
    const user = await verifyAuth(req, res);
    if (!user) return;

    const serviceId = typeof req.body?.serviceId === 'string' ? req.body.serviceId : '';
    const month = typeof req.body?.month === 'string' ? req.body.month : '';
    if (!serviceId || !/^\d{4}-\d{2}$/.test(month)) {
      return res.status(400).json({ error: 'A service and month are required.' });
    }

    const { data: member } = await supabase
      .from('profiles')
      .select('gym_id')
      .eq('id', user.id)
      .maybeSingle();

    const { data: service } = await supabase
      .from('coach_services')
      .select('id, coach_id, gym_id, duration_minutes, is_active')
      .eq('id', serviceId)
      .maybeSingle();

    if (!service || !service.is_active || service.gym_id !== member?.gym_id) {
      return res.status(404).json({ error: 'Service not found' });
    }

    const [year, monthNumber] = month.split('-').map(Number);
    const start = new Date(year, monthNumber - 1, 1);
    const end = new Date(year, monthNumber, 0);
    const from = isoDate(start);
    const to = isoDate(end);

    const [{ data: hours }, { data: daysOff }, { data: busy }] = await Promise.all([
      supabase
        .from('coach_availability')
        .select('weekday, start_time, end_time')
        .eq('coach_id', service.coach_id),
      supabase
        .from('coach_days_off')
        .select('off_date')
        .eq('coach_id', service.coach_id)
        .gte('off_date', from)
        .lte('off_date', to),
      supabase
        .from('service_bookings')
        .select('booking_date, start_time, end_time, status')
        .eq('coach_id', service.coach_id)
        .gte('booking_date', from)
        .lte('booking_date', to)
        .in('status', ['pending', 'confirmed']),
    ]);

    const days = [];
    for (let day = 1; day <= end.getDate(); day += 1) {
      const date = isoDate(new Date(year, monthNumber - 1, day));
      const slots = freeSlotsForDate({
        date,
        durationMinutes: serviceDurationMinutes(service.duration_minutes),
        hours: (hours || []).map((row) => ({
          weekday: row.weekday,
          startTime: String(row.start_time).slice(0, 5),
          endTime: String(row.end_time).slice(0, 5),
        })),
        daysOff: (daysOff || []).map((row) => row.off_date),
        busy: (busy || []).map((row) => ({
          bookingDate: row.booking_date,
          startTime: String(row.start_time).slice(0, 5),
          endTime: String(row.end_time).slice(0, 5),
        })),
      });
      days.push({ date, slots });
    }

    return res.status(200).json({ days });
  } catch (error) {
    await captureError(error, { endpoint: 'payments/service-availability' });
    return res.status(500).json({ error: 'Could not load free times.' });
  }
}
