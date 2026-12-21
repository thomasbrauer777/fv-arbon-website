const test = require('node:test');
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const { readFileSync } = require('node:fs');
const { breakdown, calculate, lines } = require('../assets/js/fischerhaus-pricing');
const { validate, sendReservation, handler } = require('../netlify/functions/submission-created');

function application() {
  return {
    mitgliedsstatus: 'privat',
    name: 'Anna Beispiel',
    adresse: 'Seestrasse 1',
    'plz-ort': '9320 Arbon',
    telefon: '079 000 00 00',
    email: 'anna@example.org',
    anlassdatum: '2027-07-14',
    anlass: 'Familienfeier',
    personen: '10',
    gedecke: '10',
    verpflegung: 'Essen selbst in der Küche des FVA zubereiten',
    kuechenbenutzung: 'mit',
    preisaufstellung: calculate('privat', 'mit', 10),
    'preis-akzeptiert': 'Ja',
    'reglement-akzeptiert': 'Ja',
    bestaetigungsort: 'Arbon',
    bestaetigungsdatum: '2027-06-01',
    bestaetigungsname: 'Anna Beispiel',
  };
}

const smtp = {
  SMTP_HOST: 'mail.example.org',
  SMTP_PORT: '465',
  SMTP_USER: 'sender@example.org',
  SMTP_PASSWORD: 'test-password',
  SMTP_FROM: 'sender@example.org',
};

test('Reservationsformular aktiviert Netlify reCAPTCHA zusätzlich zum Honeypot', () => {
  const html = readFileSync('fischerhaus.html', 'utf8');
  const form = html.match(/<form\b[^>]*name="fischerhaus-reservation"[\s\S]*?<\/form>/)?.[0];
  assert.ok(form);
  assert.match(form, /<form\b[^>]*data-netlify-recaptcha="true"[^>]*netlify-honeypot="bot-field"/);
  assert.match(form, /<div data-netlify-recaptcha="true"><\/div>/);
});

test('PDF-Erstellung funktioniert ohne experimentelles require(ESM)', () => {
  execFileSync(process.execPath, [
    '--no-experimental-require-module',
    '-e',
    `const f = require('./netlify/functions/submission-created');
     f.makePdf(f.validate(${JSON.stringify(application())})).catch((error) => { console.error(error); process.exitCode = 1; });`,
  ]);
});

test('externe Privatpersonen und Vereine haben dieselben Preise', () => {
  for (const kitchen of ['ohne', 'mit']) {
    assert.equal(calculate('privat', kitchen, 10), calculate('extern', kitchen, 10));
  }
  assert.match(calculate('privat', 'mit', 10), /CHF 460\.00$/);
  assert.equal(calculate('privat', 'mit', 61), null);
});

test('stellt die Kostenpositionen und den Gesamtbetrag einzeln dar', () => {
  assert.deepEqual(lines(breakdown('privat', 'mit', 10)), [
    { label: 'Hausmiete', value: 'CHF 300.00' },
    { label: 'Reinigung', value: 'CHF 100.00' },
    { label: 'Entsorgung', value: 'CHF 10.00' },
    { label: '10 Gedecke à CHF 5.00', value: 'CHF 50.00' },
    { label: 'Berechneter Betrag', value: 'CHF 460.00' },
  ]);
});

test('ohne Essen und Küchenbenutzung werden keine Gedecke berechnet', async () => {
  for (const category of ['aktiv', 'passiv', 'wirt', 'extern', 'privat']) {
    const price = breakdown(category, 'ohne', 0);
    assert.equal(price.unitPrice, 0);
    assert.equal(price.total, price.rent + 110);
    assert.deepEqual(lines(price)[3], { label: '0 Gedecke à CHF 0.00', value: 'CHF 0.00' });
  }
  assert.equal(calculate('privat', 'mit', 0), null);
  const data = {
    ...application(),
    verpflegung: 'Keine Küchenbenutzung / ohne Essen',
    kuechenbenutzung: 'ohne',
    gedecke: '0',
    preisaufstellung: calculate('privat', 'ohne', 0),
  };
  const reservation = validate(data);
  assert.equal(reservation.settings, 0);
  assert.equal(reservation.kitchen, 'Ohne Küchenbenutzung');
  assert.match(reservation.summary, /CHF 410\.00$/);
  assert.throws(() => validate({ ...data, gedecke: '1' }), /Anzahl/);
  assert.throws(() => validate({ ...data, kuechenbenutzung: 'mit' }), /Küchenbenutzung/);
  assert.throws(() => validate({ ...data, verpflegung: 'Essen durch Partyservice' }), /Anzahl/);
  let message;
  await sendReservation(data, smtp, () => ({ sendMail: async (mail) => { message = mail; return { rejected: [] }; } }));
  assert.match(message.text, /0 Gedecke à CHF 0\.00: CHF 0\.00/);
  assert.equal(message.attachments[0].content.subarray(0, 5).toString(), '%PDF-');
});

test('prüft Einwilligungen, Preis und Küchenbenutzung serverseitig', () => {
  assert.equal(validate(application()).eventDate, '14.07.2027');
  assert.throws(() => validate({ ...application(), 'preis-akzeptiert': '' }), /Pflichtfeld/);
  assert.throws(() => validate({ ...application(), preisaufstellung: 'CHF 1.00' }), /Kostenübersicht/);
  assert.throws(() => validate({ ...application(), kuechenbenutzung: 'ohne' }), /Küchenbenutzung/);
  assert.throws(() => validate({ ...application(), email: 'a@example.org,b@example.org' }), /E-Mail/);
  assert.throws(() => validate({ ...application(), anlassdatum: '2027-02-30' }), /Datum/);
  assert.throws(() => validate({ ...application(), mitgliedsstatus: 'extern' }), /verein/);
});

test('erstellt eine E-Mail an beide Empfänger mit beiden PDF-Anhängen', async () => {
  let message;
  await sendReservation(application(), smtp, (configuration) => {
    assert.equal(configuration.secure, true);
    assert.equal(configuration.requireTLS, true);
    return { sendMail: async (mail) => { message = mail; return { rejected: [] }; } };
  });
  assert.deepEqual(message.to, ['praesident@fv-arbon.ch', 'anna@example.org']);
  assert.match(message.text, /erst durch ausdrückliche Freigabe des Vereins bindend/);
  assert.match(message.text, /CHF 460\.00/);
  assert.match(message.text, /Hausmiete: CHF 300\.00\nReinigung: CHF 100\.00/);
  assert.match(message.text, /Abrechnung erfolgt gemäss Benutzungsreglement/);
  assert.doesNotMatch(message.text, /Für externe Vereine/);
  assert.deepEqual(message.attachments.map((file) => file.filename), [
    'Reservationsanfrage-Fischerhaus.pdf',
    'Benutzungsreglement-Fischerhaus.pdf',
  ]);
  for (const attachment of message.attachments) {
    assert.equal(attachment.content.subarray(0, 5).toString(), '%PDF-');
  }
});

test('meldet fehlende Zugangsdaten und abgelehnte Empfänger', async () => {
  await assert.rejects(sendReservation(application(), {}), /SMTP-Konfiguration/);
  await assert.rejects(
    sendReservation(application(), smtp, () => ({ sendMail: async () => ({ rejected: ['anna@example.org'] }) })),
    /Empfänger abgelehnt/,
  );
});

test('ignoriert Einsendungen anderer Netlify-Formulare', async () => {
  const result = await handler({ body: JSON.stringify({ payload: { form_name: 'kontakt' } }) });
  assert.equal(result.statusCode, 200);
});
