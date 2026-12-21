const fs = require('node:fs/promises');
const path = require('node:path');
const nodemailer = require('nodemailer');
const { calculate } = require('../../assets/js/fischerhaus-pricing');

const formName = 'fischerhaus-reservation';
const president = 'praesident@fv-arbon.ch';
const selfCatering = 'Essen selbst in der Küche des FVA zubereiten';
const cateringOptions = [
  selfCatering,
  'Essen durch Partyservice',
  'Essen und Geschirr durch Partyservice',
];
const categories = {
  aktiv: 'Aktivmitglied',
  passiv: 'Passivmitglied',
  wirt: 'Wirt / Wirtsleute FVA',
  extern: 'Externer Verein',
  privat: 'Externe Privatperson',
};
const disclaimer = 'Die Miete wird erst durch ausdrückliche Freigabe des Vereins bindend. Diese Anfrage ist keine bestätigte Reservation.';
const extras = 'Zusätzlich können Verpflegung, Getränke, Zapfengeld, Holz, Gas, zusätzliche Reinigung, Schäden oder ein Depot gemäss Reglement anfallen. Die definitive Rechnung wird nach dem Anlass erstellt.';
const externalPriceNote = 'Für externe Vereine und Privatpersonen werden CHF 3.00 ohne bzw. CHF 5.00 mit Küchenbenutzung pro Gedeck berechnet. Punkt 15 des Reglements nennt diese Beträge für externe Vereine; die Tabelle auf Seite 1 enthält abweichende Beträge.';

function field(data, name, { required = true, max = 200 } = {}) {
  const value = data[name];
  if (value === undefined || value === null || value === '') {
    if (required) throw new Error(`Pflichtfeld fehlt: ${name}`);
    return '';
  }
  if (typeof value !== 'string' || value.length > max || (required && !value.trim())) {
    throw new Error(`Ungültiges Feld: ${name}`);
  }
  return value.trim();
}

function dateField(data, name) {
  const value = field(data, name);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) throw new Error(`Ungültiges Datum: ${name}`);
  const date = new Date(`${value}T00:00:00Z`);
  if (Number.isNaN(date.valueOf()) || date.toISOString().slice(0, 10) !== value) {
    throw new Error(`Ungültiges Datum: ${name}`);
  }
  return value.split('-').reverse().join('.');
}

function countField(data, name) {
  const value = field(data, name);
  if (!/^\d+$/.test(value) || Number(value) < 1 || Number(value) > 60) {
    throw new Error(`Ungültige Anzahl: ${name}`);
  }
  return Number(value);
}

function validate(data) {
  if (!data || typeof data !== 'object' || Array.isArray(data)) throw new Error('Formulardaten fehlen');
  const category = field(data, 'mitgliedsstatus');
  if (!Object.hasOwn(categories, category)) throw new Error('Ungültige Mietkategorie');
  const kitchen = field(data, 'kuechenbenutzung');
  const catering = field(data, 'verpflegung');
  if (!cateringOptions.includes(catering) || (catering === selfCatering && kitchen !== 'mit')) {
    throw new Error('Ungültige Verpflegung oder Küchenbenutzung');
  }
  const settings = countField(data, 'gedecke');
  const summary = calculate(category, kitchen, settings);
  if (!summary || field(data, 'preisaufstellung', { max: 500 }) !== summary) {
    throw new Error('Kostenübersicht stimmt nicht überein');
  }
  if (field(data, 'preis-akzeptiert') !== 'Ja' || field(data, 'reglement-akzeptiert') !== 'Ja') {
    throw new Error('Zustimmung fehlt');
  }
  const email = field(data, 'email', { max: 254 });
  if (!/^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/.test(email)) throw new Error('Ungültige E-Mail-Adresse');

  return {
    category: categories[category],
    external: category === 'extern' || category === 'privat',
    name: field(data, 'name'),
    club: field(data, 'verein', { required: category === 'extern' }),
    role: field(data, 'funktion', { required: category === 'extern' }),
    address: field(data, 'adresse'),
    location: field(data, 'plz-ort'),
    phone: field(data, 'telefon'),
    email,
    eventDate: dateField(data, 'anlassdatum'),
    event: field(data, 'anlass'),
    people: countField(data, 'personen'),
    settings,
    catering,
    kitchen: kitchen === 'mit' ? 'Mit Küchenbenutzung' : 'Ohne Küchenbenutzung',
    remarks: field(data, 'bemerkungen', { required: false, max: 1500 }),
    billing: field(data, 'rechnungsadresse', { required: false, max: 1500 }),
    summary,
    confirmationPlace: field(data, 'bestaetigungsort'),
    confirmationDate: dateField(data, 'bestaetigungsdatum'),
    confirmationName: field(data, 'bestaetigungsname'),
  };
}

async function makePdf(data) {
  const { default: PDFDocument } = await import('pdfkit');
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ margin: 48, info: { Title: 'Reservationsanfrage Fischerhaus' } });
    const chunks = [];
    doc.on('data', (chunk) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);
    doc.fontSize(18).font('Helvetica-Bold').text('Anfrage zur Benutzung des Fischerhauses');
    doc.moveDown(0.5).fontSize(11).text(disclaimer);
    doc.moveDown().fontSize(13).text('Mietkategorie und persönliche Angaben');
    doc.font('Helvetica').fontSize(10);
    const line = (label, value) => doc.text(`${label}: ${value || '–'}`);
    line('Mietkategorie', data.category);
    line('Name / Vorname', data.name);
    if (data.club) line('Externer Verein', data.club);
    if (data.role) line('Funktion im Verein', data.role);
    line('Strasse / Nr.', data.address);
    line('PLZ / Ort', data.location);
    line('Telefon', data.phone);
    line('E-Mail', data.email);
    doc.moveDown().font('Helvetica-Bold').fontSize(13).text('Details zum Anlass');
    doc.font('Helvetica').fontSize(10);
    line('Datum', data.eventDate);
    line('Art des Anlasses', data.event);
    line('Anzahl Personen', data.people);
    line('Verpflegung', data.catering);
    line('Küchenbenutzung', data.kitchen);
    line('Anzahl Gedecke', data.settings);
    line('Bemerkungen / Wünsche', data.remarks);
    line('Abweichende Rechnungsadresse', data.billing);
    doc.moveDown().font('Helvetica-Bold').fontSize(13).text('Kosten und Bestätigung');
    doc.font('Helvetica').fontSize(10).text(data.summary);
    doc.moveDown(0.5).text(extras);
    if (data.external) doc.moveDown(0.5).text(externalPriceNote);
    doc.moveDown(0.5).text('Die angezeigte Kostenübersicht und das Benutzungsreglement wurden im Online-Formular akzeptiert.');
    doc.moveDown(0.5);
    line('Ort / Datum der Anfrage', `${data.confirmationPlace} / ${data.confirmationDate}`);
    line('Name als Bestätigung', data.confirmationName);
    doc.moveDown().font('Helvetica-Bold').text(disclaimer);
    doc.end();
  });
}

function smtpConfiguration(env) {
  const { SMTP_HOST: host, SMTP_PORT: portText, SMTP_USER: user, SMTP_PASSWORD: pass, SMTP_FROM: from } = env;
  const port = Number(portText);
  if (!host || !user || !pass || !from || ![465, 587].includes(port)) {
    throw new Error('SMTP-Konfiguration fehlt oder ist ungültig');
  }
  return {
    from,
    transport: {
      host, port, secure: port === 465, requireTLS: true,
      auth: { user, pass },
      connectionTimeout: 10000,
      greetingTimeout: 10000,
      socketTimeout: 20000,
    },
  };
}

async function sendReservation(data, env = process.env, createTransport = nodemailer.createTransport) {
  const reservation = validate(data);
  const config = smtpConfiguration(env);
  const [pdf, regulation] = await Promise.all([
    makePdf(reservation),
    fs.readFile(path.join(process.cwd(), 'assets/docs/Benutzungsreglement-Fischerhaus.pdf')),
  ]);
  const transporter = createTransport(config.transport);
  const result = await transporter.sendMail({
    from: config.from,
    to: [president, reservation.email],
    subject: 'Fischerhaus: unverbindliche Reservationsanfrage',
    text: `Guten Tag\n\nIm Anhang finden Sie die ausgefüllte Reservationsanfrage und das Benutzungsreglement.\n\n${disclaimer}\n\n${reservation.summary}\n${extras}${reservation.external ? `\n\n${externalPriceNote}` : ''}\n\nFischer-Verein Arbon`,
    attachments: [
      { filename: 'Reservationsanfrage-Fischerhaus.pdf', content: pdf, contentType: 'application/pdf' },
      { filename: 'Benutzungsreglement-Fischerhaus.pdf', content: regulation, contentType: 'application/pdf' },
    ],
  });
  if (result.rejected && result.rejected.length) throw new Error('SMTP hat mindestens einen Empfänger abgelehnt');
}

exports.handler = async (event) => {
  const { payload } = JSON.parse(event.body);
  if (!payload || payload.form_name !== formName) return { statusCode: 200, body: 'Formular nicht betroffen' };
  try {
    await sendReservation(payload.data);
  } catch (error) {
    console.error('Reservationsanfrage: E-Mail-Versand fehlgeschlagen.', error.message);
    throw error;
  }
  return { statusCode: 200, body: 'Reservationsanfrage versendet' };
};

exports.validate = validate;
exports.makePdf = makePdf;
exports.sendReservation = sendReservation;
