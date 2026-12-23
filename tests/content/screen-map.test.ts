import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const map = readFileSync(new URL('../../docs/screen-map.md', import.meta.url), 'utf8');
const app = readFileSync(new URL('../../src/App.tsx', import.meta.url), 'utf8');

test('the screen map covers the three layers and waits for Alex', () => {
  assert.equal(map.includes('Alex has not agreed this map'), true);
  assert.equal(map.includes('Alex has agreed this map'), false);
  assert.equal(map.includes('## Marketing site'), true);
  assert.equal(map.includes('## Gym website'), true);
  assert.equal(map.includes('## Signed-in area'), true);
  assert.equal(map.includes('| Keep |'), true);
  assert.equal(map.includes('| Merge |'), true);
  assert.equal(map.includes('| Cut |'), true);
  assert.equal(map.includes('Nothing in this list is cut or merged until he agrees'), true);
});

test('every route in App.tsx is named on the map', () => {
  const paths = [...app.matchAll(/path="([^"]+)"/g)].map((match) => match[1]);
  const unique = [...new Set(paths)].filter((path) => path !== '/*');
  assert.ok(unique.length > 10, 'expected the route list from App.tsx');
  for (const path of unique) {
    if (path === '/') {
      assert.equal(map.includes('`/`') || map.includes('| `/` |'), true, path);
      continue;
    }
    const gymPath = path.startsWith('/gym/') ? path : `/gym/:slug${path === '/' ? '' : path}`;
    const named = map.includes(`\`${path}\``) || map.includes(`\`${gymPath}\``) || map.includes(path);
    assert.equal(named, true, path);
  }
});

test('dashboard tabs and the main modals are named on the map', () => {
  const names = [
    'Daily WOD',
    'Book Classes',
    'Profile Settings',
    "Today's Class",
    'My Services',
    'My Profile',
    'Create Workout',
    'Manage Workouts',
    'Analytics',
    'Features',
    'Members',
    'Pricing & Plans',
    'Payments',
    'Settings',
    'Billing',
    'Data',
    'Getting Started',
    'Site builder',
    'Sign-in modal',
    'Free trial modal',
    'Day pass modal',
    'Program modal',
    'Service booking modal',
    'Coach Login',
    'Membership Overview',
  ];
  for (const name of names) {
    assert.equal(map.includes(name), true, name);
  }
});
