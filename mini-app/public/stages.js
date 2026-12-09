// Production stages: the single place that defines which stages exist and when each one
// is active / done / failed. app.js only reads this list and renders it.
//
// To add a new stage later (e.g. Script, Casting, Quality Control): add one row to STAGES
// (and its label to i18n/tr.json + en.json). Nothing else needs to change.
//
// A stage state is decided from a "token":
//   - for a real job:   the job's status        (queued, generating, subtitling, completed, ...)
//   - for a draft:      'draft:<step>' tokens   (set by app.js before a job exists)
// Stage fields:
//   id, i18n      identifier and i18n key of the stage name
//   views         where it is shown: 'draft' (before a job exists) and/or 'job'
//   when(ctx)     optional: extra condition for showing the stage
//   error / warning / active / done   tokens that put the stage in that state
//   notes         optional token -> i18n key for the small text under the stage name
//                 (default for job tokens: 'status.<token>')

(function (root) {
  const STAGES = [
    { id: 'compose', i18n: 'stage.compose', views: ['draft'], when: ctx => ctx.hasCompose,
      active: ['draft:merging'],
      done: ['draft:ready', 'draft:confirm', 'draft:submitting'],
      error: ['draft:compose-error'],
      notes: { 'draft:merging': 'compose.merging', 'draft:compose-error': 'compose.error' } },

    { id: 'approve', i18n: 'stage.approve', views: ['draft'],
      active: ['draft:ready', 'draft:confirm'],
      done: ['draft:submitting'],
      notes: { 'draft:ready': 'stage.note.awaitApproval', 'draft:confirm': 'produce.confirmHint' } },

    { id: 'queue', i18n: 'stage.queue', views: ['draft', 'job'],
      active: ['queued', 'draft:submitting'],
      done: ['generating', 'subtitling', 'completed', 'partial', 'rejected', 'mcp_error', 'error'],
      notes: { 'draft:submitting': 'produce.submitting' } },

    // rejected / mcp_error / error all happen while the video result is fetched, i.e. in this stage
    { id: 'generate', i18n: 'stage.generate', views: ['draft', 'job'],
      active: ['generating'],
      done: ['subtitling', 'completed', 'partial'],
      error: ['rejected', 'mcp_error', 'error'] },

    // partial = the subtitle step failed but the (unsubtitled) video exists
    { id: 'subtitle', i18n: 'stage.subtitle', views: ['draft', 'job'],
      active: ['subtitling'],
      done: ['completed'],
      warning: ['partial'] },

    { id: 'ready', i18n: 'stage.ready', views: ['draft', 'job'],
      done: ['completed', 'partial'] }
  ];

  // First match wins, in this order.
  const STATE_ORDER = ['error', 'warning', 'active', 'done'];

  function stageState(stage, token) {
    for (const state of STATE_ORDER) {
      if ((stage[state] || []).includes(token)) return state;
    }
    return 'pending';
  }

  // ctx = { view: 'draft' | 'job', token, hasCompose }
  // Returns the visible stages in order: [{ id, i18n, state, noteKey }]
  function resolve(ctx, stages) {
    return (stages || STAGES)
      .filter(s => s.views.includes(ctx.view) && (!s.when || s.when(ctx)))
      .map(s => {
        const state = stageState(s, ctx.token);
        const hasNote = state === 'active' || state === 'error' || state === 'warning';
        const noteKey = hasNote ? ((s.notes && s.notes[ctx.token]) || ('status.' + ctx.token)) : null;
        return { id: s.id, i18n: s.i18n, state, noteKey };
      });
  }

  // A job is "in progress" if some job-view stage is active for its status.
  function isActiveJob(status, stages) {
    return (stages || STAGES).some(s => s.views.includes('job') && (s.active || []).includes(status));
  }

  const api = { STAGES, stageState, resolve, isActiveJob };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.StageModel = api;
})(typeof window !== 'undefined' ? window : globalThis);
