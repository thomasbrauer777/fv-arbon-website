const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');

test('Beitrittsgesuch aktiviert Netlify reCAPTCHA zusätzlich zum Honeypot', () => {
  const html = readFileSync('beitritt.html', 'utf8');
  const form = html.match(/<form\b[^>]*name="beitrittsgesuch"[\s\S]*?<\/form>/)?.[0];
  assert.ok(form);
  assert.match(form, /<form\b[^>]*data-netlify-recaptcha="true"[^>]*netlify-honeypot="bot-field"/);
  assert.match(form, /<div data-netlify-recaptcha="true"><\/div>/);
});
