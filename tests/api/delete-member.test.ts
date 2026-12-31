import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { decideMemberDelete } from '../../api/_lib/deleteMember.ts';

const gym = 'gym-a';
const owner = 'owner-1';
const member = 'member-1';

test('delete stays inside this gym and removes someone else', () => {
  assert.deepEqual(
    decideMemberDelete({
      callerId: owner,
      callerRole: 'admin',
      callerGymId: gym,
      targetId: member,
      targetGymId: gym,
      gymId: gym,
    }),
    { ok: true },
  );
  assert.equal(
    decideMemberDelete({
      callerId: owner,
      callerRole: 'admin',
      callerGymId: gym,
      targetId: member,
      targetGymId: 'gym-b',
      gymId: gym,
    }).ok,
    false,
  );
  assert.equal(
    decideMemberDelete({
      callerId: owner,
      callerRole: 'admin',
      callerGymId: gym,
      targetId: owner,
      targetGymId: gym,
      gymId: gym,
    }).ok,
    false,
  );
  assert.equal(
    decideMemberDelete({
      callerId: member,
      callerRole: 'member',
      callerGymId: gym,
      targetId: owner,
      targetGymId: gym,
      gymId: gym,
    }).ok,
    false,
  );
});

test('the member list is scoped to one gym and delete goes through the server', () => {
  const client = readFileSync(new URL('../../src/services/userManagementService.ts', import.meta.url), 'utf8');
  const server = readFileSync(new URL('../../api/_lib/handlers/users/delete.ts', import.meta.url), 'utf8');
  assert.equal(client.includes(".eq('gym_id', gymId)"), true);
  assert.equal(client.includes('/api/users/delete'), true);
  assert.equal(client.includes("rpc('delete_user'"), false);
  assert.equal(server.includes('auth.admin.deleteUser'), true);
});

process.env.VITE_SUPABASE_URL = 'http://127.0.0.1:9';
process.env.SUPABASE_SERVICE_KEY = 'test-service-key';

test('a logged-out delete is refused', async () => {
  const { default: remove } = await import('../../api/_lib/handlers/users/delete.ts');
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
  await remove(
    { method: 'POST', headers: {}, body: { userId: member, gymId: gym } } as never,
    res as never,
  );
  assert.equal(res.statusCode, 401);
});
