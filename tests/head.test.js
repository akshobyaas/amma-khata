import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';

const read = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const has = p => existsSync(new URL('../' + p, import.meta.url));

test('index.html: private (noindex), described, full icon set, link preview for WhatsApp', () => {
  const html = read('index.html');
  assert.match(html, /<meta name="robots" content="noindex, nofollow">/);
  const desc = html.match(/<meta name="description" content="([^"]+)">/);
  assert.ok(desc && desc[1].length <= 160);
  for (const [re, file] of [[/rel="apple-touch-icon" href="([^"]+)"/, 1], [/rel="icon" type="image\/png" sizes="32x32" href="([^"]+)"/, 1]]) {
    const m = html.match(re); assert.ok(m, String(re)); assert.ok(has(m[1]), m[1]);
  }
  assert.match(html, /<meta property="og:title" content="[^"]+">/);
  const og = html.match(/<meta property="og:image" content="https:\/\/akshobyaas\.github\.io\/amma-khata\/([^"]+)">/);
  assert.ok(og && has(og[1]));
  assert.match(html, /<meta name="twitter:card" content="summary_large_image">/);
});

test('404 page matches the app, is not indexed, and links home', () => {
  const p = read('404.html');
  assert.match(p, /noindex/);
  assert.match(p, /href="\/amma-khata\/"/);
  assert.match(p, /#C50022/);
  assert.match(p, /ಲೆಕ್ಕ/);
});
