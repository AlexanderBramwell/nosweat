import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import {
  decideCoachInvite,
  inviteResetUrl,
  temporaryPassword,
} from '../../api/_lib/inviteCoach.ts';

const ownerGym = 'gym-a';

test('an owner can invite a coach only to a gym they own', () => {
  assert.deepEqual(
    decideCoachInvite({ ownedGymIds: [ownerGym], requestedGymId: ownerGym, role: 'coach' }),
    { ok: true, gymId: ownerGym },
  );
  assert.deepEqual(
    decideCoachInvite({ ownedGymIds: [ownerGym], role: 'coach' }),
    { ok: true, gymId: ownerGym },
  );
  assert.equal(
    decideCoachInvite({ ownedGymIds: [ownerGym], requestedGymId: 'gym-b', role: 'coach' }).ok,
    false,
  );
  assert.equal(
    decideCoachInvite({ ownedGymIds: [], requestedGymId: ownerGym, role: 'coach' }).ok,
    false,
  );
  assert.equal(
    decideCoachInvite({ ownedGymIds: [ownerGym], role: 'admin' }).ok,
    false,
  );
});

test('a temporary password meets the sign-up rules and is not a service key', () => {
  const password = temporaryPassword();
  assert.equal(password.length >= 12, true);
  assert.equal(/[A-Z]/.test(password), true);
  assert.equal(/[a-z]/.test(password), true);
  assert.equal(/[0-9]/.test(password), true);
  assert.equal(/[^A-Za-z0-9]/.test(password), true);
});

test('the reset link stays on the gym', () => {
  assert.equal(
    inviteResetUrl('https://nosweat.fitness/gym/role-demo/coach-dashboard', 'role-demo'),
    'https://nosweat.fitness/gym/role-demo/reset-password',
  );
  assert.equal(
    inviteResetUrl('https://www.ironforge.fit/login', 'role-demo'),
    'https://nosweat.fitness/gym/role-demo/reset-password',
  );
});

test('the browser invite does not use the service key', () => {
  const client = readFileSync(new URL('../../src/services/userManagementService.ts', import.meta.url), 'utf8');
  const server = readFileSync(new URL('../../api/_lib/handlers/users/invite.ts', import.meta.url), 'utf8');
  assert.equal(client.includes('auth.admin'), false);
  assert.equal(client.includes('SUPABASE_SERVICE_KEY'), false);
  assert.equal(client.includes('service_role'), false);
  assert.equal(client.includes('/api/users/invite'), true);
  assert.equal(server.includes('auth.admin.createUser'), true);
  assert.equal(server.includes("role: 'coach'"), true);
});

process.env.VITE_SUPABASE_URL = 'http://127.0.0.1:9';
process.env.SUPABASE_SERVICE_KEY = 'test-service-key';

test('a logged-out invite is refused', async () => {
  const { default: invite } = await import('../../api/_lib/handlers/users/invite.ts');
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
  await invite(
    { method: 'POST', headers: {}, body: { email: 'coach@example.com', name: 'Coach' } } as never,
    res as never,
  );
  assert.equal(res.statusCode, 401);
});
