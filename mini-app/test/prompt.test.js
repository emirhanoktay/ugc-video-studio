const test = require('node:test');
const assert = require('node:assert/strict');
const { buildPrompt, LANGUAGE_CONFIG } = require('../lib/prompt');

const base = { product: 'Test urun', benefit: 'test fayda', style: 'samimi-itiraf', image: 'x', hasPersona: true };

test('config is valid JSON and Turkish now carries an accent / pronunciation hint without dialog', () => {
  assert.equal(LANGUAGE_CONFIG.languages.tr.accentWithoutDialog, true);
  assert.match(LANGUAGE_CONFIG.languages.tr.accent, /clear pronunciation/);
});

test('empty dialog, Turkish: speech line names the language and the accent', () => {
  const p = buildPrompt({ ...base, dialog: '', language: 'tr' });
  assert.match(p, /speaks softly in Turkish \(native Turkish accent, clear pronunciation\)/);
});

test('empty dialog keeps working for every configured language', () => {
  for (const code of Object.keys(LANGUAGE_CONFIG.languages)) {
    const p = buildPrompt({ ...base, dialog: '', language: code });
    assert.match(p, new RegExp(`speaks softly in ${LANGUAGE_CONFIG.languages[code].speechName}`), code);
  }
});

test('empty dialog: every language gets the short / clear / 6-second instruction', () => {
  for (const code of Object.keys(LANGUAGE_CONFIG.languages)) {
    const p = buildPrompt({ ...base, dialog: '', language: code });
    assert.match(p, /at most 12 words, spoken clearly and slowly, finishing within 6 seconds/, code);
  }
});

test('user-written dialog path is unchanged (quoted, no pacing rewrite)', () => {
  const p = buildPrompt({ ...base, dialog: 'Merhaba dunya', language: 'tr' });
  assert.match(p, /\(native Turkish accent, clear pronunciation, warm natural tone\):\n"Merhaba dunya"/);
  assert.doesNotMatch(p, /at most 12 words/);
});
