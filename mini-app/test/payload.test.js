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
