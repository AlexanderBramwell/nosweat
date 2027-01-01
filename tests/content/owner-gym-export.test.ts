import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import {
  EXPORT_TABLES,
  TABLES_NOT_IN_GYM_EXPORT,
  convertToCSV,
  escapeCSVField,
  gymExportFilter,
  rowsForGym,
} from '../../src/lib/gymExport.ts';

const map = readFileSync(new URL('../../docs/personal-data-map.md', import.meta.url), 'utf8');
const dataTab = readFileSync(new URL('../../src/components/GymAdmin/DataManagement.tsx', import.meta.url), 'utf8');

const gymTables = [
  'gyms',
  'gym_branding',
  'gym_features',
  'gym_feature_billing',
  'gym_programs',
  'gym_stats',
  'gym_memberships',
  'gym_schedule',
  'gym_promo_codes',
  'profiles',
  'bookings',
  'workout_bookings',
  'workouts',
  'payments',
  'trial_memberships',
  'coach_services',
  'coach_availability',
  'coach_days_off',
  'provider_payouts',
  'service_bookings',
  'stripe_customers',
  'member_subscriptions',
];

test('the owner export covers every gym table in the personal data map', () => {
  const exported = EXPORT_TABLES.map((item) => item.table);
  assert.deepEqual([...exported].sort(), [...gymTables].sort());
  for (const table of gymTables) {
    assert.equal(map.includes(`\`${table}\``), true);
  }
  for (const table of TABLES_NOT_IN_GYM_EXPORT) {
    assert.equal(exported.includes(table as never), false);
    assert.equal(map.includes(`\`${table}\``), true);
  }
  assert.equal(map.includes('The owner Data tab exports every gym-owned table'), true);
  assert.equal(dataTab.includes('member subscriptions'), true);
  assert.equal(dataTab.includes('promo codes'), true);
  assert.equal(dataTab.includes("gymExportFilter(table, gym.id)"), true);
  assert.equal(dataTab.includes('rowsForGym'), true);
});

test('the export filter stays on this gym', () => {
  assert.deepEqual(gymExportFilter('gyms', 'gym-a'), { column: 'id', value: 'gym-a' });
  assert.deepEqual(gymExportFilter('profiles', 'gym-a'), { column: 'gym_id', value: 'gym-a' });
  assert.deepEqual(gymExportFilter('member_subscriptions', 'gym-a'), { column: 'gym_id', value: 'gym-a' });

  const kept = rowsForGym(
    'bookings',
    [
      { id: '1', gym_id: 'gym-a' },
      { id: '2', gym_id: 'gym-b' },
    ],
    'gym-a',
  );
  assert.deepEqual(kept, [{ id: '1', gym_id: 'gym-a' }]);
});

test('CSV export quotes fields and blocks spreadsheet formulas', () => {
  assert.equal(escapeCSVField('=1+1'), '"\'=1+1"');
  assert.equal(escapeCSVField('+cmd'), '"\'+cmd"');
  assert.equal(escapeCSVField('-2'), '"\'-2"');
  assert.equal(escapeCSVField('@SUM(A1)'), '"\'@SUM(A1)"');
  assert.equal(escapeCSVField('Ada, Lovelace'), '"Ada, Lovelace"');
  assert.equal(
    convertToCSV([{ name: '=HYPERLINK("http://example.com")', gym_id: 'gym-a' }]),
    'name,gym_id\n"\'=HYPERLINK(""http://example.com"")",gym-a',
  );
});
