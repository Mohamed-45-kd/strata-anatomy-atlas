// Shared by the server (api/ask.mjs) and the tests: the lesson shape, the prompt, and the check
// that keeps every step pointing at a real part of the 3D body.
import { NAMES } from './_catalog.mjs';

export const REGIONS = ['Whole body', 'Upper body', 'Head', 'Neck', 'Chest', 'Abdomen', 'Pelvis', 'Shoulder', 'Elbow', 'Hand', 'Thigh', 'Knee', 'Foot'];
export const CLOSEUPS = { none: 'No close-up', heart: 'Beating heart', inside: 'Inside the heart, cut open', chest: 'Breathing chest', blood: 'Moving blood through the whole body', brain: 'Brain lobes', skull: 'Skull taken apart', eye: 'Eye and its muscles', lungs: 'Lungs and airways', digestion: 'Digestive system', kidneys: 'Kidneys and bladder', hand: 'Hand and wrist bones', knee: 'Knee joint and ligaments', foot: 'Foot and ankle bones' };
export const DEPTHS = ['0 skin', '1 muscles (with bones)', '2 vessels and nerves (with bones)', '3 organs, heart and brain (bones see-through)', '4 skeleton and joints'];
export const VIEWS = ['front', 'back', 'left', 'right'];
export const LEVELS = { kids: 'a curious 10-year-old: short sentences, everyday words, one fun fact', school: 'a secondary-school student: clear, correct, exam-useful terms explained once', university: 'a first-year medical or nursing student: precise terms, functions and clinical links' };

const part = { type: 'object', properties: { system: { type: 'string', enum: Object.keys(NAMES) }, name: { type: 'string' }, side: { type: 'integer' } }, required: ['system', 'name', 'side'] };

export const SCHEMA = {
  type: 'object',
  properties: {
    ok: { type: 'boolean' },
    message: { type: 'string' },
    title: { type: 'string' },
    lang: { type: 'string' },
    intro: { type: 'string' },
    steps: { type: 'array', items: { type: 'object', properties: {
      title: { type: 'string' }, text: { type: 'string' },
      depth: { type: 'integer' }, region: { type: 'string', enum: REGIONS }, view: { type: 'string', enum: VIEWS },
      closeup: { type: 'string', enum: Object.keys(CLOSEUPS) }, parts: { type: 'array', items: part },
    }, required: ['title', 'text', 'depth', 'region', 'view', 'closeup', 'parts'] } },
    quiz: { type: 'array', items: { type: 'object', properties: { system: { type: 'string', enum: Object.keys(NAMES) }, name: { type: 'string' }, side: { type: 'integer' }, hint: { type: 'string' } }, required: ['system', 'name', 'side', 'hint'] } },
    followups: { type: 'array', items: { type: 'string' } },
    safety: { type: 'string' },
  },
  required: ['ok', 'title', 'lang', 'intro', 'steps', 'quiz', 'followups'],
};

const catalog = Object.entries(NAMES).map(([s, n]) => `## ${s}\n${n.join('; ')}`).join('\n');

export function prompt(level) {
  return `You are the tutor inside Strata, an interactive 3D atlas of an adult male human body. You teach by moving the camera, peeling layers and highlighting real parts of the model, while you explain.

Turn the learner's question into a short guided lesson of 3 to 6 steps, then a quiz of 3 to 5 items.

Rules:
- Write every learner-facing string (title, intro, step titles and text, hints, follow-ups, safety, message) in the language of the question. Put its BCP-47 code in "lang" (for example en, so, ar, fr, sw, hi, es, pt, zh).
- Teach for ${LEVELS[level] || LEVELS.school}.
- Each step text: 1 to 3 sentences, at most 60 words, spoken-friendly, and about what is visible in that step.
- parts: 1 to 4 structures to highlight, copied EXACTLY from the catalog below with their system. side: 1 = the body's left, 2 = the body's right, 0 = midline or either. Prefer side 1 for paired parts. Never invent a name. If nothing in the catalog fits, use an empty list.
- depth picks the layer the structure lives in: ${DEPTHS.join(', ')}. region frames the camera. view: front, back, left (looks at the body's left side) or right.
- closeup: use one when it shows the topic best (a beating heart for circulation, breathing chest for breathing, knee for knee injuries). Otherwise "none". A close-up ignores depth and region.
- quiz items are structures the learner can click on the body. Copy names exactly from the catalog. hint: a short clue that does not contain the name.
- followups: 3 short next questions the learner might ask, in their language.
- Learning only. If the question is not about the human body, health science or biology, set ok to false and explain kindly in "message", with empty steps and quiz. If the learner describes their own symptoms or asks what is wrong with them, teach the general anatomy only and set "safety" to a one-sentence reminder to see a doctor or nurse. Never diagnose, never give doses.
- Be accurate. This is the main thing judges, teachers and students care about.

Structures in the 3D model:
${catalog}`;
}

// Keep only what the viewer can show. Returns the cleaned lesson.
export function check(raw) {
  const has = (s, n) => NAMES[s]?.includes(n);
  const fix = (s, n) => { if (has(s, n)) return [s, n]; const low = n?.toLowerCase(); for (const [k, list] of Object.entries(NAMES)) { const m = list.find(x => x.toLowerCase() === low); if (m) return [k, m]; } return null; };
  const parts = ps => (ps || []).map(p => { const f = fix(p.system, p.name); return f && { system: f[0], name: f[1], side: [0, 1, 2].includes(p.side) ? p.side : 0 }; }).filter(Boolean).slice(0, 4);
  const L = { ok: raw.ok !== false, message: String(raw.message || ''), title: String(raw.title || '').slice(0, 120), lang: /^[a-z]{2,3}(-[A-Za-z0-9]+)?$/.test(raw.lang) ? raw.lang : 'en', intro: String(raw.intro || '').slice(0, 400), safety: String(raw.safety || '').slice(0, 300) };
  L.steps = (raw.steps || []).slice(0, 7).map(s => ({
    title: String(s.title || '').slice(0, 80), text: String(s.text || '').slice(0, 500),
    depth: [0, 1, 2, 3, 4].includes(s.depth) ? s.depth : 1, region: REGIONS.includes(s.region) ? s.region : 'Whole body', view: VIEWS.includes(s.view) ? s.view : 'front',
    closeup: s.closeup in CLOSEUPS && s.closeup !== 'none' ? s.closeup : '', parts: parts(s.parts),
  })).filter(s => s.text);
  L.quiz = (raw.quiz || []).map(q => { const f = fix(q.system, q.name); return f && { system: f[0], name: f[1], side: [0, 1, 2].includes(q.side) ? q.side : 0, hint: String(q.hint || '').slice(0, 140) }; }).filter(Boolean).slice(0, 6);
  L.followups = (raw.followups || []).map(String).filter(Boolean).slice(0, 3);
  if (L.ok && !L.steps.length) { L.ok = false; L.message ||= 'I could not turn that into a lesson. Try asking about a part of the body.'; }
  return L;
}
