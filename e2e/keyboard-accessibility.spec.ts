import { expect, test } from '@playwright/test';

const GYM = '/gym/my-new-gym';

test('visitor sign-in modal traps focus, closes on Escape and returns focus', async ({ page }) => {
  await page.goto(GYM);
  const signIn = page.getByRole('button', { name: 'Sign In' }).first();
  await signIn.click();

  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await expect(dialog).toHaveAttribute('aria-modal', 'true');

  const focusedInside = await dialog.evaluate((node) => node.contains(document.activeElement));
  expect(focusedInside).toBe(true);

  await page.keyboard.press('Tab');
  const stillInside = await dialog.evaluate((node) => node.contains(document.activeElement));
  expect(stillInside).toBe(true);

  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  await expect(signIn).toBeFocused();
});
