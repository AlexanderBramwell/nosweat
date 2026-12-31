import type { VercelRequest, VercelResponse } from '@vercel/node';
import dispatch from './_lib/dispatch.js';

// One Hobby function serves every /api path. Nested routes reach this file
// through the vercel.json rewrite, because a [...path] catch-all is a Next.js
// feature and only matches one segment in a Vite project.
// Body parsing stays off so /api/webhooks/stripe can read the raw bytes Stripe signed.
export const config = {
  api: {
    bodyParser: false,
  },
};

export default async function handler(req: VercelRequest, res: VercelResponse) {
  return dispatch(req, res);
}
