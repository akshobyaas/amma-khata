import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';

const read = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8');

// One family, Anek Kannada, drawn for both English and Kannada. Its stock metrics keep extra room
// above for Kannada marks, which pushes English up inside buttons, so the faces rebalance them.
test('fonts are self-hosted Anek Kannada with balanced metrics', () => {
  const html = read('index.html'), css = read('styles.css'), faces = read('fonts/fonts.css');
  assert.ok(!html.includes('fonts.googleapis.com'), 'no Google Fonts');
  assert.ok(html.includes('fonts/fonts.css'));
  assert.ok(!css.includes('Baloo Tamma'));
  for (const m of css.matchAll(/font-family:\s*([^;]+);/g)) {
    if (m[1].trim() === 'inherit') continue;
    assert.match(m[1], /^'Anek Kannada Variable'/, m[1]);
  }
  for (const m of faces.matchAll(/url\(\.\/([^)]+)\)/g)) assert.ok(existsSync(new URL('../fonts/' + m[1], import.meta.url)), m[1]);
  const anek = faces.split('@font-face').filter(f => f.includes("font-family: 'Anek Kannada Variable'"));
  assert.equal(anek.length, 3);
  for (const f of anek) assert.match(f, /ascent-override: 115\.45%; descent-override: 51\.55%/);
  assert.ok(anek.some(f => /U\+0C80-0CF3/.test(f)), 'Kannada range');
});
