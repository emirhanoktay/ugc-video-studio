// =====================================================================
// DEMO MODE — only active when the page is opened with ?demo=1
// Frontend only. Used to see every production state for free (and for README screenshots).
//
// Safety: when active, window.fetch is replaced by an ALLOW-LIST wrapper.
//  - Only the known GET endpoints below get a fake answer.
//  - Same-origin GET /i18n/*.json is passed to the real fetch (translations).
//  - EVERYTHING else (any method, any other path, cross-origin, unparsable) is blocked
//    and never reaches the real fetch. The app therefore cannot call /api/produce,
//    /api/compose, fal.ai or anything else while in demo mode.
// Extra params: &focus=<job status> picks the job shown in the stage tracker,
//               &draft=merging|ready|confirm|submitting|failed shows the pre-job stages.
// =====================================================================
(function (win, loc) {
  const params = new URLSearchParams(loc.search || '');
  if (params.get('demo') !== '1') return; // normal mode: do nothing at all

  const realFetch = win.fetch;
  const startedAt = Date.now();

  // --- fake data -------------------------------------------------------
  const PRICE_PER_SEC = { ekonomik: 0.08, standart: 0.15, premium: 0.40, long: 0.24 }; // mirrors server.js (Lite, Fast, Seedance i2v measured; Premium not verified)
  function fakeCost(query) {
    const level = query.get('level') || 'standart';
    const dur = parseInt(String(query.get('duration') || '8s').replace('s', ''), 10) || 8;
    const pps = dur > 8 ? PRICE_PER_SEC.long : (PRICE_PER_SEC[level] || PRICE_PER_SEC.standart);
    const video = +(pps * dur).toFixed(2);
    const subtitle = 0.03; // flat per video (verified)
    const compose = query.get('compose') === '1' ? 0.04 : 0;
    return { video, subtitle, compose, total: +(video + subtitle + compose).toFixed(2) };
  }

  const LANGUAGES = {
    defaultLanguage: 'tr',
    longVideoLanguage: 'tr',
    longVideoNote: '',
    languages: [
      { code: 'tr', label: 'Türkçe' },
      { code: 'en', label: 'English' },
      { code: 'de', label: 'Deutsch' },
      { code: 'fr', label: 'Français' },
      { code: 'es', label: 'Español' },
      { code: 'ar', label: 'العربية' }
    ]
  };

  // photoUrl: null -> the UI draws a letter placeholder (no image request at all)
  const PERSONAS = [
    { id: 'demo-1', name: 'Emma', photoUrl: null },
    { id: 'demo-2', name: 'Liam', photoUrl: null },
    { id: 'demo-3', name: 'Sofia', photoUrl: null }
  ];

  const MIN = 60 * 1000;
  // errorCode mirrors server.js jobError(); the UI translates it, `error` is the raw fallback text
  function job(i, agoMs, product, style, level, duration, status, persona, error, errorCode) {
    const c = fakeCost(new URLSearchParams({ level, duration }));
    return {
      id: 'demo' + String(i).padStart(12, '0'),
      createdAt: new Date(startedAt - agoMs).toISOString(),
      product, benefit: '', style, level, duration, language: 'tr',
      personaName: persona, status, cost: c,
      videoUrl: null, subtitledUrl: null, error: error || null, errorCode: errorCode || null, errorVars: errorCode === 'job_rejected' ? { detail: error } : null
    };
  }
  // newest first (same order as the real server)
  const JOBS = [
    job(1, 12 * 1000,   'Glowly Serum',      'samimi-itiraf',   'standart', '8s',  'queued',     'Emma'),
    job(2, 95 * 1000,   'Nova Headphones',   'problem-cozum',   'premium',  '6s',  'generating', 'Liam'),
    job(3, 3.4 * MIN,   'Aurora Candle',     'luks-estetik',    'standart', '8s',  'subtitling', null),
    job(4, 25 * MIN,    'Pure Coffee',       'heyecanli-kesif', 'ekonomik', '4s',  'completed',  'Sofia'),
    job(5, 120 * MIN,   'Trail Bottle',      'uzman-tavsiyesi', 'standart', '10',  'partial',    null, 'Subtitle timeout; video URL is unsubtitled.', 'subtitle_timeout'),
    job(6, 180 * MIN,   'Bloom Skincare',    'once-sonra',      'premium',  '8s',  'rejected',   'Emma', 'Prompt rejected by fal (content/format). No charge. Try simpler prompt.', 'job_rejected'),
    job(7, 300 * MIN,   'Echo Speaker',      'komik-eglenceli', 'standart', '6s',  'error',      null, 'No video URL in result', 'job_no_video_url')
  ];

  // --- ?draft= / ?focus= ----------------------------------------------
  const DRAFT_TOKENS = { merging: 'draft:merging', ready: 'draft:ready', confirm: 'draft:confirm', submitting: 'draft:submitting', failed: 'draft:compose-error' };
  win.DEMO = {
    focus: params.get('focus') || null,
    draftToken: DRAFT_TOKENS[params.get('draft')] || null
  };

  // --- allow-list fetch wrapper ---------------------------------------
  const GET_ENDPOINTS = {
    '/api/health': () => ({ key: 'present' }),
    '/api/balance': () => ({ available: true, balance: 12.4 }),
    '/api/cost': (q) => fakeCost(q),
    '/api/languages': () => LANGUAGES,
    '/api/personas': () => PERSONAS,
    '/api/jobs': () => JOBS
  };

  function json(body, status) {
    return new Response(JSON.stringify(body), { status: status || 200, headers: { 'Content-Type': 'application/json' } });
  }
  function blocked() {
    const msg = typeof win.t === 'function' ? win.t('demo.blocked') : 'demo.blocked';
    return json({ error: msg }, 403);
  }

  win.fetch = function demoFetch(input, init) {
    let url, method;
    try {
      const isReq = typeof input === 'object' && input !== null && typeof input.url === 'string';
      url = new URL(isReq ? input.url : String(input), loc.href);
      method = String((init && init.method) || (isReq && input.method) || 'GET').toUpperCase();
    } catch {
      return Promise.resolve(blocked());
    }
    const sameOrigin = url.origin === loc.origin;
    const path = url.pathname;

    if (sameOrigin && method === 'GET' && Object.prototype.hasOwnProperty.call(GET_ENDPOINTS, path)) {
      return Promise.resolve(json(GET_ENDPOINTS[path](url.searchParams)));
    }
    if (sameOrigin && method === 'GET' && path.startsWith('/i18n/') && path.endsWith('.json')) {
      return realFetch.call(win, input, init); // translations only
    }
    return Promise.resolve(blocked());
  };
})(window, location);
