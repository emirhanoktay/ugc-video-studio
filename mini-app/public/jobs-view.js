// Pure helpers for the "My videos" screen (no DOM, no network).
// Decides which video address (if any) a job card may play.
(function (root) {
  // Accept absolute http(s) URLs and same-origin relative paths ("/x", but not "//host").
  // Everything else (javascript:, data:, protocol-relative, empty, non-string) is rejected.
  function isSafeMediaUrl(url) {
    if (typeof url !== 'string' || !url) return false;
    if (/^https?:\/\//i.test(url)) return true;
    return url.charAt(0) === '/' && url.charAt(1) !== '/' && url.charAt(1) !== '\\';
  }

  // Which address can this job's <video> play? null = show a placeholder instead.
  // Demo mode never plays anything (no request to a real server or media host).
  function playableUrl(job, isDemo) {
    if (isDemo || !job) return null;
    let url = null;
    if (job.status === 'completed') url = job.subtitledUrl || job.videoUrl;
    else if (job.status === 'partial') url = job.videoUrl;
    return isSafeMediaUrl(url) ? url : null;
  }

  const api = { isSafeMediaUrl, playableUrl };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.JobsView = api;
})(typeof window !== 'undefined' ? window : globalThis);
