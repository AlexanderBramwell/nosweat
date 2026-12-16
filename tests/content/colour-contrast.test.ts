import assert from 'node:assert/strict';
import { test } from 'node:test';

function channel(c: number): number {
  const s = c / 255;
  return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
}

function luminance(hex: string): number {
  const n = hex.replace('#', '');
  const r = parseInt(n.slice(0, 2), 16);
  const g = parseInt(n.slice(2, 4), 16);
  const b = parseInt(n.slice(4, 6), 16);
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

function contrast(foreground: string, background: string): number {
  const lighter = Math.max(luminance(foreground), luminance(background));
  const darker = Math.min(luminance(foreground), luminance(background));
  return (lighter + 0.05) / (darker + 0.05);
}

function mix(foreground: string, amount: number, background: string): string {
  const fg = foreground.replace('#', '');
  const bg = background.replace('#', '');
  const blend = (index: number) => Math.round(
    parseInt(fg.slice(index, index + 2), 16) * amount
    + parseInt(bg.slice(index, index + 2), 16) * (1 - amount),
  );
  return `#${[0, 2, 4].map(blend).map((value) => value.toString(16).padStart(2, '0')).join('')}`;
}

test('the raised text colours clear 4.5:1', () => {
  const pairs: Array<[string, string, string]> = [
    ['muted token on white', '#595959', '#ffffff'],
    ['membership mix on white', mix('#111111', 0.72, '#ffffff'), '#ffffff'],
    ['membership mix on the dark gym', mix('#ffffff', 0.72, '#181820'), '#181820'],
    ['active tab text on white', '#111111', '#ffffff'],
    ['active tab text on the dark gym', '#ffffff', '#181820'],
    ['role subtitle on the platform', '#b7b7c8', '#0a0a0f'],
    ['active role subtitle on the pill', mix('#ffffff', 0.92, '#13295c'), '#13295c'],
  ];

  for (const brand of ['#ff4f1f', '#00d4ff', '#9d4edd', '#111111']) {
    pairs.push([`schedule badge on ${brand}`, '#1a1a1a', mix(brand, 0.22, '#ffffff')]);
  }

  const failures = pairs.filter(([, foreground, background]) => contrast(foreground, background) < 4.5);
  assert.deepEqual(failures.map(([name]) => name), []);
});
