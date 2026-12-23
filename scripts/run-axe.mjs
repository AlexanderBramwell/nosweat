import { createServer } from 'node:http';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { extname, join, normalize } from 'node:path';
import { chromium } from '@playwright/test';
import { compareAxeRatchet, formatAxeRatchetReport } from './axe-ratchet.mjs';

const axeSource = readFileSync(new URL('../node_modules/axe-core/axe.min.js', import.meta.url), 'utf8');

const TYPES = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.woff2': 'font/woff2',
};

function serve(root) {
  const server = createServer((req, res) => {
    const url = new URL(req.url, 'http://127.0.0.1');
    const path = normalize(url.pathname).replace(/^(\.\.[/\\])+/, '');
    const file = join(root, path === '/' ? 'index.html' : path);
    try {
      const body = readFileSync(file);
      res.writeHead(200, { 'content-type': TYPES[extname(file)] || 'application/octet-stream' });
      res.end(body);
      return;
    } catch {
      res.writeHead(404);
      res.end('not found');
    }
  });
  return new Promise((resolve) => {
    server.listen(0, '127.0.0.1', () => resolve(server));
  });
}

// Same scope as the 15 Dec audit: axe-core, WCAG 2.0 and 2.1 A and AA only.
// Best-practice rules (region, landmark-one-main, page-has-heading-one) are
// not in that count. Stories are checked inside #storybook-root, which is the
// canvas the published Storybook iframe renders.
const AXE_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'];

async function axe(page, selector) {
  await page.addScriptTag({ content: axeSource });
  return page.evaluate(async ({ selector, tags }) => {
    const target = selector ? document.querySelector(selector) : document;
    if (!target) throw new Error(`axe target missing: ${selector}`);
    const result = await window.axe.run(target, {
      runOnly: { type: 'tag', values: tags },
      resultTypes: ['violations'],
    });
    return result.violations.map((violation) => ({
      id: violation.id,
      impact: violation.impact,
      nodes: violation.nodes.length,
    }));
  }, { selector, tags: AXE_TAGS });
}

async function checkStories(browser, origin) {
  const index = await fetch(`${origin}/index.json`).then((response) => response.json());
  const stories = Object.values(index.entries).filter((entry) => entry.type === 'story');
  const failures = [];
  const loadFailures = [];
  const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  for (const story of stories) {
    const page = await context.newPage();
    try {
      await page.goto(`${origin}/iframe.html?id=${story.id}&viewMode=story`, { waitUntil: 'load' });
      await page.waitForSelector('#storybook-root', { timeout: 15000 });
      await page.addStyleTag({
        content: '*, *::before, *::after { animation: none !important; transition: none !important; }',
      });
      // Theme fonts load from Google Fonts after first paint. Contrast results
      // change if axe runs against the fallback face.
      await page.waitForFunction(() => {
        const links = [...document.querySelectorAll('link[rel="stylesheet"][href*="fonts.googleapis.com"]')];
        // The theme decorator inserts these links after first paint.
        if (links.length === 0) return false;
        return links.every((link) => {
          try {
            return Boolean(link.sheet);
          } catch {
            return false;
          }
        }) && document.fonts.status === 'loaded';
      }, { timeout: 20000 });
      await page.evaluate(() => document.fonts.ready);
      const violations = await axe(page, '#storybook-root');
      if (violations.length > 0) failures.push({ id: story.id, violations });
    } catch (error) {
      loadFailures.push({ id: story.id, error: error instanceof Error ? error.message : String(error) });
    } finally {
      await page.close();
    }
  }
  await context.close();
  return {
    checked: stories.length,
    failing: failures.length,
    loadFailures: loadFailures.length,
    failures,
    loadFailureDetails: loadFailures,
  };
}

function byRule(failures) {
  const counts = {};
  for (const failure of failures) {
    for (const violation of failure.violations || []) {
      counts[violation.id] = (counts[violation.id] || 0) + 1;
    }
  }
  return counts;
}

const storybookRoot = new URL('../storybook-static', import.meta.url).pathname;
const storybook = await serve(storybookRoot);
const browser = await chromium.launch();
try {
  const storyOrigin = `http://127.0.0.1:${storybook.address().port}`;
  const stories = await checkStories(browser, storyOrigin);
  const summary = {
    ranAt: new Date().toISOString(),
    method: 'axe-core, WCAG 2.0 and 2.1 A and AA, desktop 1280x720. Stories scoped to #storybook-root.',
    baseline: { failingStories: 50, stories: 150, loadFailures: 1 },
    stories: { ...stories, byRule: byRule(stories.failures) },
    pages: {
      where: 'e2e/axe-app-pages.spec.ts runs the same axe tags on the 11 audit pages in CI, against that job\'s Supabase.',
    },
  };
  const summaryPath = new URL('../tests/a11y/axe-summary.json', import.meta.url);
  mkdirSync(new URL('../tests/a11y/', import.meta.url), { recursive: true });
  writeFileSync(summaryPath, JSON.stringify(summary, null, 2));
  const baseline = JSON.parse(readFileSync(new URL('../tests/a11y/axe-ratchet.json', import.meta.url), 'utf8'));
  const failingIds = stories.failures.map((failure) => failure.id);
  const ratchet = compareAxeRatchet({
    failingIds,
    loadFailureIds: stories.loadFailureDetails.map((failure) => failure.id),
    baseline,
  });
  const newFailures = stories.failures.filter((failure) => ratchet.newFailures.includes(failure.id));
  console.log(formatAxeRatchetReport({
    checked: stories.checked,
    failing: stories.failing,
    passing: stories.checked - stories.failing - stories.loadFailures,
    baselineCount: baseline.failingCount,
    newFailures,
    loadFailures: stories.loadFailureDetails,
  }));
  console.log(JSON.stringify(summary.stories.byRule));
  if (!ratchet.ok) {
    if (ratchet.overCount) {
      console.error(`Failing stories rose from ${baseline.failingCount} to ${stories.failing}.`);
    }
    process.exitCode = 1;
  }
} finally {
  await browser.close();
  storybook.close();
}
