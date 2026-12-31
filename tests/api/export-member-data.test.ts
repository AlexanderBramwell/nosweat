import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import {
  buildMemberExport,
  exportUserId,
  onlyOwnRows,
} from '../../api/_lib/exportMemberData.ts';

const member = 'member-1';
const other = 'member-2';

test('a member export keeps only that member\'s rows', () => {
  const exported = buildMemberExport({
    userId: member,
    email: 'member@example.com',
    exportedAt: '2026-12-23T00:00:00.000Z',
    tables: {
      profile: [
        { id: member, email: 'member@example.com', full_name: 'Member One' },
        { id: other, email: 'other@example.com', full_name: 'Member Two' },
      ],
      bookings: [
        { id: 'b1', user_id: member, class_name: 'Morning' },
        { id: 'b2', user_id: other, class_name: 'Evening' },
      ],
      payments: [
        { id: 'p1', user_id: member, amount: 1000 },
        { id: 'p2', user_id: other, amount: 2000 },
      ],
      member_subscriptions: [
        { id: 's1', user_id: member, status: 'active' },
        { id: 's2', user_id: other, status: 'active' },
      ],
      service_bookings: [
        { id: 'sb1', member_id: member, coach_id: 'coach-1' },
        { id: 'sb2', member_id: other, coach_id: 'coach-1' },
      ],
    },
  });

  assert.equal(exported.user_id, member);
  assert.equal(exported.profile?.id, member);
  assert.deepEqual(exported.bookings.map((row) => row.id), ['b1']);
  assert.deepEqual(exported.payments.map((row) => row.id), ['p1']);
  assert.deepEqual(exported.member_subscriptions.map((row) => row.id), ['s1']);
  assert.deepEqual(exported.service_bookings.map((row) => row.id), ['sb1']);
  assert.equal(JSON.stringify(exported).includes(other), false);
  assert.equal(JSON.stringify(exported).includes('other@example.com'), false);
});

test('the export uses the signed-in user and ignores a requested id', () => {
  assert.equal(exportUserId(member, other), member);
  assert.deepEqual(
    onlyOwnRows(member, [{ user_id: other, id: 'x' }], ['user_id']),
    [],
  );
});

test('Profile Settings downloads from the member export endpoint', () => {
  const client = readFileSync(new URL('../../src/components/ProfileSettings/ProfileSettings.tsx', import.meta.url), 'utf8');
  const server = readFileSync(new URL('../../api/_lib/handlers/members/export-data.ts', import.meta.url), 'utf8');
  assert.equal(client.includes('Download my data'), true);
  assert.equal(client.includes('/api/members/export-data'), true);
  assert.equal(server.includes('verifyAuth'), true);
  assert.equal(server.includes('exportUserId(user.id'), true);
  assert.equal(server.includes(".eq(column, userId)"), true);
});

process.env.VITE_SUPABASE_URL = 'http://127.0.0.1:9';
process.env.SUPABASE_SERVICE_KEY = 'test-service-key';

test('a logged-out data download is refused', async () => {
  const { default: exportData } = await import('../../api/_lib/handlers/members/export-data.ts');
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
    setHeader() {
      return this;
    },
  };
  await exportData(
    { method: 'GET', headers: {}, query: { userId: other } } as never,
    res as never,
  );
  assert.equal(res.statusCode, 401);
});
