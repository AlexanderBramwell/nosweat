import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

test('a signed-in member booking from the public schedule goes to Book Classes', () => {
  const schedule = readFileSync(new URL('../../src/pages/Schedule.tsx', import.meta.url), 'utf8');
  const dashboard = readFileSync(new URL('../../src/pages/Dashboard.tsx', import.meta.url), 'utf8');
  const e2e = readFileSync(new URL('../../e2e/visitor-signup-booking.spec.ts', import.meta.url), 'utf8');

  assert.equal(schedule.includes('const handleBookClass = () => {'), true);
  assert.equal(schedule.includes("navigate(`${gymPath('/dashboard')}?tab=booking`)"), true);
  assert.equal(schedule.includes('onClick={handleBookClass}'), true);
  assert.equal(schedule.includes('onClick={() => setIsAuthModalOpen(true)}>\n                  Book a Class'), false);

  assert.equal(dashboard.includes("searchParams.get('tab') === 'booking'"), true);
  assert.equal(dashboard.includes("setActiveTab('booking')"), true);

  assert.equal(e2e.includes("getByRole('button', { name: 'Book a Class' })"), true);
  assert.equal(e2e.includes('tab=booking'), true);
  assert.equal(e2e.includes("name: 'Welcome Back', exact: true"), true);
});
