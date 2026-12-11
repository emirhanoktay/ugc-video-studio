// Pure payload builders for fal.ai video endpoints (no network, no side effects).

const SEEDANCE_MIN_DURATION = 4;
const SEEDANCE_MAX_DURATION = 15;

// Seedance 2.0 Fast (i2v and t2v): fal schema accepts only 480p / 720p; duration is a string "4".."15".
function buildSeedancePayload({ prompt, imageUrl, duration }) {
  const text = String(duration ?? '').trim();
  const seconds = /^\d+(\.0+)?s?$/.test(text) ? parseInt(text, 10) : NaN;
  if (!Number.isInteger(seconds) || seconds < SEEDANCE_MIN_DURATION || seconds > SEEDANCE_MAX_DURATION) {
    throw new Error(`Seedance duration must be ${SEEDANCE_MIN_DURATION}-${SEEDANCE_MAX_DURATION} seconds, got: ${duration}`);
  }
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

module.exports = { buildSeedancePayload };
