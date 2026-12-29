// Everything that changes between occasions lives here: date, hour, words, themes, tune.
// `opens` is the wall-clock time in the recipient's own city.
const THEMES = {
  pomegranate: {
    label: 'Pomegranate',
    before: { bg: '#a3132f', ray: '#b31d3a', ink: '#ffefe0', pop: '#ffc02e' },
    after: { bg: '#ffc02e', ray: '#ffcd55', ink: '#6e0a22', pop: '#d0183c' },
    paper: '#fff7ec', fold: '#f6dcc4', liner: '#f58fa3', seal: '#ffc02e', sealInk: '#8c0f28',
    bursts: ['#d81e43', '#f2600c', '#ffffff', '#f58fa3'],
  },
  clementine: {
    label: 'Clementine',
    before: { bg: '#f47a20', ray: '#f98d38', ink: '#43100a', pop: '#8f1230' },
    after: { bg: '#ffb7c5', ray: '#ffc7d2', ink: '#74112f', pop: '#d8430a' },
    paper: '#fff8ee', fold: '#fbdfc2', liner: '#ffd23f', seal: '#c4163f', sealInk: '#ffe3c9',
    bursts: ['#e8540c', '#ffd23f', '#ffffff', '#c4163f'],
  },
  rose: {
    label: 'Rose',
    before: { bg: '#f9afbd', ray: '#fcbeca', ink: '#5c0b26', pop: '#c4163f' },
    after: { bg: '#cf1b40', ray: '#db2b50', ink: '#fff1e8', pop: '#ffd23f' },
    paper: '#fffaf3', fold: '#fbd9d5', liner: '#f2600c', seal: '#cf1b40', sealInk: '#ffe1dc',
    bursts: ['#ffd23f', '#ff9db0', '#fff1e8', '#f2600c'],
  },
};

export const OCCASIONS = {
  'new-year-2027': {
    id: 'new-year-2027',
    opens: '2027-01-01T00:00',
    themes: THEMES,
    emblem: 'clock',
    burst: 'petal',
    tune: 'auld-lang-syne',
    shots: true,
    text: {
      waiting: '{name}, something is waiting for you',
      when: 'It opens at midnight, when the year turns',
      shout: ['Happy', 'New', 'Year'],
      greeting: 'Happy New Year, {name}',
      preview: 'Something is waiting for you',
      previewSub: 'It opens at midnight.',
      homeTitle: 'Send a page that opens at midnight',
      homeLead: 'Write to someone you love, add your photos, and send them a sealed link. It opens when the new year reaches their city.',
      step2: 'The new year reaches their city, the sky fills with fireworks and the seal breaks.',
    },
  },
  'valentines-2027': {
    id: 'valentines-2027',
    opens: '2027-02-14T00:00',
    themes: THEMES,
    emblem: 'heart',
    burst: 'heart',
    tune: 'music-box',
    shots: true,
    text: {
      waiting: '{name}, something is waiting for you',
      when: 'It opens at midnight, on Valentine’s Day',
      shout: ['Be', 'my', 'Valentine'],
      greeting: 'Happy Valentine’s Day, {name}',
      preview: 'Something is waiting for you',
      previewSub: 'It opens at midnight.',
      homeTitle: 'Be the first to say it on Valentine’s Day',
      homeLead: 'Write to someone you love, add your photos, and send them a sealed link. It opens at midnight in their city, as Valentine’s Day begins.',
      step2: 'Valentine’s Day begins in their city, the sky fills with hearts and the seal breaks.',
    },
  },
};

// A new occasion can be added from the admin page as JSON. It starts from the current one and
// replaces only what it names, for example {"id":"easter","opens":"2027-03-28T00:00","text":{...}}.
const BASE = 'new-year-2027';
const HEX = /^#[0-9a-f]{6}$/i;
const build = (o) => {
  const b = OCCASIONS[BASE];
  return { ...b, ...o, text: { ...b.text, ...o.text }, themes: o.themes || b.themes };
};
export function checkOccasion(s) { // returns what is wrong, or ''
  let o;
  try { o = JSON.parse(s); } catch { return 'this is not valid JSON.'; }
  if (!o || typeof o !== 'object') return 'this is not valid JSON.';
  if (!/^[\w-]{1,40}$/.test(o.id || '')) return 'id is missing.';
  if (!/^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(o.opens || '') || Number.isNaN(Date.parse(o.opens + ':00Z'))) return 'opens must look like 2027-02-14T00:00.';
  const f = build(o);
  if (Object.entries(f.text).some(([k, v]) => k === 'shout' ? !Array.isArray(v) || !v.length || v.length > 4 || v.some((x) => typeof x !== 'string') : typeof v !== 'string')) return 'text values must be plain text.';
  const t = Object.values(f.themes);
  if (!t.length) return 'at least one theme is needed.';
  for (const x of t) {
    const c = [x.before?.bg, x.before?.ray, x.before?.ink, x.before?.pop, x.after?.bg, x.after?.ray, x.after?.ink, x.after?.pop, x.paper, x.fold, x.liner, x.seal, x.sealInk, ...(x.bursts || ['?'])];
    if (!x.label || c.some((v) => !HEX.test(v || ''))) return 'every theme needs a label and #rrggbb colours.';
  }
  return '';
}
export function allOccasions(set) {
  if (!set.custom_occasion || checkOccasion(set.custom_occasion)) return OCCASIONS;
  const o = build(JSON.parse(set.custom_occasion));
  return { ...OCCASIONS, [o.id]: o };
}
export const activeOccasion = (set, all) => all[set.occasion] || all[BASE];
