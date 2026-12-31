import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { decideGymDelete } from '../../api/_lib/deleteGym.ts';

const gym = 'gym-a';
const owner = 'owner-1';
const member = 'member-1';

test('only the gym owner can delete that gym', () => {
  assert.deepEqual(
    decideGymDelete({ callerId: owner, gymId: gym, ownerId: owner }),
    { ok: true },
  );
  assert.equal(
    decideGymDelete({ callerId: member, gymId: gym, ownerId: owner }).ok,
    false,
  );
  assert.equal(
    decideGymDelete({ callerId: owner, gymId: '', ownerId: owner }).ok,
    false,
  );
});

test('gym deletion goes through the server and removes auth users and storage files', () => {
  const client = readFileSync(new URL('../../src/components/GymAdmin/DataManagement.tsx', import.meta.url), 'utf8');
  const server = readFileSync(new URL('../../api/_lib/handlers/gyms/delete.ts', import.meta.url), 'utf8');
  assert.equal(client.includes('/api/gyms/delete'), true);
  assert.equal(client.includes("rpc('delete_gym_data')"), false);
  assert.equal(server.includes('auth.admin.deleteUser'), true);
  assert.equal(server.includes("from('gym-assets')"), true);
  assert.equal(server.includes("rpc('delete_gym_data')"), true);
});

process.env.VITE_SUPABASE_URL = 'http://127.0.0.1:9';
process.env.SUPABASE_SERVICE_KEY = 'test-service-key';
process.env.VITE_SUPABASE_ANON_KEY = 'test-anon-key';

test('a logged-out gym delete is refused', async () => {
  const { default: remove } = await import('../../api/_lib/handlers/gyms/delete.ts');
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
    { method: 'POST', headers: {}, body: { gymId: gym } } as never,
    res as never,
  );
  assert.equal(res.statusCode, 401);
});
