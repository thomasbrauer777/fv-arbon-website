const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const path = require('node:path');

test('Sitemap verlinkt öffentliche Seiten mit passender Canonical-URL und Beschreibung', () => {
  const sitemap = readFileSync('sitemap.xml', 'utf8');
  const urls = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => match[1]);
  assert.ok(urls.length > 0);
  assert.equal(new Set(urls).size, urls.length);
  for (const address of urls) {
    const url = new URL(address);
    assert.equal(url.origin, 'https://www.fv-arbon.ch');
    assert.doesNotMatch(url.pathname, /intern|admin|mitglieder|danke/i);
    const filename = url.pathname === '/' ? 'index.html' : url.pathname.slice(1);
    assert.equal(path.basename(filename), filename);
    const html = readFileSync(filename, 'utf8');
    assert.match(html, /<meta name="description" content="[^"]+">/);
    const canonical = [...html.matchAll(/<link rel="canonical" href="([^"]+)">/g)];
    assert.equal(canonical.length, 1, filename);
    assert.equal(canonical[0][1], address, filename);
  }
});

test('robots.txt verweist auf die Sitemap', () => {
  assert.match(readFileSync('robots.txt', 'utf8'), /^Sitemap: https:\/\/www\.fv-arbon\.ch\/sitemap\.xml$/m);
});
