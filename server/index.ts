/**
 * Express API Server (local Docker dev)
 *
 * Single source of truth: this server does NOT reimplement any endpoints. It
 * mounts the same catch-all dispatcher that Vercel runs, so local dev uses
 * byte-for-byte the same handler code that ships to production.
 *
 * Production keeps using `/api` via Vercel (`api/index.ts`); this file is only the
 * local adapter.
 */

import express from 'express';
import cors from 'cors';
import { config } from 'dotenv';
import dispatch from '../api/_lib/dispatch';
import { captureError } from '../api/_lib/sentry';

config();

const app = express();
const PORT = process.env.API_PORT || 3001;

app.use(cors({
  origin: process.env.VITE_APP_URL || 'http://localhost:5173',
  credentials: true,
}));

// JSON body parsing for everything EXCEPT webhooks. Stripe's handler reads the
// raw request stream (`buffer(req)` from `micro`) to verify the signature, so the
// stream must stay unconsumed for /api/webhooks/* — no body parser there.
app.use((req, res, next) => {
  if (req.path.startsWith('/api/webhooks')) return next();
  return express.json()(req, res, next);
});

app.use('/api', async (req, res, next) => {
  try {
    await dispatch(req as never, res as never);
  } catch (err) {
    next(err);
  }
});

app.get('/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

app.use((err: Error, req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error('Server error:', err);
  void captureError(err, { path: req.path });
  res.status(500).json({
    error: 'Internal server error',
    message: process.env.NODE_ENV === 'development' ? err.message : 'An error occurred',
  });
});

app.listen(Number(PORT), '0.0.0.0', () => {
  console.log(`🚀 API Server running on http://localhost:${PORT}`);
  console.log(`📝 Environment: ${process.env.NODE_ENV || 'development'}`);
  console.log(`🔗 Frontend URL: ${process.env.VITE_APP_URL || 'http://localhost:5173'}`);
});

export default app;
