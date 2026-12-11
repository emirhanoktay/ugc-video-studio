const test = require('node:test');
const assert = require('node:assert/strict');
const { buildPrompt, buildFallbackDialog, LANGUAGE_CONFIG, MAX_SPOKEN_WORDS } = require('../lib/prompt');

const base = { product: 'Test urun', benefit: 'test fayda', style: 'samimi-itiraf', image: 'x', hasPersona: true };

test('config is valid JSON and Turkish now carries an accent / pronunciation hint without dialog', () => {
  assert.equal(LANGUAGE_CONFIG.languages.tr.accentWithoutDialog, true);
  assert.match(LANGUAGE_CONFIG.languages.tr.accent, /clear pronunciation/);
});



test('user-written dialog path is unchanged (quoted, no pacing rewrite)', () => {
  const p = buildPrompt({ ...base, dialog: 'Merhaba dunya', language: 'tr' });
  assert.match(p, /\(native Turkish accent, clear pronunciation, warm natural tone\):\n"Merhaba dunya"/);
  assert.doesNotMatch(p, /at most 12 words/);
});

const words = (s) => s.trim().split(/\s+/).filter(Boolean).length;

test('empty dialog, Turkish: template sentence is spoken with accent and pacing instruction', () => {
  const p = buildPrompt({ ...base, product: 'Nemlendirici krem', benefit: 'cildi gün boyu nemli tutar', dialog: '', language: 'tr' });
  assert.match(p, /speaks softly in Turkish \(native Turkish accent, clear pronunciation, warm natural tone\), saying exactly this one short sentence, spoken clearly and slowly, finishing within 6 seconds:/);
  assert.match(p, /"Bu Nemlendirici krem gerçekten çok iyi: cildi gün boyu nemli tutar\."/);
});

test('every language has both templates and builds a sentence within the word limit', () => {
  for (const [code, lang] of Object.entries(LANGUAGE_CONFIG.languages)) {
    if (lang.legacyEmptyDialog) continue; // English keeps the original behavior, see its own test
    assert.ok(lang.fallbackLine.includes('{product}') && lang.fallbackLine.includes('{benefit}'), code);
    assert.ok(lang.fallbackLineNoBenefit.includes('{product}') && !lang.fallbackLineNoBenefit.includes('{benefit}'), code);
    const line = buildFallbackDialog(lang, 'Glowly serum', 'makes dry skin glow in 3 weeks');
    assert.ok(line && words(line) <= MAX_SPOKEN_WORDS, code + ': ' + line);
    assert.ok(!line.includes('{'), code);
  }
});

test('long benefit is cut so the sentence stays within 12 words; empty benefit uses the short template', () => {
  const tr = LANGUAGE_CONFIG.languages.tr;
  const long = buildFallbackDialog(tr, 'Krem', 'cildi gün boyu nemli tutar ve pürüzsüz yapar ve parlatır ve yeniler ve korur');
  assert.ok(words(long) <= 12, long);
  assert.equal(buildFallbackDialog(tr, 'Krem', ''), 'Bu Krem gerçekten çok iyi.');
  assert.equal(buildFallbackDialog(tr, 'Krem', 'harika.'), 'Bu Krem gerçekten çok iyi: harika.');
});

test('user-written dialog is never replaced by the template', () => {
  const p = buildPrompt({ ...base, dialog: 'Benim cümlem', language: 'tr' });
  assert.match(p, /"Benim cümlem"/);
  assert.doesNotMatch(p, /gerçekten çok iyi/);
});

test('language without a template falls back to the model-invented line with the pacing instruction', () => {
  const saved = LANGUAGE_CONFIG.languages.de.fallbackLine;
  delete LANGUAGE_CONFIG.languages.de.fallbackLine;
  try {
    const p = buildPrompt({ ...base, dialog: '', language: 'de' });
    assert.match(p, /at most 12 words, spoken clearly and slowly, finishing within 6 seconds/);
  } finally { LANGUAGE_CONFIG.languages.de.fallbackLine = saved; }
});

test('English empty dialog is exactly the original (pre-template) prompt line', () => {
  const p = buildPrompt({ ...base, dialog: '', language: 'en' });
  assert.match(p, /The person from the reference image speaks softly in English \(native American English accent\) with a warm natural tone, delivering a single short authentic line about the product\.\n\n/);
  assert.doesNotMatch(p, /at most 12 words|saying exactly|finishing within/);
  assert.equal(LANGUAGE_CONFIG.languages.en.fallbackLine, undefined);
});

test('other languages still use their template (Turkish untouched)', () => {
  assert.match(buildPrompt({ ...base, dialog: '', language: 'tr' }), /saying exactly this one short sentence/);
  assert.match(buildPrompt({ ...base, dialog: '', language: 'fr' }), /saying exactly this one short sentence/);
});
