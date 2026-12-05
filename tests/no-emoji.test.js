import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

// UI text uses Phosphor icons, never emoji or dingbat glyphs like ✓ ✎ 🔔.
const BAD = /[✀-➿⬀-⯿\u{1F000}-\u{1FFFF}️]/u;
function files(dir) {
  return readdirSync(dir).flatMap(n => {
    const p = join(dir, n);
    if (statSync(p).isDirectory()) return n === 'vendor' ? [] : files(p);
    return p.endsWith('.js') && !p.endsWith('icons.js') ? [p] : [];
  });
}

test('no emoji or tick glyphs in the app source', () => {
  const root = new URL('../src', import.meta.url).pathname;
  const hits = [];
  for (const f of files(root)) readFileSync(f, 'utf8').split('\n').forEach((l, i) => { if (BAD.test(l)) hits.push(f.split('/src/')[1] + ':' + (i + 1)); });
  assert.deepEqual(hits, []);
});
