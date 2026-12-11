const test = require('node:test');
const assert = require('node:assert/strict');
const { buildSeedancePayload } = require('../lib/payload');
const { parseFalError } = require('../lib/fal-error');

test('i2v payload: 720p, string duration, 9:16, audio on', () => {
  const p = buildSeedancePayload({ prompt: 'hi', imageUrl: 'https://x/y.png', duration: '12' });
  assert.deepEqual(p, { prompt: 'hi', aspect_ratio: '9:16', duration: '12', resolution: '720p', generate_audio: true, image_url: 'https://x/y.png' });
});

test('t2v payload has no image_url and is 720p', () => {
  const p = buildSeedancePayload({ prompt: 'hi', duration: '9' });
  assert.equal(p.resolution, '720p');
  assert.equal('image_url' in p, false);
});

test('duration accepts number and "12s" forms, returns string', () => {
  assert.equal(buildSeedancePayload({ prompt: 'a', duration: 4 }).duration, '4');
  assert.equal(buildSeedancePayload({ prompt: 'a', duration: '15s' }).duration, '15');
});

test('duration outside 4..15 or invalid throws', () => {
  for (const d of ['3', '16', '0', 'abc', '', undefined, null, '8.5']) {
    assert.throws(() => buildSeedancePayload({ prompt: 'a', duration: d }), /duration/, String(d));
  }
});

test('parseFalError: JSON detail[] joins loc + msg', () => {
  const body = JSON.stringify({ detail: [{ loc: ['body', 'resolution'], msg: "unexpected value; permitted: '480p', '720p'", type: 'value_error' }] });
  const r = parseFalError(body);
  assert.equal(r.detail, "body.resolution: unexpected value; permitted: '480p', '720p'");
  assert.equal(r.isContentRejection, false);
});

test('parseFalError: multiple items', () => {
  const r = parseFalError(JSON.stringify({ detail: [{ loc: ['body', 'a'], msg: 'x' }, { loc: ['body', 'b'], msg: 'y' }] }));
  assert.equal(r.detail, 'body.a: x; body.b: y');
});

test('parseFalError: content policy flagged', () => {
  const r = parseFalError(JSON.stringify({ detail: [{ loc: ['body', 'prompt'], msg: 'Content policy violation', type: 'content_policy_violation' }] }));
  assert.equal(r.isContentRejection, true);
});

test('parseFalError: non-JSON text truncated to 300 chars', () => {
  const r = parseFalError('x'.repeat(500));
  assert.equal(r.detail.length, 300);
  assert.equal(r.raw.length, 300);
  assert.equal(r.isContentRejection, false);
});

test('parseFalError: plain text with moderation keyword; string detail; empty', () => {
  assert.equal(parseFalError('Blocked by moderation').isContentRejection, true);
  assert.equal(parseFalError(JSON.stringify({ detail: 'bad thing' })).detail, 'bad thing');
  assert.equal(parseFalError('').detail, '');
  assert.equal(parseFalError(undefined).isContentRejection, false);
});

test('invalid duration error carries code and vars for a 400 answer', () => {
  const { parseSeedanceDuration } = require('../lib/payload');
  try {
    parseSeedanceDuration('20s');
    assert.fail('should throw');
  } catch (e) {
    assert.equal(e.code, 'invalid_duration');
    assert.deepEqual(e.vars, { value: '20s', allowed: '4–15' });
  }
  assert.equal(parseSeedanceDuration('9s'), 9);
  assert.throws(() => buildSeedancePayload({ prompt: 'a', duration: '3' }), e => e.code === 'invalid_duration');
});

test('validateDuration: only 4/6/8 and 9-15 pass, everything else throws invalid_duration', () => {
  const { validateDuration } = require('../lib/payload');
  for (const ok of ['4s', '6s', '8s', '8', '9', '10', '12', 15, '15s']) assert.ok(validateDuration(ok) >= 4, String(ok));
  for (const bad of ['3s', '5s', '7s', '16', '20s', 'abc', '', null, undefined, '8.5s', '-4s']) {
    assert.throws(() => validateDuration(bad), e => e.code === 'invalid_duration' && e.vars.allowed === '4, 6, 8, 9–15', String(bad));
  }
});
