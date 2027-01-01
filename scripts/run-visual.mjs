import { createServer } from 'node:http';
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { extname, join, normalize } from 'node:path';
import { spawnSync } from 'node:child_process';
import { chromium } from '@playwright/test';
import {
  compareStoryScreenshot,
  compareVisualRun,
  formatVisualReport,
} from './visual-compare.mjs';

const TYPES = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.woff2': 'font/woff2',
};

const VIEWPORT = { width: 1280, height: 720 };
const FIXED_TIME = new Date('2026-01-15T12:00:00.000Z');
const BASELINE_DIR = new URL('../tests/visual/baselines/', import.meta.url);
const DIFF_DIR = new URL('../tests/visual/diffs/', import.meta.url);
// New screenshots for stories that are new or changed. Browsers rasterise text
// differently across machines, so a baseline has to come from the CI run.
const ACTUAL_DIR = new URL('../tests/visual/actual/', import.meta.url);
const UPDATE = process.argv.includes('--update') || process.env.UPDATE_STORYBOOK_BASELINE === '1';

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

function ensureStorybookBuild(root) {
  if (existsSync(join(root, 'index.json'))) return;
  const built = spawnSync('npm', ['run', 'build-storybook'], { stdio: 'inherit' });
  if (built.status !== 0) {
    throw new Error('Storybook build failed.');
  }
}

async function prepareStory(page, origin, storyId) {
  // setFixedTime keeps Date stable for day-pass and footer stories without
  // pausing timers that font and image loading still need.
  await page.clock.setFixedTime(FIXED_TIME);
  await page.goto(`${origin}/iframe.html?id=${storyId}&viewMode=story`, { waitUntil: 'load' });
  await page.waitForSelector('#storybook-root', { timeout: 15000 });
  // Theme fonts load from Google Fonts after first paint. Screenshots change
  // if they are taken against the fallback face.
  await page.waitForFunction(() => {
        const links = [...document.querySelectorAll('link[rel="stylesheet"][href*="fonts.googleapis.com"]')];
    if (links.length === 0) return false;
    return links.every((link) => {
      try {
        return Boolean(link.sheet);
      } catch {
        return false;
      }
    }) && document.fonts.status === 'loaded';
  }, { timeout: 20000 });
  await page.evaluate(async () => {
    await document.fonts.load('400 16px Inter');
    await document.fonts.load('800 22px Inter');
    await document.fonts.ready;
  });
  await page.evaluate(async () => {
    const images = [...document.images];
    for (const image of images) image.loading = 'eager';
    await Promise.all(images.map((image) => {
      if (image.complete) return Promise.resolve();
      return new Promise((resolve) => {
        const done = () => resolve();
        image.addEventListener('load', done, { once: true });
        image.addEventListener('error', done, { once: true });
        setTimeout(done, 8000);
      });
    }));
  });
  // Stripe mounts a hidden controller iframe on many stories. Only the card
  // field frames need to finish painting before the screenshot.
  const cardFrames = page.locator('iframe[name^="__privateStripeFrame"]');
  if (await cardFrames.count() > 0) {
    await cardFrames.first().waitFor({ state: 'visible', timeout: 15000 });
    await page.waitForFunction(() => {
      const frames = [...document.querySelectorAll('iframe[name^="__privateStripeFrame"]')];
      return frames.length > 0 && frames.every((frame) => frame.clientWidth > 0 && frame.clientHeight > 0);
    }, { timeout: 15000 });
  }
}

async function screenshotStory(page) {
  // Stripe draws the card placeholders inside its own iframe. That text is
  // not our layout, and it rasterises differently across machines.
  const cardFrames = page.locator('iframe[name^="__privateStripeFrame"]');
  const options = {
    fullPage: true,
    animations: 'disabled',
    caret: 'hide',
    timeout: 15000,
    mask: (await cardFrames.count()) > 0 ? [cardFrames] : [],
  };
  let previous = await page.screenshot(options);
  if (await page.locator('iframe').count() === 0) return previous;
  for (let attempt = 0; attempt < 8; attempt += 1) {
    await new Promise((resolve) => setTimeout(resolve, 250));
    const next = await page.screenshot(options);
    if (previous.equals(next)) return next;
    previous = next;
  }
  return previous;
}

function baselinePath(storyId) {
  return new URL(`${storyId}.png`, BASELINE_DIR);
}

function listBaselines() {
  try {
    return readdirSync(BASELINE_DIR)
      .filter((name) => name.endsWith('.png'))
      .map((name) => name.replace(/\.png$/, ''));
  } catch (error) {
    if (error && error.code === 'ENOENT') return [];
    throw error;
  }
}

const storybookRoot = new URL('../storybook-static', import.meta.url).pathname;
ensureStorybookBuild(storybookRoot);
mkdirSync(BASELINE_DIR, { recursive: true });
if (!UPDATE) {
  mkdirSync(DIFF_DIR, { recursive: true });
  mkdirSync(ACTUAL_DIR, { recursive: true });
}

const storybook = await serve(storybookRoot);
const browser = await chromium.launch();
const results = [];
const loadFailures = [];

try {
  const origin = `http://127.0.0.1:${storybook.address().port}`;
  const index = await fetch(`${origin}/index.json`).then((response) => response.json());
  const stories = Object.values(index.entries).filter((entry) => entry.type === 'story');
  const context = await browser.newContext({
    viewport: VIEWPORT,
    locale: 'en-GB',
    timezoneId: 'Europe/London',
    colorScheme: 'dark',
    reducedMotion: 'reduce',
  });

  for (const story of stories) {
    const page = await context.newPage();
    try {
      await prepareStory(page, origin, story.id);
      const png = await screenshotStory(page);
      if (UPDATE) {
        writeFileSync(baselinePath(story.id), png);
        results.push({ id: story.id, ok: true, reason: null, diffPixels: 0 });
        continue;
      }
      let baselinePng = null;
      try {
        baselinePng = readFileSync(baselinePath(story.id));
      } catch (error) {
        if (!error || error.code !== 'ENOENT') throw error;
      }
      const comparison = compareStoryScreenshot({ actualPng: png, baselinePng });
      if (!comparison.ok) {
        writeFileSync(new URL(`${story.id}.png`, ACTUAL_DIR), png);
      }
      if (!comparison.ok && comparison.diffPng) {
        writeFileSync(new URL(`${story.id}.png`, DIFF_DIR), comparison.diffPng);
      }
      results.push({ id: story.id, ...comparison });
    } catch (error) {
      loadFailures.push({
        id: story.id,
        error: error instanceof Error ? error.message : String(error),
      });
      results.push({
        id: story.id,
        ok: false,
        reason: 'load-failure',
        error: error instanceof Error ? error.message : String(error),
      });
    } finally {
      await page.close();
    }
  }
  await context.close();

  if (UPDATE) {
    const keep = new Set(stories.map((story) => `${story.id}.png`));
    for (const name of readdirSync(BASELINE_DIR)) {
      if (name.endsWith('.png') && !keep.has(name)) {
        rmSync(new URL(name, BASELINE_DIR));
      }
    }
    writeFileSync(new URL('manifest.json', BASELINE_DIR), JSON.stringify({
      stories: stories.map((story) => story.id).sort(),
      viewport: VIEWPORT,
      clock: FIXED_TIME.toISOString(),
      locale: 'en-GB',
      timezoneId: 'Europe/London',
    }, null, 2));
    console.log(`Updated ${stories.length} Storybook visual baselines.`);
    if (loadFailures.length > 0) {
      for (const failure of loadFailures) {
        console.error(`Failed to load ${failure.id}: ${failure.error}`);
      }
      process.exitCode = 1;
    }
  } else {
    const storyIds = stories.map((story) => story.id);
    const comparison = compareVisualRun({
      storyIds,
      baselineIds: listBaselines(),
      results,
    });
    const matched = results.filter((result) => result.ok).length;
    console.log(formatVisualReport({
      checked: stories.length,
      matched,
      changed: comparison.changed.filter((result) => result.reason !== 'load-failure' && result.reason !== 'missing-baseline'),
      missingBaselines: comparison.missingBaselines,
      staleBaselines: comparison.staleBaselines,
      loadFailures,
    }));
    if (!comparison.ok) process.exitCode = 1;
  }
} finally {
  await browser.close();
  storybook.close();
}
