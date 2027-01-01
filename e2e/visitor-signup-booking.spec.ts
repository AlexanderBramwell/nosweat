import { expect, test } from '@playwright/test';

// Seeded gym. Migration 086 renamed slug comet to my-new-gym, and the demo
// pages show that name instead of CrossFit Comet.
const GYM_SLUG = 'my-new-gym';
const GYM_ID = 'a0000000-0000-0000-0000-000000000001';

async function grantActiveTrial(email: string): Promise<void> {
  const base = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!base || !key) {
    throw new Error('SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are required');
  }

  const headers = {
    apikey: key,
    Authorization: `Bearer ${key}`,
  };
  const profileResponse = await fetch(
    `${base}/rest/v1/profiles?email=eq.${encodeURIComponent(email)}&select=id,gym_id`,
    { headers },
  );
  if (!profileResponse.ok) {
    throw new Error(await profileResponse.text());
  }
  const profiles = await profileResponse.json() as Array<{ id: string; gym_id: string | null }>;
  const profile = profiles[0];
  if (!profile) throw new Error(`No profile for ${email}`);
  if (profile.gym_id !== GYM_ID) {
    throw new Error('The new member did not join the gym');
  }

  const trialEnd = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
  const trialResponse = await fetch(`${base}/rest/v1/trial_memberships`, {
    method: 'POST',
    headers: {
      ...headers,
      'Content-Type': 'application/json',
      Prefer: 'return=minimal',
    },
    body: JSON.stringify({
      user_id: profile.id,
      gym_id: GYM_ID,
      status: 'active',
      trial_end_date: trialEnd,
    }),
  });
  if (!trialResponse.ok) {
    throw new Error(await trialResponse.text());
  }
}

test('a visitor signs up and books a class', async ({ page }) => {
  const stamp = Date.now().toString(36);
  const email = `smoke.${stamp}@example.com`;
  const password = `Ns${stamp}!Aa1`;

  await page.goto(`/gym/${GYM_SLUG}`);
  await expect(page.getByRole('heading', { name: 'Welcome to My New Gym' })).toBeVisible();
  const signIn = page.locator('nav').getByRole('button', { name: 'Sign In' });
  await expect(signIn).toBeVisible();

  await signIn.click();
  await page.getByRole('button', { name: 'Create an Account' }).click();
  await page.getByLabel('Full Name').fill('Smoke Member');
  await page.getByLabel('Email').fill(email);
  await page.getByRole('textbox', { name: 'Password' }).fill(password);
  await page.getByRole('button', { name: 'Create Account' }).click();

  await expect(page.getByRole('heading', { name: 'Account Created Successfully!' })).toBeVisible();
  await grantActiveTrial(email);
  await page.getByRole('button', { name: 'Go to Dashboard' }).click();

  await expect(page).toHaveURL(new RegExp(`/gym/${GYM_SLUG}/dashboard`));
  await expect(page.getByRole('heading', { name: 'Welcome back, Smoke Member!' })).toBeVisible();
  await page.getByRole('tab', { name: 'Book Classes' }).click();
  await expect(page.getByRole('heading', { name: 'Book Your Classes' })).toBeVisible();

  await page.locator('[class*="bookingClassName"]').first().click();
  await page.getByRole('button', { name: 'Book Selected (1)' }).click();
  await expect(page.getByText('Booked 1 class')).toBeVisible();

  await page.goto(`/gym/${GYM_SLUG}/schedule`);
  await page.getByRole('button', { name: 'Book a Class' }).click();
  await expect(page).toHaveURL(new RegExp(`/gym/${GYM_SLUG}/dashboard\\?tab=booking`));
  await expect(page.getByRole('heading', { name: 'Book Your Classes' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Welcome Back', exact: true })).toHaveCount(0);
});
