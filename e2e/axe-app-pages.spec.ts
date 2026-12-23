import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { expect, test, type Browser, type Page } from '@playwright/test';

declare global {
  interface Window {
    axe: {
      run: (
        target: Document,
        options: { runOnly: { type: 'tag'; values: string[] }; resultTypes: string[] },
      ) => Promise<{ violations: Array<{ id: string; impact: string | null; nodes: unknown[] }> }>;
    };
  }
}

// The 15 Dec audit ran axe-core on these 11 pages (WCAG 2.0 and 2.1 A and AA).
// Violations are recorded. A page that never shows its heading fails the test,
// because that page was not actually checked.
const AXE_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'];
const axeSource = readFileSync(
  new URL('../node_modules/axe-core/axe.min.js', import.meta.url),
  'utf8',
);

interface AxePage {
  role: 'visitor' | 'member' | 'coach' | 'owner';
  name: string;
  path: string;
  heading: RegExp;
}

const VISITOR: AxePage[] = [
  { role: 'visitor', name: 'Platform home', path: '/', heading: /No Sweat/ },
  { role: 'visitor', name: 'Gym home', path: '/gym/my-new-gym', heading: /Welcome to My New Gym/ },
  { role: 'visitor', name: 'Gym schedule', path: '/gym/my-new-gym/schedule', heading: /Weekly Schedule/ },
  { role: 'visitor', name: 'About', path: '/gym/my-new-gym/about', heading: /Our Story/ },
  { role: 'visitor', name: 'Coaches', path: '/gym/my-new-gym/coaches', heading: /Meet Our Coaches/ },
  { role: 'visitor', name: 'Demo gym home', path: '/gym/role-demo', heading: /Role Demo Gym/ },
];

const SIGNED_IN: Array<{ role: 'member' | 'coach' | 'owner'; pages: AxePage[] }> = [
  {
    role: 'member',
    pages: [
      { role: 'member', name: 'Dashboard', path: '/gym/role-demo/dashboard', heading: /Welcome back, Demo Member!/ },
    ],
  },
  {
    role: 'coach',
    pages: [
      { role: 'coach', name: 'Dashboard', path: '/gym/role-demo/coach-dashboard', heading: /Admin View/ },
    ],
  },
  {
    role: 'owner',
    pages: [
      { role: 'owner', name: 'Owner area', path: '/gym/role-demo/gym-admin', heading: /^Dashboard$/ },
      { role: 'owner', name: 'Coach dashboard (Overview)', path: '/gym/role-demo/coach-dashboard', heading: /Admin View/ },
      { role: 'owner', name: 'Gym home', path: '/gym/role-demo', heading: /Role Demo Gym/ },
    ],
  },
];

interface Violation {
  id: string;
  impact: string | null;
  nodes: number;
}

interface PageResult {
  role: AxePage['role'];
  name: string;
  path: string;
  violations?: Violation[];
  error?: string;
}

function account(role: 'member' | 'coach' | 'owner'): { email: string; password: string } {
  const key = role.toUpperCase();
  const email = process.env[`SEED_${key}_EMAIL`];
  const password = process.env[`SEED_${key}_PASSWORD`];
  if (!email || !password) {
    throw new Error(`SEED_${key}_EMAIL and SEED_${key}_PASSWORD are required. They are set for the local stack only.`);
  }
  return { email, password };
}

async function axe(page: Page): Promise<Violation[]> {
  await page.addScriptTag({ content: axeSource });
  return page.evaluate(async (tags) => {
    const result = await window.axe.run(document, {
      runOnly: { type: 'tag', values: tags },
      resultTypes: ['violations'],
    });
    return result.violations.map((violation: { id: string; impact: string | null; nodes: unknown[] }) => ({
      id: violation.id,
      impact: violation.impact,
      nodes: violation.nodes.length,
    }));
  }, AXE_TAGS);
}

async function check(page: Page, item: AxePage): Promise<PageResult> {
  try {
    await page.goto(item.path);
    await expect(page.getByRole('heading', { name: item.heading })).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    const violations = await axe(page);
    return { role: item.role, name: item.name, path: item.path, violations };
  } catch (error) {
    const text = error instanceof Error ? error.message.split('\n')[0] : String(error);
    return { role: item.role, name: item.name, path: item.path, error: text };
  }
}

async function signIn(page: Page, role: 'member' | 'coach' | 'owner'): Promise<void> {
  const { email, password } = account(role);
  await page.goto('/login');
  await page.getByLabel('Email').fill(email);
  await page.locator('#password').fill(password);
  await page.getByRole('button', { name: 'Log in' }).click();
  const formError = page.locator('form [class*="modalError"]');
  const leftLogin = page.waitForURL((url) => !url.pathname.endsWith('/login'), { timeout: 20_000 }).then(() => 'left' as const);
  const showedError = formError.waitFor({ state: 'visible', timeout: 20_000 }).then(() => 'error' as const);
  if (await Promise.race([leftLogin, showedError]) === 'error') {
    throw new Error((await formError.innerText()).trim() || 'Log in stayed on the login page.');
  }
}

test('axe on the 11 app pages', async ({ browser }) => {
  test.setTimeout(180_000);
  const results: PageResult[] = [];

  const visitor = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  const visitorPage = await visitor.newPage();
  for (const item of VISITOR) results.push(await check(visitorPage, item));
  await visitor.close();

  for (const group of SIGNED_IN) {
    results.push(...await checkSignedIn(browser, group.role, group.pages));
  }

  const failing = results.filter((result) => (result.violations?.length ?? 0) > 0);
  const broken = results.filter((result) => result.error);
  const summary = {
    ranAt: new Date().toISOString(),
    method: 'axe-core, WCAG 2.0 and 2.1 A and AA, desktop 1280x720.',
    checked: results.length,
    failing: failing.length,
    broken: broken.length,
    results,
  };
  mkdirSync(new URL('../tests/a11y/', import.meta.url), { recursive: true });
  const summaryPath = new URL('../tests/a11y/axe-pages.json', import.meta.url);
  writeFileSync(summaryPath, JSON.stringify(summary, null, 2));
  console.log(`App pages: ${failing.length} of ${results.length} failed (${broken.length} did not load)`);

  expect(results).toHaveLength(11);
  expect(broken, broken.map((result) => `${result.role} ${result.name}: ${result.error}`).join('\n')).toEqual([]);
});

async function checkSignedIn(
  browser: Browser,
  role: 'member' | 'coach' | 'owner',
  pages: AxePage[],
): Promise<PageResult[]> {
  const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  const page = await context.newPage();
  const results: PageResult[] = [];
  try {
    await signIn(page, role);
  } catch (error) {
    const text = error instanceof Error ? error.message.split('\n')[0] : String(error);
    await context.close();
    return pages.map((item) => ({ role: item.role, name: item.name, path: item.path, error: text }));
  }
  for (const item of pages) results.push(await check(page, item));
  await context.close();
  return results;
}
