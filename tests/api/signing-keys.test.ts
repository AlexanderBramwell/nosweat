import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

process.env.VITE_SUPABASE_URL = 'http://127.0.0.1:9';
process.env.SUPABASE_SECRET_KEY = 'sb_secret_test';

const { verifyAuth } = await import('../../api/_lib/auth.ts');

test('API auth does not use the legacy shared JWT secret', () => {
  const auth = readFileSync(new URL('../../api/_lib/auth.ts', import.meta.url), 'utf8');
  assert.equal(auth.includes('supabase.auth.getUser'), true);
  assert.equal(auth.includes('JWT_SECRET'), false);
  assert.equal(auth.includes('jwt.verify'), false);
});

test('an invalid bearer token is rejected', async () => {
  const res = {
    statusCode: 0,
    payload: undefined as unknown,
    status(code: number) {
      this.statusCode = code;
      return this;
    },
    json(body: unknown) {
      this.payload = body;
      return this;
    },
  };
  const user = await verifyAuth(
    { headers: { authorization: 'Bearer not-a-session' } } as never,
    res as never,
  );
  assert.equal(user, null);
  assert.equal(res.statusCode, 401);
});
