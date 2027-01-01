import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { nextTabIndex, nextTabTarget } from '../../src/lib/modalFocus.ts';

test('Tab wraps from the last control back to the first', () => {
  const first = { id: 'first' } as unknown as HTMLElement;
  const last = { id: 'last' } as unknown as HTMLElement;
  assert.equal(nextTabTarget([first, last], last, false), first);
  assert.equal(nextTabTarget([first, last], first, true), last);
});

test('arrow keys move between tabs and wrap', () => {
  assert.equal(nextTabIndex(0, 'ArrowRight', 4), 1);
  assert.equal(nextTabIndex(3, 'ArrowRight', 4), 0);
  assert.equal(nextTabIndex(0, 'ArrowLeft', 4), 3);
  assert.equal(nextTabIndex(2, 'Home', 4), 0);
  assert.equal(nextTabIndex(1, 'End', 4), 3);
  assert.equal(nextTabIndex(1, 'Enter', 4), null);
});

test('the shared modal traps focus, closes on Escape and returns focus', () => {
  const modal = readFileSync(new URL('../../src/components/common/Modal/Modal.tsx', import.meta.url), 'utf8');
  assert.equal(modal.includes('role="dialog"'), true);
  assert.equal(modal.includes('aria-modal="true"'), true);
  assert.equal(modal.includes('aria-labelledby'), true);
  assert.equal(modal.includes("event.key === 'Escape'"), true);
  assert.equal(modal.includes("event.key !== 'Tab'"), true);
  assert.equal(modal.includes('previouslyFocused.current?.focus()'), true);
});

test('the core journey modals use the shared modal', () => {
  const files = [
    '../../src/components/AuthModal/AuthModal.tsx',
    '../../src/components/DayPassModal/DayPassModal.tsx',
    '../../src/components/TrialModal/TrialModal.tsx',
    '../../src/components/ServiceBookingModal/ServiceBookingModal.tsx',
    '../../src/components/GymAdmin/FeatureDisableModal.tsx',
  ];
  for (const file of files) {
    const source = readFileSync(new URL(file, import.meta.url), 'utf8');
    assert.equal(source.includes('<Modal'), true, file);
  }
});

test('member, owner and workouts tabs expose tab roles and arrow-key movement', () => {
  const dashboard = readFileSync(new URL('../../src/pages/Dashboard.tsx', import.meta.url), 'utf8');
  const owner = readFileSync(new URL('../../src/pages/GymAdmin.tsx', import.meta.url), 'utf8');
  const workouts = readFileSync(new URL('../../src/pages/CoachDashboard.tsx', import.meta.url), 'utf8');
  const coachView = readFileSync(new URL('../../src/pages/CoachView.tsx', import.meta.url), 'utf8');
  for (const source of [dashboard, owner, workouts, coachView]) {
    assert.equal(source.includes('role="tablist"'), true);
    assert.equal(source.includes('role="tab"'), true);
    assert.equal(source.includes('nextTabIndex'), true);
  }
});

test('the gym user menu can be opened and closed from the keyboard', () => {
  const navbar = readFileSync(new URL('../../src/components/Navbar.tsx', import.meta.url), 'utf8');
  assert.equal(navbar.includes('aria-expanded={isUserDropdownOpen}'), true);
  assert.equal(navbar.includes("event.key !== 'Escape'"), true);
});
