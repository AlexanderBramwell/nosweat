import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

test('workout icon buttons and image remove have accessible names', () => {
  const editor = readFileSync(new URL('../../src/components/WODEditor/WODEditorEnhanced.tsx', import.meta.url), 'utf8');
  const upload = readFileSync(new URL('../../src/components/GymAdmin/ImageUpload.tsx', import.meta.url), 'utf8');
  const cards = readFileSync(new URL('../../src/components/common/CardFields/CardFields.tsx', import.meta.url), 'utf8');

  assert.equal(editor.includes('aria-label={`Move ${selection.movement.name} up`}'), true);
  assert.equal(editor.includes('aria-label={`Move ${selection.movement.name} down`}'), true);
  assert.equal(editor.includes('aria-label={`Remove ${selection.movement.name}`}'), true);
  assert.equal(editor.includes('aria-labelledby="toggle-description"'), true);
  assert.equal(upload.includes('aria-label={`Remove ${label}`}'), true);
  assert.equal(cards.includes('hidden.removeAttribute(\'aria-hidden\')'), true);
});
