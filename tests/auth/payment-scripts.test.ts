import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const root = new URL('../../', import.meta.url);

test('card fields are Stripe Elements and do not assume a PCI questionnaire', () => {
  const fields = readFileSync(new URL('src/components/common/CardFields/CardFields.tsx', root), 'utf8');
  assert.equal(fields.includes('CardNumberElement'), true);
  assert.equal(fields.includes('CardExpiryElement'), true);
  assert.equal(fields.includes('CardCvcElement'), true);
  assert.equal(fields.includes('SAQ'), false);
});

test('the payment inventory names each script and leaves the questionnaire open', () => {
  const note = readFileSync(new URL('docs/payment-scripts.md', root), 'utf8');
  assert.equal(note.includes('js.stripe.com'), true);
  assert.equal(note.includes('m.stripe.network'), true);
  assert.equal(note.includes('question for Stripe or the acquirer'), true);
});
