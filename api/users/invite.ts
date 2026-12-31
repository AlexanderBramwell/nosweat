import type { VercelRequest, VercelResponse } from '@vercel/node';
import { supabase } from '../_lib/supabase.js';
import { verifyAuth, assertMethod } from '../_lib/auth.js';
import { checkRateLimit } from '../_lib/rateLimit.js';
import { captureError } from '../_lib/sentry.js';
import {
  decideCoachInvite,
  inviteResetUrl,
  safeCoachLabel,
  temporaryPassword,
} from '../_lib/inviteCoach.js';

function cleanName(value: unknown): string {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, 80);
}

function cleanEmail(value: unknown): string {
  if (typeof value !== 'string') return '';
  return value.trim().toLowerCase();
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (!assertMethod(req, res, 'POST')) return;

  try {
    const user = await verifyAuth(req, res);
    if (!user) return;

    if (!(await checkRateLimit(`invite-coach:${user.id}`, 10, 3600))) {
      return res.status(429).json({ error: 'Too many invites. Please wait and try again.' });
    }

    const email = cleanEmail(req.body?.email);
    const name = cleanName(req.body?.name);
    const requestedGymId = typeof req.body?.gymId === 'string' ? req.body.gymId : null;
    const role = typeof req.body?.role === 'string' ? req.body.role : 'coach';
    const sendEmail = req.body?.sendEmail !== false;
    const pageUrl = typeof req.body?.pageUrl === 'string' ? req.body.pageUrl : undefined;

    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !name) {
      return res.status(400).json({ error: 'A name and email are required.' });
    }

    const { data: gyms, error: gymError } = await supabase
      .from('gyms')
      .select('id, slug')
      .eq('owner_id', user.id);

    if (gymError) {
      captureError(gymError, { handler: 'invite-coach' });
      return res.status(500).json({ error: 'Failed to invite coach' });
    }

    const decision = decideCoachInvite({
      ownedGymIds: (gyms || []).map((gym) => gym.id),
      requestedGymId,
      role,
    });
    if (decision.ok === false) {
      return res.status(decision.status).json({ error: decision.error });
    }

    const gym = (gyms || []).find((row) => row.id === decision.gymId);
    if (!gym?.slug) {
      return res.status(403).json({ error: 'You can only invite a coach to a gym you own.' });
    }

    const { data: created, error: createError } = await supabase.auth.admin.createUser({
      email,
      password: temporaryPassword(),
      email_confirm: true,
      user_metadata: { name },
    });

    if (createError || !created.user) {
      const message = createError?.message?.toLowerCase() || '';
      if (message.includes('already') || message.includes('registered')) {
        return res.status(409).json({ error: 'An account with this email already exists.' });
      }
      return res.status(400).json({ error: 'Failed to invite coach' });
    }

    const { error: profileError } = await supabase
      .from('profiles')
      .update({
        role: 'coach',
        gym_id: gym.id,
        full_name: name,
        coach_id: safeCoachLabel(req.body?.coachId),
      })
      .eq('id', created.user.id);

    if (profileError) {
      await supabase.auth.admin.deleteUser(created.user.id);
      captureError(profileError, { handler: 'invite-coach' });
      return res.status(500).json({ error: 'Failed to invite coach' });
    }

    let emailSent = false;
    if (sendEmail) {
      const { error: mailError } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: inviteResetUrl(pageUrl, gym.slug),
      });
      emailSent = !mailError;
    }

    return res.status(200).json({ userId: created.user.id, emailSent });
  } catch (error) {
    captureError(error, { handler: 'invite-coach' });
    return res.status(500).json({ error: 'Failed to invite coach' });
  }
}
