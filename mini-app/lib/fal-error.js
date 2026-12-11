// Pure helper: turn a fal.ai error response body (usually a 422) into a readable detail string.

const CONTENT_REJECTION_RE = /content|policy|safety|moderation|nsfw/i;

function parseFalError(body) {
  const raw = typeof body === 'string' ? body : JSON.stringify(body ?? '');
  let detail = raw.slice(0, 300);
  try {
    const parsed = typeof body === 'string' ? JSON.parse(body) : body;
    const items = parsed && parsed.detail;
    if (Array.isArray(items) && items.length) {
      detail = items
        .map(d => {
          const loc = Array.isArray(d.loc) ? d.loc.join('.') : '';
          const msg = d.msg || d.message || '';
          return [loc, msg].filter(Boolean).join(': ');
        })
        .filter(Boolean)
        .join('; ')
        .slice(0, 300) || detail;
    } else if (typeof items === 'string') {
      detail = items.slice(0, 300);
    }
  } catch { /* not JSON: keep the raw text */ }
  return { detail, raw: raw.slice(0, 300), isContentRejection: CONTENT_REJECTION_RE.test(raw) };
}

module.exports = { parseFalError };
