import assert from 'node:assert/strict';
import { test } from 'node:test';
import { memberSubscriptionFields, saveDayPass, saveMembership } from '../../api/_lib/savePaid.ts';
import { planStripeEvent } from '../../api/_lib/stripeWebhookPlan.ts';

type Db = Parameters<typeof saveDayPass>[0];
type Row = Record<string, unknown>;
type Failure = { code?: string; message: string };

/** Just enough of the database client to record writes and fail on request. */
function fakeDb(options: { booked?: Row[]; fail?: Record<string, Failure> } = {}) {
  const writes: { table: string; row: Row }[] = [];
  const write = (table: string, row: Row) => {
    const error = options.fail?.[table] ?? null;
    if (!error) writes.push({ table, row });
    return { data: error ? null : { id: 'row' }, error };
  };
  const db = {
    from: (table: string) => ({
      upsert: (row: Row) => {
        const result = write(table, row);
        return Object.assign(Promise.resolve(result), { select: () => ({ single: async () => result }) });
      },
      insert: async (row: Row) => write(table, row),
      update: (row: Row) => ({ eq: async () => write(table, row) }),
      select: () => ({ eq: () => ({ limit: async () => ({ data: options.booked ?? [], error: null }) }) }),
    }),
  };
  return { db: db as unknown as Db, tables: () => writes.map((item) => item.table), writes };
}

const payment = {
  id: 'pi_1', customer: 'cus_1', amount: 1200, currency: 'gbp',
  metadata: { payment_type: 'day-pass', user_id: 'person', gym_id: 'gym', class_id: 'slot__2027-1-4', class_date: '2027-01-04T18:00:00Z' },
} as unknown as Parameters<typeof saveDayPass>[1];

const subscription = {
  id: 'sub_1', status: 'active', cancel_at_period_end: false,
  items: { data: [{ current_period_start: 1798761600, current_period_end: 1801440000 }] },
} as unknown as Parameters<typeof saveMembership>[2];
const session = {
  id: 'cs_1', customer: 'cus_1', metadata: { user_id: 'person', gym_id: 'gym', membership_id: 'plan' },
} as unknown as Parameters<typeof saveMembership>[1];

test('a paid day pass saves the payment and a dated booking', async () => {
  const { db, tables, writes } = fakeDb();
  assert.equal(await saveDayPass(db, payment), 'booked');
  assert.deepEqual(tables(), ['payments', 'bookings']);
  assert.equal(writes[0].row.status, 'succeeded');
  assert.equal(writes[1].row.class_date, '2027-01-04T18:00:00Z');
});

test('a day pass that is not saved fails, so Stripe tries again', async () => {
  const fail = { message: 'database is down' };
  await assert.rejects(saveDayPass(fakeDb({ fail: { payments: fail } }).db, payment));
  await assert.rejects(saveDayPass(fakeDb({ fail: { bookings: fail } }).db, payment));
});

test('a repeated day pass event does not book twice', async () => {
  const { db, tables } = fakeDb({ booked: [{ id: 'booking' }] });
  assert.equal(await saveDayPass(db, payment), 'already-saved');
  assert.deepEqual(tables(), ['payments']);
});

test('someone who already has a place is reported, not retried for ever', async () => {
  const { db } = fakeDb({ fail: { bookings: { code: '23505', message: 'duplicate' } } });
  assert.equal(await saveDayPass(db, payment), 'already-booked');
});

test('a paid membership is saved, and fails if any part is not', async () => {
  const { db, tables, writes } = fakeDb();
  await saveMembership(db, session, subscription);
  assert.deepEqual(tables(), ['member_subscriptions', 'profiles']);
  assert.equal(writes[0].row.status, 'active');
  const fail = { message: 'database is down' };
  await assert.rejects(saveMembership(fakeDb({ fail: { member_subscriptions: fail } }).db, session, subscription));
  await assert.rejects(saveMembership(fakeDb({ fail: { profiles: fail } }).db, session, subscription));
});

test('a late retry saves a membership that has since ended as cancelled', () => {
  assert.equal(memberSubscriptionFields({ ...subscription, status: 'canceled' }).status, 'cancelled');
});

test('a membership payment is not treated as a day pass', () => {
  const event = { id: 'evt_1', type: 'payment_intent.succeeded', data: { object: { id: 'pi_2', metadata: {} } } };
  assert.equal(planStripeEvent(event, new Set()).action, 'other');
});
