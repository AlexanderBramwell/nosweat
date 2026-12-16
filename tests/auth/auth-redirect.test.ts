import assert from 'node:assert/strict';
import { test } from 'node:test';
import { authReturnUrl } from '../../src/lib/authRedirect.ts';

test('reset and verification return to /gym/:slug on the platform', () => {
  assert.equal(
    authReturnUrl({
      page: 'reset-password',
      href: 'https://nosweat.fitness/gym/comet/schedule',
    }),
    'https://nosweat.fitness/gym/comet/reset-password',
  );
  assert.equal(
    authReturnUrl({
      page: 'email-verified',
      href: 'https://www.nosweat.fitness/signup',
      gymSlug: 'comet',
    }),
    'https://www.nosweat.fitness/gym/comet/email-verified',
  );
});

test('a gym subdomain keeps the link on that subdomain', () => {
  assert.equal(
    authReturnUrl({
      page: 'reset-password',
      href: 'https://comet.nosweat.fitness/login',
      gymSlug: 'comet',
    }),
    'https://comet.nosweat.fitness/reset-password',
  );
});

test('an unlisted host is not used, including a custom domain', () => {
  assert.equal(
    authReturnUrl({
      page: 'reset-password',
      href: 'https://www.ironforge.fit/login',
      gymSlug: 'comet',
    }),
    'https://nosweat.fitness/gym/comet/reset-password',
  );
  assert.equal(
    authReturnUrl({
      page: 'dashboard',
      href: 'https://evil.example/gym/comet',
      gymSlug: '../admin',
    }),
    'https://nosweat.fitness/gym/comet/dashboard',
  );
});
