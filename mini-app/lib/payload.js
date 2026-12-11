// Pure payload builders for fal.ai video endpoints (no network, no side effects).

const SEEDANCE_MIN_DURATION = 4;
const SEEDANCE_MAX_DURATION = 15;

// Returns the duration as an integer, or throws an Error with code 'invalid_duration'
// (and vars { min, max, value }) so the API can answer 400 with a translatable message.
function parseSeedanceDuration(duration) {
  const text = String(duration ?? '').trim();
  const seconds = /^\d+(\.0+)?s?$/.test(text) ? parseInt(text, 10) : NaN;
  if (!Number.isInteger(seconds) || seconds < SEEDANCE_MIN_DURATION || seconds > SEEDANCE_MAX_DURATION) {
    const err = new Error(`Seedance duration must be ${SEEDANCE_MIN_DURATION}-${SEEDANCE_MAX_DURATION} seconds, got: ${duration}`);
    err.code = 'invalid_duration';
    err.vars = { value: String(duration ?? ''), allowed: `${SEEDANCE_MIN_DURATION}–${SEEDANCE_MAX_DURATION}` };
    throw err;
  }
  return seconds;
}

// Validates the requested duration for ANY model before a single fal call is made.
// Veo takes 4 / 6 / 8 s; anything longer goes to Seedance (9-15 s). Everything else is rejected.
function validateDuration(duration) {
  const text = String(duration ?? '').trim();
  const seconds = /^\d+s?$/.test(text) ? parseInt(text, 10) : NaN;
  const ok = [4, 6, 8].includes(seconds) || (seconds >= 9 && seconds <= SEEDANCE_MAX_DURATION);
  if (!ok) {
    const err = new Error(`Unsupported duration: ${duration}. Allowed: 4, 6, 8 or 9-${SEEDANCE_MAX_DURATION} seconds.`);
    err.code = 'invalid_duration';
    err.vars = { value: String(duration ?? ''), allowed: `4, 6, 8, 9–${SEEDANCE_MAX_DURATION}` };
    throw err;
  }
  return seconds;
}

// Seedance 2.0 Fast (i2v and t2v): fal schema accepts only 480p / 720p; duration is a string "4".."15".
function buildSeedancePayload({ prompt, imageUrl, duration }) {
  const seconds = parseSeedanceDuration(duration);
  const payload = {
    prompt,
    aspect_ratio: '9:16',
    duration: String(seconds),
    resolution: '720p',
    generate_audio: true
  };
  if (imageUrl) payload.image_url = imageUrl;
  return payload;
}

module.exports = { buildSeedancePayload, parseSeedanceDuration, validateDuration };
