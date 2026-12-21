const test = require('node:test');
const assert = require('node:assert/strict');
const { splitDocument } = require('../assets/js/news-content');

test('behält Absätze, Zeilenumbrüche und Trennlinien im Beitragstext', () => {
  const text = '---\ntitle: Test\npublished: true\n---\n# Termin\n\nErster Absatz\nzweite Zeile\n\n---\n\n- Eins\n- Zwei\n';
  const result = splitDocument(text);
  assert.deepEqual(result.frontmatter, ['title: Test', 'published: true', '']);
  assert.equal(result.body, '# Termin\n\nErster Absatz\nzweite Zeile\n\n---\n\n- Eins\n- Zwei\n');
});

test('unterstützt Windows-Zeilenenden und Texte ohne Frontmatter', () => {
  assert.equal(splitDocument('---\r\ntitle: Test\r\n---\r\nErste Zeile\r\n\r\nZweite Zeile').body,
    'Erste Zeile\r\n\r\nZweite Zeile');
  assert.deepEqual(splitDocument('Text\n\n---\n\nMehr Text'), {
    frontmatter: [], body: 'Text\n\n---\n\nMehr Text',
  });
});
