import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { decideOwnAccountDelete, OWNER_DELETE_MESSAGE } from '../../api/_lib/deleteOwnAccount.ts';

const member = 'member-1';
const other = 'member-2';

test('a member may delete only their own account', () => {
  assert.deepEqual(
    decideOwnAccountDelete({ sessionUserId: member, requestedUserId: member, ownsGym: false }),
    { ok: true },
  );
  assert.equal(
    decideOwnAccountDelete({ sessionUserId: member, requestedUserId: other, ownsGym: false }).ok,
    false,
  );
  assert.equal(
    decideOwnAccountDelete({ sessionUserId: member, ownsGym: true }).error,
    OWNER_DELETE_MESSAGE,
  );
});

test('Profile Settings deletes through the member endpoint', () => {
  const client = readFileSync(new URL('../../src/components/ProfileSettings/ProfileSettings.tsx', import.meta.url), 'utf8');
  const server = readFileSync(new URL('../../api/_lib/handlers/members/delete-account.ts', import.meta.url), 'utf8');
  assert.equal(client.includes('Delete my account'), true);
  assert.equal(client.includes('/api/members/delete-account'), true);
  assert.equal(client.includes('Delete the gym from the Data tab'), true);
  assert.equal(server.includes('verifyAuth'), true);
  assert.equal(server.includes('remove_person_data'), true);
  assert.equal(server.includes('auth.admin.deleteUser'), true);
});

process.env.VITE_SUPABASE_URL = 'http://127.0.0.1:9';
process.env.SUPABASE_SERVICE_KEY = 'test-service-key';

test('a logged-out account delete is refused', async () => {
  const { default: remove } = await import('../../api/_lib/handlers/members/delete-account.ts');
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
    { method: 'POST', headers: {}, body: { userId: other } } as never,
    res as never,
  );
  assert.equal(res.statusCode, 401);
});
