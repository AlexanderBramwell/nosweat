import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const map = readFileSync(new URL('../../docs/personal-data-map.md', import.meta.url), 'utf8');
const deletion = readFileSync(new URL('../../supabase/migrations/102_gym_deletion_removes_personal_data.sql', import.meta.url), 'utf8');
const deleteUser = readFileSync(new URL('../../supabase/migrations/103_member_self_delete.sql', import.meta.url), 'utf8');
const sqlTest = readFileSync(new URL('../../supabase/tests/gym_deletion.sql', import.meta.url), 'utf8');
const dataTab = readFileSync(new URL('../../src/components/GymAdmin/DataManagement.tsx', import.meta.url), 'utf8');

test('the personal data map names the controller, the processor, and what gym deletion removes', () => {
  assert.equal(map.includes('the gym is the controller and NoSweat is the processor'), true);
  assert.equal(map.includes("NoSweat is the controller only for a gym owner's own account data"), true);
  assert.equal(map.includes('`auth.users`'), true);
  assert.equal(map.includes('`profiles`'), true);
  assert.equal(map.includes('`payments`'), true);
  assert.equal(map.includes('gym-assets'), true);
  assert.equal(map.includes('Deleted for people in that gym.'), true);
  assert.equal(map.includes('Kept for tax.'), true);
  assert.equal(map.includes('Deleted after 12 months'), true);
  assert.equal(map.includes('6 years after the transaction date'), true);
  assert.equal(map.includes('Purged after 24 hours.'), true);
  assert.equal(map.includes('Purged after 90 days.'), true);
  assert.equal(map.includes('Deleted immediately on self-delete, owner delete, or gym delete'), true);
  assert.equal(map.includes('/api/cron/purge-retention'), true);
  assert.equal(map.includes('`delete_user`'), true);
});

test('gym deletion removes profiles, auth users and storage files, and keeps anonymised payments', () => {
  assert.equal(deletion.includes('DELETE FROM public.profiles WHERE gym_id = v_gym_id;'), true);
  assert.equal(deletion.includes('DELETE FROM auth.users WHERE id = ANY (v_user_ids);'), true);
  assert.equal(deletion.includes("bucket_id = 'gym-assets'"), true);
  assert.equal(deletion.includes('stripe_customer_id = NULL'), true);
  assert.equal(deletion.includes('UPDATE public.profiles SET gym_id = NULL WHERE gym_id = v_gym_id;'), false);
  assert.equal(deleteUser.includes('PERFORM public.remove_person_data(target_user_id);'), true);
  assert.equal(deleteUser.includes('DELETE FROM auth.users WHERE id = target_user_id;'), true);
  assert.equal(sqlTest.includes('DP.2 leftover after delete_gym_data'), true);
  assert.equal(sqlTest.includes('delete_gym_data'), true);
  assert.equal(dataTab.includes("/api/gyms/delete"), true);
  assert.equal(dataTab.includes("rpc('delete_gym_data')"), false);
  assert.equal(dataTab.includes('Anonymised payment records are kept for tax'), true);
});
