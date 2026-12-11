// Pure helper: map an Express/multer error to a JSON error description (or null if unknown).

function mapRequestError(err) {
  if (!err) return null;
  if (err.name === 'MulterError' || err.code === 'LIMIT_FILE_SIZE') {
    if (err.code === 'LIMIT_FILE_SIZE') {
      return { status: 413, code: 'file_too_large', message: 'File is too large (max 25 MB).', vars: { maxMb: 25 } };
    }
    return { status: 400, code: 'upload_invalid', message: `Upload rejected: ${err.message}`, vars: { detail: err.message } };
  }
  if (err.type === 'entity.too.large') {
    return { status: 413, code: 'file_too_large', message: 'Request is too large.', vars: { maxMb: 2 } };
  }
  if (err.type === 'entity.parse.failed') {
    return { status: 400, code: 'invalid_request', message: 'Request body is not valid JSON.' };
  }
  return null;
}

module.exports = { mapRequestError };
