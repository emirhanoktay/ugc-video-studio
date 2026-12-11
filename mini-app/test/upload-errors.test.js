const test = require('node:test');
const assert = require('node:assert/strict');
const { mapRequestError } = require('../lib/upload-errors');

test('multer file size limit -> 413 file_too_large', () => {
  const r = mapRequestError(Object.assign(new Error('File too large'), { name: 'MulterError', code: 'LIMIT_FILE_SIZE' }));
  assert.equal(r.status, 413);
  assert.equal(r.code, 'file_too_large');
  assert.deepEqual(r.vars, { maxMb: 25 });
});
test('other multer error -> 400 upload_invalid', () => {
  const r = mapRequestError(Object.assign(new Error('Unexpected field'), { name: 'MulterError', code: 'LIMIT_UNEXPECTED_FILE' }));
  assert.equal(r.status, 400);
  assert.equal(r.code, 'upload_invalid');
});
test('body parser errors', () => {
  assert.equal(mapRequestError({ type: 'entity.too.large' }).status, 413);
  assert.equal(mapRequestError({ type: 'entity.parse.failed' }).code, 'invalid_request');
});
test('unknown / empty error -> null', () => {
  assert.equal(mapRequestError(new Error('boom')), null);
  assert.equal(mapRequestError(null), null);
});
