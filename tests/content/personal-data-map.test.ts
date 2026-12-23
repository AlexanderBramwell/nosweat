import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const map = readFileSync(new URL('../../docs/personal-data-map.md', import.meta.url), 'utf8');
const deletion = readFileSync(new URL('../../supabase/migrations/084_remove_accounting_integration.sql', import.meta.url), 'utf8');
const deleteUser = readFileSync(new URL('../../supabase/migrations/093_scope_admin_profiles_to_gym.sql', import.meta.url), 'utf8');
const sqlTest = readFileSync(new URL('../../supabase/tests/gym_deletion.sql', import.meta.url), 'utf8');

test('the personal data map names the controller, the processor, and the deletion gaps', () => {
  assert.equal(map.includes('the gym is the controller and NoSweat is the processor'), true);
  assert.equal(map.includes("NoSweat is the controller only for a gym owner's own account data"), true);
  assert.equal(map.includes('`auth.users`'), true);
  assert.equal(map.includes('`profiles`'), true);
  assert.equal(map.includes('`payments`'), true);
  assert.equal(map.includes('gym-assets'), true);
  assert.equal(map.includes('Members\' profiles stay, with `gym_id` set to NULL.'), true);
  assert.equal(map.includes('Auth users stay.'), true);
  assert.equal(map.includes('Files in `gym-assets` stay.'), true);
  assert.equal(map.includes('`delete_user`'), true);
});

test('gym deletion still unlinks profiles and does not delete auth users or storage files', () => {
  assert.equal(deletion.includes('UPDATE public.profiles SET gym_id = NULL WHERE gym_id = v_gym_id;'), true);
  assert.equal(deletion.includes('DELETE FROM auth.users'), false);
  assert.equal(deletion.includes('gym-assets'), false);
  assert.equal(deleteUser.includes('DELETE FROM public.profiles WHERE id = target_user_id;'), true);
  assert.equal(deleteUser.includes('DELETE FROM auth.users'), false);
  assert.equal(sqlTest.includes('DP.1 leftover after delete_gym_data'), true);
  assert.equal(sqlTest.includes('delete_gym_data'), true);
  assert.equal(sqlTest.includes('delete_user'), true);
});
