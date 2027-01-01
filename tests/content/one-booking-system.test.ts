import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';

const src = new URL('../../src/', import.meta.url);

test('no screen books through the old workout_bookings table', () => {
  const users = (readdirSync(src, { recursive: true }) as string[])
    .filter((path) => /\.tsx?$/.test(path))
    .filter((path) => readFileSync(new URL(path, src), 'utf8').includes(".from('workout_bookings')"));
  assert.deepEqual(users, []);
});

test('the homepage workout sends people to class booking, on their own gym', () => {
  const wod = readFileSync(new URL('components/sections/WOD/WOD.tsx', src), 'utf8');
  assert.equal(wod.includes("`${gymPath('/dashboard')}?tab=booking`"), true);
  assert.equal(wod.includes("gymPath('/schedule')"), true);
  assert.equal(/href="\/(login|about)"/.test(wod), false);
});
