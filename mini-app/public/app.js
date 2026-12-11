// UGC Video Studio mini-app frontend

const els = {
  health: document.getElementById('health'),
  product: document.getElementById('product'),
  benefit: document.getElementById('benefit'),
  style: document.getElementById('style'),
  duration: document.getElementById('duration'),
  level: document.getElementById('level'),
  language: document.getElementById('language'),
  languageNote: document.getElementById('languageNote'),
  image: document.getElementById('image'),
  imageStatus: document.getElementById('imageStatus'),
  dialog: document.getElementById('dialog'),
  costTotal: document.getElementById('costTotal'),
  costBreakdown: document.getElementById('costBreakdown'),
  produceBtn: document.getElementById('produceBtn'),
  produceMsg: document.getElementById('produceMsg'),
  jobs: document.getElementById('jobs'),
  personaName: document.getElementById('personaName'),
  personaPhoto: document.getElementById('personaPhoto'),
  personaSaveBtn: document.getElementById('personaSaveBtn'),
  personaMsg: document.getElementById('personaMsg'),
  personaList: document.getElementById('personaList'),
  personaSelector: document.getElementById('personaSelector'),
  composePreview: document.getElementById('composePreview'),
  composeImage: document.getElementById('composeImage'),
  composeApproveBtn: document.getElementById('composeApproveBtn'),
  composeRetryBtn: document.getElementById('composeRetryBtn'),
  composeMsg: document.getElementById('composeMsg'),
  activity: document.getElementById('activity'),
  activityCount: document.getElementById('activityCount'),
  balancePill: document.getElementById('balancePill'),
  balanceAmount: document.getElementById('balanceAmount'),
  pageTitle: document.getElementById('pageTitle'),
  produceLabel: document.getElementById('produceLabel'),
  uploadDrop: document.getElementById('uploadDrop'),
  imageThumb: document.getElementById('imageThumb'),
  imagePreview: document.getElementById('imagePreview'),
  imageClear: document.getElementById('imageClear'),
  summaryLine: document.getElementById('summaryLine'),
  jobsCount: document.getElementById('jobsCount'),
  stageSlot: document.getElementById('stageSlot'),
  demoBadge: document.getElementById('demoBadge')
};

let uploadedImageUrl = null;
let selectedPersonaId = '';
let composedImageUrl = null;
let composeApproved = false;
let currentBalance = null; // null = unknown, number = balance in dollars
let lastEstimatedCost = 0;
let lastCost = { video: 1.2, subtitle: 0.03, compose: 0 };
let cachedPersonas = [];
let cachedJobs = [];
// Draft state (before a job exists), read by the stage tracker
let composeBusy = false;
let composeFailed = false;
let submittingNow = false;

// === Navigation (sidebar menu + any [data-tab] link) ===
function showPage(target) {
  document.querySelectorAll('.nav-item[data-tab]').forEach(item => {
    const isActive = item.dataset.tab === target;
    item.classList.toggle('active', isActive);
    if (isActive) item.setAttribute('aria-current', 'page'); else item.removeAttribute('aria-current');
  });
  document.querySelectorAll('.page').forEach(p => {
    const isActive = p.id === 'tab-' + target;
    p.classList.toggle('active', isActive);
    p.hidden = !isActive;
  });
  i18n.set(els.pageTitle, 'page.' + target);
}
document.querySelectorAll('[data-tab]').forEach(btn => {
  btn.addEventListener('click', () => showPage(btn.dataset.tab));
});

// Persona photo fallback: if the photo cannot load, show the first letter of the name
function attachPhotoFallbacks(root) {
  root.querySelectorAll('img[data-fallback]').forEach(img => {
    img.addEventListener('error', () => {
      const span = document.createElement('span');
      span.className = 'persona-initial';
      span.textContent = img.dataset.fallback;
      img.replaceWith(span);
    }, { once: true });
  });
}
function initialOf(name) {
  return (String(name || '').trim().charAt(0) || '?').toLocaleUpperCase();
}
// Photo markup for a persona. The server does not send photoUrl, so the default is the photo endpoint;
// an explicit photoUrl (null = none) is honoured, which lets demo data avoid any image request.
function personaImg(p) {
  const src = ('photoUrl' in p) ? p.photoUrl : '/api/personas/' + p.id + '/photo';
  if (!src) return '<span class="persona-initial">' + escapeHtml(initialOf(p.name)) + '</span>';
  return '<img src="' + src + '" alt="" data-fallback="' + escapeHtml(initialOf(p.name)) + '" />';
}

// === Message helpers ===
// Translated message (key from i18n json)
function showProduceMsg(key, vars, type) {
  i18n.set(els.produceMsg, key, vars);
  els.produceMsg.className = 'msg produce-msg' + (type ? ' ' + type : '');
}

function showProduceErrorKey(key, vars) {
  i18n.set(els.produceMsg, key, vars);
  els.produceMsg.className = 'msg produce-msg error';
}

// Raw text (server / network message), not translated
function showProduceError(text) {
  i18n.raw(els.produceMsg, text);
  els.produceMsg.className = 'msg produce-msg error';
}

// Server error codes (server.js sendError / jobError) -> i18n keys.
// A body without a known code (old job records, demo block, unknown codes) falls back to its raw `error` text.
const ERROR_KEYS = {
  persona_photo_required: 'err.personaPhotoRequired',
  persona_name_required: 'err.personaNameRequired',
  persona_not_found: 'err.personaNotFound',
  persona_photo_missing: 'err.personaPhotoMissing',
  compose_persona_required: 'err.composePersonaRequired',
  compose_image_required: 'err.composeImageRequired',
  compose_no_url: 'err.composeNoUrl',
  compose_failed: 'err.composeFailed',
  compose_timeout: 'err.composeTimeout',
  upload_no_file: 'err.uploadNoFile',
  invalid_duration: 'err.invalidDuration',
  file_too_large: 'err.fileTooLarge',
  upload_invalid: 'err.uploadInvalid',
  invalid_request: 'err.invalidRequest',
  job_rejected: 'err.jobRejected',
  job_invalid_input: 'err.jobInvalidInput',
  job_result_unavailable: 'err.jobResultUnavailable',
  job_result_error: 'err.jobResultError',
  job_no_video_url: 'err.jobNoVideoUrl',
  job_unexpected_status: 'err.jobUnexpectedStatus',
  subtitle_failed: 'err.subtitleFailed',
  subtitle_status: 'err.subtitleStatus',
  subtitle_timeout: 'err.subtitleTimeout',
  subtitle_error: 'err.subtitleError',
  server_error: 'err.serverError'
};
function serverErrorKey(body) {
  const key = body && body.errorCode && ERROR_KEYS[body.errorCode];
  return key && i18n.has(key) ? key : null;
}
// Error from a server response: translated (follows language switches) when coded, else raw text, else fallbackKey.
function showServerError(el, body, fallbackKey) {
  const key = serverErrorKey(body);
  if (key) i18n.set(el, key, body.errorVars || undefined);
  else if (body && body.error) i18n.raw(el, body.error);
  else i18n.set(el, fallbackKey);
}
// Error text stored on a job record (same fallback rule)
function jobErrorText(j) {
  const key = serverErrorKey(j);
  return key ? t(key, j.errorVars || undefined) : j.error;
}

function clearProduceMsg() {
  i18n.raw(els.produceMsg, '');
  els.produceMsg.className = 'msg produce-msg';
}

// === Balance ===
async function refreshBalance() {
  try {
    const r = await fetch('/api/balance');
    const j = await r.json();
    if (j.available && typeof j.balance === 'number') {
      currentBalance = j.balance;
      els.balanceAmount.textContent = '$' + j.balance.toFixed(2);
      if (window.DEMO) { // demo mode: never show a fake dollar amount
        els.balanceAmount.setAttribute('data-i18n', 'demo.balance');
        els.balanceAmount.textContent = t('demo.balance');
      }
      els.balancePill.style.display = 'inline-flex';
      // Color by level
      els.balancePill.classList.remove('low', 'empty');
      if (j.balance <= 0) els.balancePill.classList.add('empty');
      else if (j.balance < 5) els.balancePill.classList.add('low');
      checkBalanceSufficiency();
    } else {
      currentBalance = null;
      els.balancePill.style.display = 'none';
    }
  } catch {
    currentBalance = null;
    els.balancePill.style.display = 'none';
  }
}

function checkBalanceSufficiency() {
  if (currentBalance === null) return; // Unknown balance — don't block
  if (currentBalance < lastEstimatedCost) {
    els.produceBtn.disabled = true;
    showProduceErrorKey('balance.insufficient', { balance: currentBalance.toFixed(2), cost: lastEstimatedCost.toFixed(2) });
  } else if (els.produceMsg.dataset.i18n === 'balance.insufficient') {
    els.produceBtn.disabled = false;
    clearProduceMsg();
  }
}

// === Health check ===
async function checkHealth() {
  try {
    const r = await fetch('/api/health');
    const j = await r.json();
    if (j.key === 'present') { i18n.set(els.health, 'health.ok'); els.health.className = 'health ok'; }
    else { i18n.set(els.health, 'health.keyMissing'); els.health.className = 'health bad'; }
  } catch {
    i18n.set(els.health, 'health.down');
    els.health.className = 'health bad';
  }
}

// === Cost ===
function needsCompose() {
  return selectedPersonaId !== '' && els.image.files.length > 0;
}
function renderCostBreakdown() {
  const parts = [t('cost.video', { amount: lastCost.video.toFixed(2) }), t('cost.subtitle', { amount: lastCost.subtitle.toFixed(3) })];
  if (lastCost.compose > 0) parts.push(t('cost.compose', { amount: lastCost.compose.toFixed(2) }));
  els.costBreakdown.textContent = parts.join(' + ');
}
async function updateCost() {
  const level = els.level.value;
  const duration = els.duration.value;
  const compose = needsCompose() ? '1' : '';
  // Same rule as /api/produce: a persona photo, a composed image or an uploaded image all mean image-to-video.
  const hasImage = selectedPersonaId !== '' || !!uploadedImageUrl;
  const r = await fetch('/api/cost?level=' + level + '&duration=' + duration + '&compose=' + compose + '&image=' + (hasImage ? '1' : ''));
  const j = await r.json();
  const [int, dec] = j.total.toFixed(2).split('.');
  els.costTotal.innerHTML = '$ ' + int + '<span class="cost-dec">.' + dec + '</span>';
  lastCost = { video: j.video, subtitle: j.subtitle, compose: j.compose };
  renderCostBreakdown();
  lastEstimatedCost = j.total;
  checkBalanceSufficiency();
}

['change', 'input'].forEach(ev => {
  els.level.addEventListener(ev, updateCost);
  els.duration.addEventListener(ev, updateCost);
});

// === Video language (speech + subtitles), options come from /api/languages ===
let languageConfig = null;
let preferredLanguage = '';

async function loadLanguages() {
  try {
    const r = await fetch('/api/languages');
    languageConfig = await r.json();
    els.language.innerHTML = '';
    languageConfig.languages.forEach(l => {
      const opt = document.createElement('option');
      opt.value = l.code;
      opt.textContent = l.label;
      els.language.appendChild(opt);
    });
    preferredLanguage = languageConfig.defaultLanguage;
    els.language.value = preferredLanguage;
    applyLongVideoLock();
    updateSelectTitles();
    renderJobs(cachedJobs); // language names are now known
  } catch (e) {
    console.error('languages load failed', e);
  }
}

// Videos longer than 8s use Seedance, which is locked to the long-video language for now.
function applyLongVideoLock() {
  if (!languageConfig) return;
  const isLong = parseInt(String(els.duration.value).replace('s', ''), 10) > 8;
  if (isLong) {
    els.language.value = languageConfig.longVideoLanguage;
    els.language.disabled = true;
    i18n.set(els.languageNote, 'form.longVideoNote'); // UI-language note (server's longVideoNote is Turkish-only)
    els.languageNote.style.display = '';
  } else {
    els.language.disabled = false;
    els.language.value = preferredLanguage;
    i18n.raw(els.languageNote, '');
    els.languageNote.style.display = 'none';
  }
}

els.language.addEventListener('change', () => { preferredLanguage = els.language.value; });
els.duration.addEventListener('change', applyLongVideoLock);

// === Personas ===
els.personaPhoto.addEventListener('change', () => {
  const hasFile = els.personaPhoto.files.length > 0;
  els.personaPhoto.closest('.persona-photo-label').classList.toggle('has-file', hasFile);
});

els.personaSaveBtn.addEventListener('click', async () => {
  const name = els.personaName.value.trim();
  const photo = els.personaPhoto.files[0];
  i18n.raw(els.personaMsg, '');
  els.personaMsg.className = 'msg';

  if (!name) { els.personaMsg.className = 'msg error'; i18n.set(els.personaMsg, 'persona.nameRequired'); return; }
  if (!photo) { els.personaMsg.className = 'msg error'; i18n.set(els.personaMsg, 'persona.photoRequired'); return; }

  const fd = new FormData();
  fd.append('name', name);
  fd.append('photo', photo);

  els.personaSaveBtn.disabled = true;
  i18n.set(els.personaSaveBtn, 'persona.saving');
  try {
    const r = await fetch('/api/personas', { method: 'POST', body: fd });
    const j = await r.json();
    if (j.id) {
      els.personaMsg.className = 'msg success';
      i18n.set(els.personaMsg, 'persona.added', { name: j.name });
      els.personaName.value = '';
      els.personaPhoto.value = '';
      els.personaPhoto.closest('.persona-photo-label').classList.remove('has-file');
      await refreshPersonas();
    } else {
      els.personaMsg.className = 'msg error';
      showServerError(els.personaMsg, j, 'persona.error');
    }
  } catch (e) {
    els.personaMsg.className = 'msg error';
    i18n.raw(els.personaMsg, e.message);
  } finally {
    els.personaSaveBtn.disabled = false;
    i18n.set(els.personaSaveBtn, 'persona.save');
  }
});

function renderPersonaList(personas) {
  if (!personas.length) {
    els.personaList.innerHTML = '<div class="empty" data-i18n="persona.empty">' + t('persona.empty') + '</div>';
    return;
  }
  els.personaList.innerHTML = personas.map(p =>
    '<div class="persona-card" data-id="' + p.id + '">' +
      '<span class="persona-thumb">' + personaImg(p) + '</span>' +
      '<span class="persona-name">' + escapeHtml(p.name) + '</span>' +
      '<button type="button" class="persona-delete" data-id="' + p.id + '" title="' + t('persona.deleteTitle') + '" aria-label="' + t('persona.deleteTitle') + '">&times;</button>' +
    '</div>'
  ).join('');
  attachPhotoFallbacks(els.personaList);

  els.personaList.querySelectorAll('.persona-delete').forEach(btn => {
    btn.addEventListener('click', async (e) => {
      e.stopPropagation();
      if (!confirm(t('persona.deleteConfirm', { name: btn.closest('.persona-card').querySelector('.persona-name').textContent }))) return;
      await fetch('/api/personas/' + btn.dataset.id, { method: 'DELETE' });
      if (selectedPersonaId === btn.dataset.id) {
        selectedPersonaId = '';
      }
      await refreshPersonas();
    });
  });
}

const CHECK_ICON = '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';

function renderPersonaSelector(personas) {
  // If the selected persona was deleted, fall back to AI
  if (selectedPersonaId !== '' && !personas.some(p => p.id === selectedPersonaId)) selectedPersonaId = '';

  const option = (id, thumb, name) =>
    '<label class="persona-option' + (selectedPersonaId === id ? ' selected' : '') + '" data-id="' + id + '">' +
      '<input type="radio" name="persona" value="' + id + '" ' + (selectedPersonaId === id ? 'checked' : '') + ' />' +
      thumb +
      '<span class="persona-check" aria-hidden="true">' + CHECK_ICON + '</span>' +
      '<span class="persona-option-name">' + name + '</span>' +
    '</label>';

  const aiOption = option('', '<span class="persona-thumb ai-thumb" aria-hidden="true">AI</span>', t('persona.ai'));
  const personaOptions = personas.map(p => option(
    p.id,
    '<span class="persona-thumb">' + personaImg(p) + '</span>',
    escapeHtml(p.name)
  )).join('');

  els.personaSelector.innerHTML = aiOption + personaOptions;
  attachPhotoFallbacks(els.personaSelector);

  els.personaSelector.querySelectorAll('input[name=persona]').forEach(radio => {
    radio.addEventListener('change', () => {
      if (!radio.checked) return;
      selectedPersonaId = radio.value;
      els.personaSelector.querySelectorAll('.persona-option').forEach(o => o.classList.toggle('selected', o.dataset.id === selectedPersonaId));
      updateImageFieldState();
    });
  });
}

function updateImageFieldState() {
  els.image.disabled = false;
  if (selectedPersonaId !== '' && els.image.files.length > 0) {
    i18n.set(els.imageStatus, 'image.willCompose');
  } else if (selectedPersonaId !== '') {
    i18n.set(els.imageStatus, 'image.personaFrame');
  } else {
    i18n.raw(els.imageStatus, '');
  }
  resetCompose();
  updateCost();
}

async function refreshPersonas() {
  try {
    const r = await fetch('/api/personas');
    const personas = await r.json();
    cachedPersonas = personas;
    renderPersonaList(personas);
    renderPersonaSelector(personas);
    updateImageFieldState();
  } catch {}
}

// === Image upload ===
els.image.addEventListener('change', async () => {
  resetCompose();
  const f = els.image.files[0];
  if (!f) { uploadedImageUrl = null; updateImageFieldState(); return; }

  if (selectedPersonaId !== '') {
    i18n.set(els.imageStatus, 'image.willComposeHint');
    uploadedImageUrl = null;
    updateCost();
    showComposeButton();
    return;
  }

  i18n.set(els.imageStatus, 'image.uploading');
  const fd = new FormData();
  fd.append('file', f);
  try {
    const r = await fetch('/api/upload', { method: 'POST', body: fd });
    const j = await r.json();
    if (j.url) { uploadedImageUrl = j.url; i18n.set(els.imageStatus, 'image.uploaded'); }
    else if (serverErrorKey(j)) { showServerError(els.imageStatus, j); }
    else if (j.error) { i18n.set(els.imageStatus, 'image.uploadError', { error: j.error }); }
    else { i18n.set(els.imageStatus, 'image.uploadErrorUnknown'); }
  } catch (e) { i18n.set(els.imageStatus, 'image.uploadError', { error: e.message }); }
  updateCost();
});

// Local thumbnail of the chosen image (no upload, no cost) + remove button + drag highlight
let previewObjectUrl = null;
function updateImagePreview() {
  if (previewObjectUrl) { URL.revokeObjectURL(previewObjectUrl); previewObjectUrl = null; }
  const f = els.image.files[0];
  if (f) {
    previewObjectUrl = URL.createObjectURL(f);
    els.imagePreview.src = previewObjectUrl;
    els.imageThumb.hidden = false;
  } else {
    els.imagePreview.removeAttribute('src');
    els.imageThumb.hidden = true;
  }
}
els.image.addEventListener('change', updateImagePreview);

els.imageClear.addEventListener('click', () => {
  els.image.value = '';
  els.image.dispatchEvent(new Event('change'));
  els.image.focus();
});

const uploadZone = els.uploadDrop.closest('.upload-zone');
['dragenter', 'dragover'].forEach(ev => els.uploadDrop.addEventListener(ev, () => uploadZone.classList.add('is-dragover')));
['dragleave', 'drop'].forEach(ev => els.uploadDrop.addEventListener(ev, () => uploadZone.classList.remove('is-dragover')));

// === Summary line (selected style · duration · quality, taken from the visible option text) ===
function selectedText(select) {
  const opt = select.options[select.selectedIndex];
  return opt ? opt.textContent : '';
}
// Full selected value as tooltip, for when a long value is shortened with "..."
function updateSelectTitles() {
  [els.language, els.style, els.duration, els.level].forEach(s => { s.title = selectedText(s); });
}
function renderSummary() {
  els.summaryLine.textContent = [selectedText(els.style), selectedText(els.duration), selectedText(els.level)].join(' · ');
  updateSelectTitles();
}
[els.style, els.duration, els.level].forEach(s => s.addEventListener('change', renderSummary));
els.language.addEventListener('change', updateSelectTitles);

// === Compose (persona + product image) ===
function resetCompose() {
  composedImageUrl = null;
  composeApproved = false;
  composeFailed = false;
  els.composePreview.style.display = 'none';
  els.composeImage.src = '';
  i18n.raw(els.composeMsg, '');
  renderStageTracker();
}

function showComposeButton() {
  if (selectedPersonaId !== '' && els.image.files.length > 0) {
    els.composePreview.style.display = 'block';
    els.composeImage.src = '';
    i18n.set(els.composeMsg, 'compose.hint');
    composeApproved = false;
  }
}

async function runCompose() {
  if (!selectedPersonaId || !els.image.files[0]) return;
  els.composePreview.style.display = 'block';
  i18n.set(els.composeMsg, 'compose.merging');
  els.composeMsg.className = 'msg';
  els.composeApproveBtn.disabled = true;
  els.composeRetryBtn.disabled = true;
  composeBusy = true;
  composeFailed = false;
  renderStageTracker();

  const fd = new FormData();
  fd.append('personaId', selectedPersonaId);
  fd.append('productImage', els.image.files[0]);

  try {
    const r = await fetch('/api/compose', { method: 'POST', body: fd });
    const j = await r.json();
    if (j.url) {
      composedImageUrl = j.url;
      composeApproved = false;
      els.composeImage.src = j.url;
      i18n.set(els.composeMsg, 'compose.ready');
      els.composeMsg.className = 'msg success';
    } else {
      showServerError(els.composeMsg, j, 'compose.error');
      els.composeMsg.className = 'msg error';
      composeFailed = true;
    }
  } catch (e) {
    i18n.raw(els.composeMsg, e.message);
    els.composeMsg.className = 'msg error';
    composeFailed = true;
  } finally {
    els.composeApproveBtn.disabled = false;
    els.composeRetryBtn.disabled = false;
    composeBusy = false;
    renderStageTracker();
  }
}

els.composeApproveBtn.addEventListener('click', async () => {
  if (!composedImageUrl) return;
  composeApproved = true;
  i18n.set(els.composeMsg, 'compose.approved');
  els.composeMsg.className = 'msg success';
  // Auto-trigger produce after compose approval
  await submitProduce();
});

els.composeRetryBtn.addEventListener('click', () => {
  composedImageUrl = null;
  composeApproved = false;
  runCompose();
});

// === Produce ===
els.product.addEventListener('input', () => {
  if (els.product.value.trim()) els.product.removeAttribute('aria-invalid');
});

let produceConfirmPending = false;
let produceConfirmTimer = null;

async function submitProduce() {
  const product = els.product.value.trim();
  if (!product) {
    showProduceErrorKey('produce.productRequired');
    els.product.setAttribute('aria-invalid', 'true');
    // Switch to create tab so user sees the field
    document.querySelector('[data-tab="create"]').click();
    els.product.focus();
    return;
  }

  els.produceBtn.disabled = true;
  i18n.set(els.produceLabel, 'produce.sending');
  showProduceMsg('produce.submitting');
  submittingNow = true;
  renderStageTracker();
  try {
    const body = {
      product,
      benefit: els.benefit.value.trim(),
      style: els.style.value,
      level: els.level.value,
      duration: els.duration.value,
      language: els.language.value,
      dialog: els.dialog.value.trim(),
      imageUrl: (selectedPersonaId && !composeApproved) ? '' : uploadedImageUrl,
      personaId: selectedPersonaId || '',
      composedImageUrl: composeApproved ? composedImageUrl : ''
    };
    const r = await fetch('/api/produce', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    const j = await r.json();
    if (j.jobId) {
      showProduceMsg('produce.queued', { id: j.jobId.slice(0,6) }, 'success');
      resetCompose();
      await refreshJobs();
    } else {
      showServerError(els.produceMsg, j, 'produce.unknownError');
      els.produceMsg.className = 'msg produce-msg error';
    }
  } catch (e) {
    showProduceError(e.message);
  } finally {
    els.produceBtn.disabled = false;
    i18n.set(els.produceLabel, 'produce.button');
    produceConfirmPending = false;
    submittingNow = false;
    renderStageTracker();
  }
}

els.produceBtn.addEventListener('click', async () => {
  // If compose is needed but not done yet
  if (needsCompose() && !composeApproved) {
    if (!composedImageUrl) {
      showProduceMsg('produce.composing');
      els.produceBtn.disabled = true;
      i18n.set(els.produceLabel,'compose.merging');
      await runCompose();
      els.produceBtn.disabled = false;
      i18n.set(els.produceLabel,'produce.button');
      if (!composedImageUrl) return;
    }
    showProduceMsg('produce.approveCompose');
    return;
  }

  // Two-step confirmation: first click → "Onayla: $X.XX", second click → submit
  if (!produceConfirmPending) {
    produceConfirmPending = true;
    i18n.set(els.produceLabel,'produce.confirm', { cost: els.costTotal.textContent.trim() });
    els.produceBtn.classList.add('confirm-state');
    showProduceMsg('produce.confirmHint');
    renderStageTracker();
    // Auto-reset after 5 seconds if not confirmed
    clearTimeout(produceConfirmTimer);
    produceConfirmTimer = setTimeout(() => {
      produceConfirmPending = false;
      i18n.set(els.produceLabel,'produce.button');
      els.produceBtn.classList.remove('confirm-state');
      i18n.raw(els.produceMsg, '');
      renderStageTracker();
    }, 5000);
    return;
  }

  // Second click — confirmed
  clearTimeout(produceConfirmTimer);
  produceConfirmPending = false;
  els.produceBtn.classList.remove('confirm-state');
  await submitProduce();
});

// === Jobs ===
function statusLabel(status) {
  return i18n.has('status.' + status) ? t('status.' + status) : status;
}

const STATUS_ICONS = {
  queued: '⏳',
  generating: '🎬',
  subtitling: '✍️',
  completed: '✅',
  partial: '⚠️',
  rejected: '🚫',
  mcp_error: '⚠️',
  error: '❌'
};

function timeAgo(dateStr) {
  const diff = Date.now() - new Date(dateStr).getTime();
  const secs = Math.floor(diff / 1000);
  if (secs < 60) return t('time.now');
  const mins = Math.floor(secs / 60);
  if (mins < 60) return t('time.min', { n: mins });
  const hours = Math.floor(mins / 60);
  if (hours < 24) return t('time.hour', { n: hours });
  const days = Math.floor(hours / 24);
  return t('time.day', { n: days });
}

// Readable labels for raw values stored on a job (display only; unknown values stay as they are)
function styleLabel(slug) {
  return i18n.has('style.' + slug) ? t('style.' + slug) : String(slug || '');
}
function levelLabel(slug) {
  return i18n.has('level.' + slug) ? t('level.' + slug) : String(slug || '');
}
function durationLabel(d) {
  const n = parseInt(String(d), 10);
  return Number.isNaN(n) ? String(d || '') : t('duration.seconds', { n });
}
function languageLabel(code) {
  const c = code || (languageConfig && languageConfig.defaultLanguage) || '';
  const found = languageConfig && languageConfig.languages.find(l => l.code === c);
  return found ? found.label : String(c).toUpperCase();
}
function personaLabel(j) {
  return j.personaName || t('jobs.personaAi');
}
function jobDateText(dateStr) {
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleString(i18n.getLang(), { dateStyle: 'medium', timeStyle: 'short' });
}

// Placeholder text for a card that has no playable video (literal keys so check.js can see them)
function jobHint(j) {
  switch (j.status) {
    case 'queued': return t('jobs.hint.queued');
    case 'generating': return t('jobs.hint.generating');
    case 'subtitling': return t('jobs.hint.subtitling');
    case 'rejected': return t('jobs.hint.rejected');
    case 'mcp_error': return t('jobs.hint.mcp_error');
    case 'error': return t('jobs.hint.error');
    case 'completed':
    case 'partial':
      return window.DEMO ? t('jobs.hint.demo') : t('jobs.hint.noVideo');
    default: return '';
  }
}

function jobVideoHtml(j, videoUrl) {
  if (videoUrl) {
    return '<div class="job-video"><video src="' + escapeHtml(videoUrl) + '" controls preload="metadata" playsinline></video></div>';
  }
  const hint = jobHint(j);
  return '<div class="job-video job-video-empty status-' + j.status + '">' +
    '<span class="job-video-icon" aria-hidden="true">' + (STATUS_ICONS[j.status] || '●') + '</span>' +
    '<span class="job-video-status">' + statusLabel(j.status) + '</span>' +
    (hint ? '<span class="job-video-hint">' + escapeHtml(hint) + '</span>' : '') +
  '</div>';
}

function renderJobs(jobs) {
  els.jobsCount.textContent = jobs.length ? String(jobs.length) : '';
  if (!jobs.length) { els.jobs.innerHTML = '<div class="empty" data-i18n="jobs.empty">' + t('jobs.empty') + '</div>'; return; }
  els.jobs.innerHTML = jobs.map(j => {
    const videoUrl = window.JobsView.playableUrl(j, !!window.DEMO);
    const errorBlock = j.error ? '<div class="job-error">' + escapeHtml(jobErrorText(j)) + '</div>' : '';
    const downloadBtn = videoUrl ? '<a href="' + escapeHtml(videoUrl) + '" download="' + escapeHtml((j.product || 'video') + '-' + j.id.slice(0,6)) + '.mp4">' + t('jobs.download') + '</a>' : '';
    const openBtn = videoUrl ? '<a href="' + escapeHtml(videoUrl) + '" target="_blank" rel="noopener">' + t('jobs.open') + '</a>' : '';
    const when = jobDateText(j.createdAt);
    const sub = [
      when ? '<time datetime="' + escapeHtml(j.createdAt) + '" title="' + escapeHtml(timeAgo(j.createdAt)) + '">' + escapeHtml(when) + '</time>' : '',
      '<span>' + escapeHtml(personaLabel(j)) + '</span>',
      '<span>' + escapeHtml(languageLabel(j.language)) + '</span>'
    ].filter(Boolean).join('<span class="job-sep" aria-hidden="true">·</span>');
    return '<div class="job-card">' +
      jobVideoHtml(j, videoUrl) +
      '<div class="job-meta">' +
        '<div class="job-head">' +
          '<div class="title" dir="auto">' + escapeHtml(j.product || t('jobs.defaultProduct')) + '</div>' +
          '<span class="status ' + j.status + '">' + statusLabel(j.status) + '</span>' +
        '</div>' +
        '<div class="job-sub">' + sub + '</div>' +
        stagesCompactHtml(j) +
        '<div class="tags">' +
          '<span class="tag">' + escapeHtml(styleLabel(j.style)) + '</span>' +
          '<span class="tag">' + escapeHtml(durationLabel(j.duration)) + '</span>' +
          '<span class="tag">' + escapeHtml(levelLabel(j.level)) + '</span>' +
          '<span class="tag">$' + (j.cost?.total || 0).toFixed(2) + '</span>' +
        '</div>' +
      '</div>' +
      errorBlock +
      '<div class="job-actions">' +
        openBtn + downloadBtn +
        '<button class="delete" data-id="' + escapeHtml(j.id) + '">' + t('jobs.delete') + '</button>' +
      '</div>' +
    '</div>';
  }).join('');
  els.jobs.querySelectorAll('button.delete').forEach(b => {
    b.addEventListener('click', async () => {
      if (!confirm(t('jobs.confirmDelete'))) return;
      await fetch('/api/jobs/' + b.dataset.id, { method: 'DELETE' });
      refreshJobs();
    });
  });
  tickElapsed();
}

// === Production stage tracker ===
// The stage list itself lives in stages.js (window.StageModel); this section only renders it.
const { resolve: resolveStages, isActiveJob } = window.StageModel;

const STAGE_GLYPHS = {
  pending: '',
  active: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8" stroke-dasharray="14 40"/></svg>',
  done: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5.5 12.5l4.5 4.5 8.5-9"/></svg>',
  error: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 7l10 10M17 7L7 17"/></svg>',
  warning: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 6.5v7.5M12 17.5v.5"/></svg>'
};
const DRAFT_COMPOSE_TOKENS = ['draft:merging', 'draft:ready', 'draft:compose-error'];

// Which draft step (before a job exists) is in progress? null = none.
function draftToken() {
  if (window.DEMO && window.DEMO.draftToken) return window.DEMO.draftToken;
  if (submittingNow) return 'draft:submitting';
  if (composeBusy) return 'draft:merging';
  if (produceConfirmPending) return 'draft:confirm';
  if (needsCompose() && composedImageUrl && !composeApproved) return 'draft:ready';
  if (needsCompose() && composeFailed) return 'draft:compose-error';
  return null;
}

// Newest active job, else the latest one (demo: ?focus=<status> picks a job).
function pickFocusJob(jobs) {
  if (window.DEMO && window.DEMO.focus) {
    const f = jobs.find(j => j.status === window.DEMO.focus);
    if (f) return f;
  }
  return jobs.find(j => isActiveJob(j.status)) || jobs[0] || null;
}

function formatElapsed(ms) {
  const total = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const mm = String(m).padStart(2, '0'), ss = String(s).padStart(2, '0');
  return h > 0 ? h + ':' + mm + ':' + ss : mm + ':' + ss;
}
// Only text is updated (no re-render), once a second
function tickElapsed() {
  document.querySelectorAll('[data-since]').forEach(el => {
    const ms = Date.now() - new Date(el.dataset.since).getTime();
    el.textContent = t('stage.elapsed', { time: formatElapsed(ms) });
  });
}

function stageText(stage) {
  return t(stage.i18n) + ' — ' + t('stage.state.' + stage.state);
}

function stageRowsHtml(stages, job) {
  return stages.map(s => {
    const noteText = s.noteKey && i18n.has(s.noteKey) ? t(s.noteKey) : '';
    const detail = job && job.error && (s.state === 'error' || s.state === 'warning')
      ? '<span class="stage-detail">' + escapeHtml(jobErrorText(job)) + '</span>' : '';
    return '<li class="stage stage-' + s.state + '"' + (s.state === 'active' ? ' aria-current="step"' : '') + '>' +
      '<span class="stage-icon" aria-hidden="true">' + STAGE_GLYPHS[s.state] + '</span>' +
      '<span class="stage-body">' +
        '<span class="stage-name">' + t(s.i18n) + '</span>' +
        '<span class="sr-only"> — ' + t('stage.state.' + s.state) + '</span>' +
        (noteText ? '<span class="stage-note">' + noteText + '</span>' : '') +
        detail +
      '</span>' +
    '</li>';
  }).join('');
}

function stageCardHtml(view, token, job) {
  const stages = resolveStages({ view, token, hasCompose: DRAFT_COMPOSE_TOKENS.includes(token) || needsCompose() });
  const badge = job ? '<span class="status ' + job.status + '">' + statusLabel(job.status) + '</span>' : '';
  const title = job ? escapeHtml(job.product || t('jobs.defaultProduct')) : t('stage.draft');
  const elapsed = job && isActiveJob(job.status) ? '<span class="stage-elapsed" data-since="' + job.createdAt + '"></span>' : '';
  return '<section class="stage-card" aria-label="' + t('stage.title') + '">' +
    '<div class="stage-card-head"><h3 class="stage-card-label">' + t('stage.title') + '</h3>' + badge + '</div>' +
    '<div class="stage-card-meta"><span class="stage-card-title">' + title + '</span>' + elapsed + '</div>' +
    '<ol class="stages">' + stageRowsHtml(stages, job) + '</ol>' +
  '</section>';
}

let lastStageHtml = '';
function renderStageTracker() {
  if (!els.stageSlot) return;
  const token = draftToken();
  let html = '';
  if (token) {
    html = stageCardHtml('draft', token, null);
  } else {
    const job = pickFocusJob(cachedJobs);
    if (job) html = stageCardHtml('job', job.status, job);
  }
  if (html !== lastStageHtml) {
    lastStageHtml = html;
    els.stageSlot.innerHTML = html; // empty string leaves the slot empty (hidden by CSS)
  }
  tickElapsed();
}

// Compact version for the job cards (Videolarım): only the stages that exist for a job
function stagesCompactHtml(job) {
  const stages = resolveStages({ view: 'job', token: job.status });
  const current = stages.find(s => s.state === 'active' || s.state === 'error' || s.state === 'warning');
  const dots = stages.map(s =>
    '<li class="stage stage-' + s.state + '" title="' + stageText(s) + '">' +
      '<span class="stage-icon" aria-hidden="true">' + STAGE_GLYPHS[s.state] + '</span>' +
      '<span class="sr-only">' + stageText(s) + '</span>' +
    '</li>'
  ).join('');
  const label = current ? '<span>' + t(current.i18n) + '</span>' : '';
  const elapsed = isActiveJob(job.status) ? '<span data-since="' + job.createdAt + '"></span>' : '';
  return '<ol class="stages stages-compact" aria-label="' + t('stage.title') + '">' + dots + '</ol>' +
    (label || elapsed ? '<div class="stages-compact-note">' + label + elapsed + '</div>' : '');
}

function renderActivity(jobs) {
  els.activityCount.innerHTML = '<span>' + jobs.length + '</span><span class="activity-count-label">' + t('activity.countLabel') + '</span>';

  if (!jobs.length) {
    els.activity.innerHTML = '<div class="empty" data-i18n="activity.empty">' + t('activity.empty') + '</div>';
    return;
  }
  els.activity.innerHTML = jobs.map(j => {
    const icon = STATUS_ICONS[j.status] || '●';
    return '<div class="activity-card status-' + j.status + '">' +
      '<div class="activity-time">' + timeAgo(j.createdAt) + '</div>' +
      '<div class="activity-card-title" dir="auto">' + escapeHtml(j.product || t('jobs.defaultProduct')) + '</div>' +
      '<div class="activity-card-status">' + icon + ' ' + statusLabel(j.status) + '</div>' +
      '<div class="activity-tags">' +
        '<span class="activity-tag">' + escapeHtml(styleLabel(j.style)) + '</span>' +
        '<span class="activity-tag">' + escapeHtml(durationLabel(j.duration)) + '</span>' +
        '<span class="activity-tag">$' + (j.cost?.total || 0).toFixed(2) + '</span>' +
      '</div>' +
    '</div>';
  }).join('');
}

let _prevJobStatuses = '';
async function refreshJobs() {
  try {
    const r = await fetch('/api/jobs');
    const jobs = await r.json();
    cachedJobs = jobs;
    renderJobs(jobs);
    renderActivity(jobs);
    renderStageTracker();
    // Refresh balance when any job status changes (completion spends credits)
    const sig = jobs.map(j => j.id + ':' + j.status).join(',');
    if (sig !== _prevJobStatuses) {
      _prevJobStatuses = sig;
      refreshBalance();
    }
  } catch {}
}

function escapeHtml(s) {
  return String(s || '').replace(/[&<>"']/g, m => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[m]));
}

// === Interface language switch: re-render everything that was built from JS ===
document.addEventListener('i18n:change', () => {
  renderCostBreakdown();
  renderSummary();
  renderPersonaList(cachedPersonas);
  renderPersonaSelector(cachedPersonas);
  renderJobs(cachedJobs);
  renderActivity(cachedJobs);
  renderStageTracker();
});

// === Init (after translations are loaded) ===
i18n.ready.then(() => {
  if (window.DEMO) els.demoBadge.hidden = false;
  renderCostBreakdown();
  renderSummary();
  renderStageTracker();
  setInterval(tickElapsed, 1000);
  checkHealth();
  loadLanguages();
  refreshBalance();
  updateCost();
  refreshPersonas();
  refreshJobs();
  setInterval(refreshJobs, 5000);
});
