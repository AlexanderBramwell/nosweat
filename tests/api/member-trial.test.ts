import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { startTrial, trialRefusal } from '../../api/_lib/memberTrial.ts';

type Db = Parameters<typeof startTrial>[0];
type Row = Record<string, unknown>;

/** Just enough of the database client to record what startTrial writes. */
function fakeDb(existing: Row | null, failOn?: string) {
  const writes: { table: string; row: Row }[] = [];
  const db = {
    from: (table: string) => {
      const write = (row: Row) => {
        const error = failOn === table ? new Error(`${table} failed`) : null;
        if (!error) writes.push({ table, row });
        return { error };
      };
      return {
        select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: existing, error: null }) }) }),
        upsert: async (row: Row) => write(row),
        update: (row: Row) => ({ eq: async () => write(row) }),
      };
    },
  };
  return { db: db as unknown as Db, writes };
}

const confirmedAt = new Date('2027-01-04T10:00:00.000Z');
const card = {
  id: 'seti_1',
  payment_method: 'pm_1',
  metadata: { payment_type: 'trial-setup', user_id: 'member', gym_id: 'gym' },
};

test('a confirmed card starts a seven-day trial from that moment', async () => {
  const { db, writes } = fakeDb(null);
  assert.equal(await startTrial(db, card, confirmedAt), 'started');
  assert.deepEqual(writes.map((w) => w.table), ['trial_memberships', 'profiles']);
  assert.equal(writes[0].row.trial_start_date, '2027-01-04T10:00:00.000Z');
  assert.equal(writes[0].row.trial_end_date, '2027-01-11T10:00:00.000Z');
  assert.equal(writes[0].row.gym_id, 'gym');
  assert.equal(writes[1].row.trial_used, true);
});

test('a trial left over from an unfinished card form is replaced', async () => {
  const { db, writes } = fakeDb({ stripe_setup_intent_id: 'seti_old', stripe_payment_method_id: null });
  assert.equal(await startTrial(db, card, confirmedAt), 'started');
  assert.equal(writes[0].row.stripe_setup_intent_id, 'seti_1');
});

test('a second card does not extend a trial that has started', async () => {
  const { db, writes } = fakeDb({ stripe_setup_intent_id: 'seti_old', stripe_payment_method_id: 'pm_old' });
  assert.equal(await startTrial(db, card, confirmedAt), 'already-started');
  assert.deepEqual(writes, []);
});

test('a retry after the trial was saved finishes the profile without changing the dates', async () => {
  const { db, writes } = fakeDb({ stripe_setup_intent_id: 'seti_1', stripe_payment_method_id: 'pm_1' });
  assert.equal(await startTrial(db, card, confirmedAt), 'started');
  assert.deepEqual(writes.map((w) => w.table), ['profiles']);
});

test('a trial that cannot be saved fails, so Stripe tries again', async () => {
  await assert.rejects(startTrial(fakeDb(null, 'trial_memberships').db, card, confirmedAt));
  await assert.rejects(startTrial(fakeDb(null, 'profiles').db, card, confirmedAt));
  await assert.rejects(startTrial(fakeDb(null).db, { ...card, payment_method: null }, confirmedAt));
});

test('a card saved for something else does not start a trial', async () => {
  const { db, writes } = fakeDb(null);
  assert.equal(await startTrial(db, { ...card, metadata: {} }, confirmedAt), 'not-a-trial');
  assert.deepEqual(writes, []);
});

test('a trial is offered once, at the member’s own gym, when the gym has trials on', () => {
  const ok = { memberGymId: 'gym', gymId: 'gym', trialsOn: true, trialUsed: false, hasConfirmedTrial: false };
  assert.equal(trialRefusal(ok), null);
  assert.match(trialRefusal({ ...ok, memberGymId: 'other' }) ?? '', /Join this gym/);
  assert.match(trialRefusal({ ...ok, trialsOn: false }) ?? '', /does not offer/);
  assert.equal(trialRefusal({ ...ok, trialUsed: true }), 'Trial already used');
  assert.equal(trialRefusal({ ...ok, hasConfirmedTrial: true }), 'Trial already used');
});

test('opening the card form does not write a trial', () => {
  const handler = readFileSync(new URL('../../api/_lib/handlers/payments/create-setup-intent.ts', import.meta.url), 'utf8');
  assert.equal(/\.(insert|upsert|update)\(/.test(handler), false);
});
