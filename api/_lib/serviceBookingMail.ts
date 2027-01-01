import { Resend } from 'resend';
import { supabase } from './supabase.js';

export type ServiceMailKind = 'held' | 'confirmed' | 'cancelled' | 'refunded';

const SUBJECT: Record<ServiceMailKind, string> = {
  held: 'Service booking held',
  confirmed: 'Service booking confirmed',
  cancelled: 'Service booking cancelled',
  refunded: 'Service booking refunded',
};

function resendClient(): Resend | null {
  const key = process.env.RESEND_API_KEY?.trim();
  if (!key) return null;
  return new Resend(key);
}

async function accountEmail(userId: string): Promise<string | null> {
  const { data } = await supabase
    .from('profiles')
    .select('email, full_name')
    .eq('id', userId)
    .maybeSingle();
  const email = data?.email?.trim();
  return email || null;
}

export async function sendServiceBookingMail(
  kind: ServiceMailKind,
  booking: {
    member_id: string;
    coach_id: string;
    booking_date: string;
    start_time: string;
    end_time: string;
  },
): Promise<void> {
  const resend = resendClient();
  if (!resend) return;

  const [memberEmail, providerEmail] = await Promise.all([
    accountEmail(booking.member_id),
    accountEmail(booking.coach_id),
  ]);

  const when = `${booking.booking_date} ${String(booking.start_time).slice(0, 5)}–${String(booking.end_time).slice(0, 5)}`;
  const html = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; max-width: 560px; margin: 0 auto;">
      <h2 style="color: #1a1a2e;">${SUBJECT[kind]}</h2>
      <p style="color: #1a1a2e; line-height: 1.6;">The session is on ${when}.</p>
    </div>
  `;

  const recipients = [memberEmail, providerEmail].filter((email): email is string => Boolean(email));
  for (const to of recipients) {
    await resend.emails.send({
      from: 'No Sweat <alex@nosweat.fitness>',
      to,
      subject: SUBJECT[kind],
      html,
    });
  }
}
