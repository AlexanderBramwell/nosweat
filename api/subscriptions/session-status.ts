import type { VercelRequest, VercelResponse } from '@vercel/node';
import { stripe } from '../_lib/stripe.js';
import { assertMethod, verifyAuth } from '../_lib/auth.js';
import { captureError } from '../_lib/sentry.js';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (!assertMethod(req, res, 'GET')) return;

  const user = await verifyAuth(req, res);
  if (!user) return;

  try {
    const sessionId = req.query.session_id as string;

    if (!sessionId) {
      return res.status(400).json({ error: 'Missing session_id' });
    }

    const session = await stripe.checkout.sessions.retrieve(sessionId);
    if (session.metadata?.user_id !== user.id) {
      return res.status(404).json({ error: 'Session not found' });
    }

    return res.status(200).json({
      status: session.status,
      customerEmail: session.customer_details?.email,
      subscriptionId: session.subscription,
    });
  } catch (error) {
    console.error('Error retrieving session:', error);
    await captureError(error, { endpoint: 'subscriptions/session-status' });
    return res.status(500).json({
      error: 'Internal server error',
      message: error instanceof Error ? error.message : 'Unknown error',
    });
  }
}
