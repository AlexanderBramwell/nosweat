import assert from 'node:assert/strict';
import { test } from 'node:test';
import { membershipReturnUrls } from '../../api/_lib/membershipReturn.ts';

const gym = {
  slug: 'comet',
  custom_domain: 'www.ironforge.fit',
  custom_domain_status: 'verified' as const,
};

test('checkout returns to /gym/:slug on the platform', () => {
  const urls = membershipReturnUrls('https://nosweat.fitness', gym);
  assert.equal(urls.successUrl, 'https://nosweat.fitness/gym/comet/dashboard?subscription=success');
  assert.equal(urls.cancelUrl, 'https://nosweat.fitness/gym/comet/dashboard?subscription=cancelled');
});

test('checkout keeps the local origin and the gym path', () => {
  const urls = membershipReturnUrls('http://localhost:5173', gym);
  assert.equal(urls.successUrl, 'http://localhost:5173/gym/comet/dashboard?subscription=success');
  assert.equal(urls.cancelUrl, 'http://localhost:5173/gym/comet/dashboard?subscription=cancelled');
});

test('checkout stays on the gym domain without the /gym/:slug prefix', () => {
  const urls = membershipReturnUrls('https://www.ironforge.fit', gym);
  assert.equal(urls.successUrl, 'https://www.ironforge.fit/dashboard?subscription=success');
  assert.equal(urls.cancelUrl, 'https://www.ironforge.fit/dashboard?subscription=cancelled');
});

test('an unverified domain still uses /gym/:slug on the platform', () => {
  const urls = membershipReturnUrls('https://www.ironforge.fit', {
    ...gym,
    custom_domain_status: 'pending',
  });
  assert.equal(urls.successUrl, 'https://nosweat.fitness/gym/comet/dashboard?subscription=success');
});

test('a preview host stays on /gym/:slug', () => {
  const urls = membershipReturnUrls('https://nosweat-git-preview.vercel.app', gym);
  assert.equal(
    urls.successUrl,
    'https://nosweat-git-preview.vercel.app/gym/comet/dashboard?subscription=success',
  );
});

test('an unknown origin is not used as the return address', () => {
  const urls = membershipReturnUrls('https://evil.example', gym);
  assert.equal(urls.successUrl, 'https://nosweat.fitness/gym/comet/dashboard?subscription=success');
  assert.equal(urls.cancelUrl, 'https://nosweat.fitness/gym/comet/dashboard?subscription=cancelled');
});
