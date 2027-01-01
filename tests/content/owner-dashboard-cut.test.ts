import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const app = readFileSync(new URL('../../src/App.tsx', import.meta.url), 'utf8');
const platformDashboard = readFileSync(new URL('../../src/pages/platform/PlatformDashboard.tsx', import.meta.url), 'utf8');
const platformLayout = readFileSync(new URL('../../src/pages/platform/PlatformLayout.tsx', import.meta.url), 'utf8');
const platformLogin = readFileSync(new URL('../../src/pages/platform/PlatformLogin.tsx', import.meta.url), 'utf8');
const onboarding = readFileSync(new URL('../../src/pages/platform/Onboarding.tsx', import.meta.url), 'utf8');
const gymAdmin = readFileSync(new URL('../../src/pages/GymAdmin.tsx', import.meta.url), 'utf8');
const builder = readFileSync(new URL('../../src/pages/GymAdminBuilder.tsx', import.meta.url), 'utf8');
const branding = readFileSync(new URL('../../src/components/GymAdmin/BrandingEditor.tsx', import.meta.url), 'utf8');
const ownerHome = readFileSync(new URL('../../src/lib/ownerHomePath.ts', import.meta.url), 'utf8');

test('platform /dashboard redirects to the owner gym area, onboarding or login', () => {
  assert.equal(app.includes('path="/dashboard" element={<PlatformDashboard />}'), true);
  assert.equal(platformDashboard.includes('<GymAdmin'), false);
  assert.equal(platformDashboard.includes('Navigate'), true);
  assert.equal(ownerHome.includes("return '/login'"), true);
  assert.equal(ownerHome.includes("return '/onboarding'"), true);
  assert.equal(ownerHome.includes('/gym/${gym.slug}/gym-admin'), true);
});

test('platform nav and owner links no longer point at /dashboard', () => {
  assert.equal(platformLayout.includes('to="/dashboard"'), false);
  assert.equal(platformLayout.includes('to={ownerPath}'), true);
  assert.equal(platformLogin.includes("navigate('/dashboard')"), false);
  assert.equal(platformLogin.includes('/gym/${gyms.slug}/gym-admin'), true);
  assert.equal(onboarding.includes('href="/dashboard"'), false);
  assert.equal(onboarding.includes('href={`/gym/${slug}/gym-admin`}'), true);
  assert.equal(builder.includes('to="/dashboard"'), false);
  assert.equal(builder.includes("gymPath('/gym-admin')"), true);
});

test('the owner Features tab is gone and the Site Builder Features accordion stays', () => {
  assert.equal(gymAdmin.includes('<span>Features</span>'), false);
  assert.equal(gymAdmin.includes('FeatureTogglePanel'), false);
  assert.equal(gymAdmin.includes('adminTabFromSearch'), true);
  assert.equal(gymAdmin.includes("searchParams.get('tab')"), true);
  assert.equal(branding.includes("renderAccordion('features', 'Features'"), true);
  assert.equal(branding.includes('<FeatureDisableModal'), true);
  assert.equal(branding.includes('Features tab'), false);
});
