// Prompt builder (mirrors prompt-rehberi.md spirit).
// Scene directions stay in English; only the spoken language comes from config/languages.json.

const LANGUAGE_CONFIG = require('../config/languages.json');

const STYLE_PRESETS = {
  'samimi-itiraf': 'Vertical handheld selfie-style video. {subject} in a soft home setting, talking to camera with a warm sincere casual tone. Natural daylight, slight handheld shake. First 2 seconds: an honest attention-grabbing opener. Authentic, unpolished, trustworthy mood.',
  'heyecanli-kesif': 'Vertical handheld video, energetic and bright. A person excitedly opens packaging, quick close-ups, genuine surprise on their face. Dynamic but smooth camera, vibrant lighting. First 2 seconds: the box with an excited reaction.',
  'problem-cozum': 'Vertical video. Opens on a relatable everyday frustration shown in first 2 seconds with slightly annoyed expression. Then product appears and mood shifts to relief and satisfaction. Handheld, natural light, expressive face.',
  'sokak-roportaji': 'Vertical street-interview style on a busy sidewalk. Casual candid mood. A passerby answers naturally and positively, authentic reactions. Handheld documentary feel, natural outdoor light, blurred city background.',
  'luks-estetik': 'Vertical cinematic video, premium aesthetic. Slow elegant camera movement. Macro detail shots, soft directional lighting, refined color grading, shallow depth of field. Minimal sophisticated mood. Luxurious aspirational atmosphere with subtle ambient sound.',
  'komik-eglenceli': 'Vertical video, comedic and exaggerated. An over-the-top funny scenario, expressive acting, playful timing, bright energetic look. First 2 seconds: an unexpected humorous hook. Light, funny, shareable mood.',
  'uzman-tavsiyesi': 'Vertical video, credible and clean look. A knowledgeable trustworthy person in a professional-but-approachable setting, steady camera, soft professional lighting, confident posture. First 2 seconds: an authority-building opener.',
  'once-sonra': 'Vertical video showing a clear before-and-after transformation. First 2 seconds: the "before" state with a hook line. Then product is introduced, transitioning to the improved "after" state. Handheld, natural light, honest framing. Convincing results-driven mood.'
};

// Returns a valid language code; unknown or missing codes fall back to the default.
function resolveLanguage(code) {
  return Object.prototype.hasOwnProperty.call(LANGUAGE_CONFIG.languages, code)
    ? code
    : LANGUAGE_CONFIG.defaultLanguage;
}

// With a persona, the reference photo defines who speaks, so no gender is imposed;
// without one, the original wording is kept unchanged.
const DEFAULT_STYLE_SUBJECT = 'A relatable woman in her late 20s';
const PERSONA_STYLE_SUBJECT = 'The relatable person from the reference image';
const DEFAULT_SPEAKER = 'She';
const PERSONA_SPEAKER = 'The person from the reference image';

// When the user gives no dialog the video model invents the line itself; keep it short and clear so it fits an 8 s video.
const MAX_SPOKEN_WORDS = 12;
const MAX_SPEECH_SECONDS = 6;

const wordCount = (text) => text.trim().split(/\s+/).filter(Boolean).length;

// Builds the short spoken sentence used when the user wrote no dialog, from the language's template.
// The benefit is cut word by word so the whole sentence stays within MAX_SPOKEN_WORDS.
// Returns null when the language has no template (the model then invents the line itself).
function buildFallbackDialog(lang, product, benefit) {
  const withBenefit = lang.fallbackLine;
  const withoutBenefit = lang.fallbackLineNoBenefit;
  const name = (product || '').trim();
  if (!withBenefit || !withoutBenefit || !name) return null;
  const fill = (tpl, b) => tpl.replace('{product}', name).replace('{benefit}', b);
  let words = (benefit || '').trim().replace(/[.!?。]+$/, '').split(/\s+/).filter(Boolean);
  while (words.length > 0) {
    const line = fill(withBenefit, words.join(' '));
    if (wordCount(line) <= MAX_SPOKEN_WORDS) return line;
    words = words.slice(0, -1);
  }
  return fill(withoutBenefit, '');
}

function buildPrompt({ product, benefit, style, dialog, image, language, hasPersona = false }) {
  const lang = LANGUAGE_CONFIG.languages[resolveLanguage(language)];
  const styleBlock = (STYLE_PRESETS[style] || STYLE_PRESETS['samimi-itiraf'])
    .replace('{subject}', hasPersona ? PERSONA_STYLE_SUBJECT : DEFAULT_STYLE_SUBJECT);
  const speaker = hasPersona ? PERSONA_SPEAKER : DEFAULT_SPEAKER;
  const productLine = product ? `The video promotes ${product}.` : '';
  const benefitLine = benefit ? `Key message: ${benefit}.` : '';
  const refLine = image ? 'Animate based on the provided reference image.' : '';
  // English keeps its original empty-dialog behavior (legacyEmptyDialog): the model writes its own line, no template or pacing text.
  const fallbackDialog = dialog || lang.legacyEmptyDialog ? null : buildFallbackDialog(lang, product, benefit);
  const dialogLine = dialog
    ? `${speaker} speaks softly in ${lang.speechName} (${lang.accent}, warm natural tone):\n"${dialog}"`
    : lang.legacyEmptyDialog
    ? `${speaker} speaks softly in ${lang.speechName}${lang.accentWithoutDialog ? ` (${lang.accent})` : ''} with a warm natural tone, delivering a single short authentic line about the product.`
    : fallbackDialog
    ? `${speaker} speaks softly in ${lang.speechName} (${lang.accent}, warm natural tone), saying exactly this one short sentence, spoken clearly and slowly, finishing within ${MAX_SPEECH_SECONDS} seconds:\n"${fallbackDialog}"`
    : `${speaker} speaks softly in ${lang.speechName}${lang.accentWithoutDialog ? ` (${lang.accent})` : ''} with a warm natural tone, saying one short authentic sentence about the product: at most ${MAX_SPOKEN_WORDS} words, spoken clearly and slowly, finishing within ${MAX_SPEECH_SECONDS} seconds.`;
  return [
    styleBlock,
    productLine,
    benefitLine,
    refLine,
    dialogLine,
    'Subtle natural ambient sound, no background music. Photorealistic. No on-screen text, no captions, no subtitles.'
  ].filter(Boolean).join('\n\n');
}

module.exports = { LANGUAGE_CONFIG, STYLE_PRESETS, resolveLanguage, buildPrompt, buildFallbackDialog, MAX_SPOKEN_WORDS };
