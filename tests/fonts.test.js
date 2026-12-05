import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';

const read = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8');

// Hind Mysuru and Baloo Tamma have tall Kannada metrics that push English text up inside
// buttons and boxes. English and numbers use Inter; Hind Mysuru is only used for Kannada letters.
test('fonts are self-hosted, Inter first, Kannada-only Hind Mysuru', () => {
  const html = read('index.html'), css = read('styles.css'), faces = read('fonts/fonts.css');
  assert.ok(!html.includes('fonts.googleapis.com'), 'no Google Fonts');
  assert.ok(html.includes('fonts/fonts.css'));
  assert.ok(!css.includes('Baloo Tamma'));
  for (const m of css.matchAll(/font-family:\s*([^;]+);/g)) {
    if (m[1].trim() === 'inherit') continue;
    assert.match(m[1], /^'Inter Variable'/, m[1]);
  }
  for (const m of faces.matchAll(/url\(\.\/([^)]+)\)/g)) assert.ok(existsSync(new URL('../fonts/' + m[1], import.meta.url)), m[1]);
  const hind = faces.split('@font-face').filter(f => f.includes("font-family: 'Hind Mysuru'"));
  assert.equal(hind.length, 4);
  for (const f of hind) assert.match(f, /unicode-range:\s*U\+0951/);
});
