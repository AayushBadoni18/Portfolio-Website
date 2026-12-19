/* ═════════════════════════════════════════════════════════════
   LOADER: runs on top of the site, then hands off.

   startLoader({ site, onDone, assets })
     site   → the shared white background (01-background/butterflies.js).
              During the नमस्ते zoom the loader fades into a live picture of it,
              and its butterflies take over the loader's exact positions.
     onDone → called once the loader is gone and scrolling is unlocked.
     assets → { images, videos, models, ready }: what it waits for; ready = a promise (the rest of the page being built).
   ═════════════════════════════════════════════════════════════ */
import './loader.css';

const MARKUP = `
<canvas id="gl"></canvas>
<canvas id="bg2d"></canvas>
<div id="fbWord" aria-hidden="true"></div>
<div id="ui">
  <div id="me">Aayush Badoni</div>
  <div id="label" aria-hidden="true"></div>
  <div id="iam" aria-hidden="true"><span>I’m Aayush Badoni</span></div>
  <div id="dial" aria-hidden="true"><div id="counter"></div></div>
  <div id="track" aria-hidden="true"><div id="fill"></div></div>
  <button id="skip" type="button" aria-label="Skip intro">Skip <span aria-hidden="true">→</span></button>
</div>`;

export function startLoader({ site = null, onDone = () => {}, assets = null } = {}) {
document.body.classList.add('is-loading');
const loaderRoot = document.createElement('div');
loaderRoot.id = 'loader-root'; loaderRoot.innerHTML = MARKUP;
document.body.appendChild(loaderRoot);

/* ═════════════════════════════════════════════════════════════
   CONFIG — every knob lives here
   ═════════════════════════════════════════════════════════════ */
const CONFIG = {
  palette: {
    warm:   [1.0, 0.70, 0.28],          // saffron/gold tint used in highlights only
    heroBg: '#FFF3DF', heroInk: '#151433',
    bar:    [[50, 135, 255], [150, 95, 255]],  // loading bar: blue → violet
  },
  fonts: {
    css: [
      'https://fonts.googleapis.com/css2?family=Oswald:wght@600&display=block',
      'https://fonts.googleapis.com/css2?family=Poppins:wght@700&display=block',
      'https://fonts.googleapis.com/css2?family=DM+Sans:opsz,wght@9..40,500;9..40,700&display=block',
      'https://fonts.googleapis.com/css2?family=Geist+Mono:wght@400..600&display=block',
      'https://fonts.googleapis.com/css2?family=Noto+Sans:wght@800&display=block',
      ...['Arabic','Hebrew','SC','JP','KR','Thai','Bengali','Tamil']
        .map(s => `https://fonts.googleapis.com/css2?family=Noto+Sans+${s}:wght@800&display=block`),
    ],
    latin: { family: '"Oswald"', weight: 600 },
    scripts: [ // first match wins
      { re: /[ऀ-ॿ]/, family: '"Poppins"', weight: 700 },   // नमस्ते
      { re: /[਀-੿]/, family: '"Noto Sans Gurmukhi"', weight: 800 },
      { re: /[ঀ-৿]/, family: '"Noto Sans Bengali"', weight: 800 },
      { re: /[஀-௿]/, family: '"Noto Sans Tamil"', weight: 800 },
      { re: /[ఀ-౿]/, family: '"Noto Sans Telugu"', weight: 800 },
      { re: /[඀-෿]/, family: '"Noto Sans Sinhala"', weight: 800 },
      { re: /[؀-ۿ]/, family: '"Noto Sans Arabic"', weight: 800, rtl: true },
      { re: /[֐-׿]/, family: '"Noto Sans Hebrew"', weight: 800, rtl: true },
      { re: /[Ⴀ-ჿ]/, family: '"Noto Sans Georgian"', weight: 800 },
      { re: /[԰-֏]/, family: '"Noto Sans Armenian"', weight: 800 },
      { re: /[ሀ-፿]/, family: '"Noto Sans Ethiopic"', weight: 800 },
      { re: /[぀-ヿ]/, family: '"Noto Sans JP"', weight: 800 },
      { re: /[가-힯]/, family: '"Noto Sans KR"', weight: 800 },
      { re: /[一-鿿]/, family: '"Noto Sans SC"', weight: 800 },
      { re: /[฀-๿]/, family: '"Noto Sans Thai"', weight: 800 },
      { re: /[ក-៿]/, family: '"Noto Sans Khmer"', weight: 800 },
      { re: /[က-႟]/, family: '"Noto Sans Myanmar"', weight: 800 },
      { re: /[Ѐ-ӿ]/, family: '"Oswald"', weight: 600 },        // Cyrillic
      { re: /[Ͱ-Ͽ]/, family: '"Noto Sans"', weight: 800 },     // Greek
    ],
  },
  glass: {
    plain: true,        // true = solid white type, no glass effect (set false to bring the refractive glass back)
    white: 1.0,        // how white the letter bodies are (0 = fully clear glass, 1 = solid white)
    ior: 1.45,          // index of refraction
    thickness: 0.12,    // refraction distance (uv units at steepest bevel)
    dispersion: 0.32,   // RGB split as fraction of the refraction offset
    normalScale: 13,    // bevel steepness → normal strength
    bevel: 0.035,     // bevel width as a fraction of font size (blur radius of height map)
    magnify: 0.07,      // lens magnification inside the letters
    fresnel: 0.55,      // edge reflectivity
    specular: 1.2,      // cursor light intensity
    shininess: 70,      // specular tightness
    caustics: 0.35,     // internal caustic brightness
    wobble: 0.9,        // "re-pour" wobble on each word swap
    texScale: 1.0,      // text height-map resolution (× css px)
  },
  type: {
    style: 'white',        // 'white' = solid white type · 'outline' = black type with a white outline (or add ?style=outline to the URL)
    halo: 0.18,            // soft white hue around the words
    dot: 0.11,             // dot in front of each hello (diameter, × font size); 0 to remove
    labels: false,         // language names under each greeting (off)
    pixel: 0,              // 0 = smooth type; e.g. 4.5 pixelates the greetings onto the background grid
    rise: 160,             // ms — each greeting rises up out of the line below as the last one leaves through the top
    width: 0.36, maxHeight: 0.21, namasteWidth: 0.56, namasteMaxHeight: 0.34, centerY: 0.46,
  },
  namaste: { pixel: 9, travel: 1150, spread: 280, jitter: 200 },   // pixel assembly (ms); pixel = background grid cell (css px)
  timing: {                // ms
    each: 170,                              // every greeting gets the same beat
    lastHold: 480,                          // the final greeting rests briefly, then नमस्ते begins immediately
    maxEach: 900,                           // on a slow connection a greeting waits up to this long for loading to catch up         // ਸਤ ਸ੍ਰੀ ਅਕਾਲ · নমস্কার · வணக்கம் · నమస్కారం
    bar: 850,                               // शिरोरेखा sweep
    hangDur: 1150, hangStagger: 130,        // letters hang from the bar
    hold: 1900, sweep: 1300, nameDelay: 450,
    expand: 1700,                           // the zoom into नमस्ते
    short: { bar: 380, hangDur: 560, hangStagger: 60, hold: 450, sweep: 450, nameDelay: 0, expand: 1000 },
    reducedFade: 900,
  },
  expand: { maxScale: 28, fadeFrom: 0.5, fadeTo: 0.9, siteFrom: 0.55 },   // zoom-into-नमस्ते exit (progress 0–1)
  bg: {
    choices: ['butterflies'],                 // one is picked at random on every load (koi / frogs also available)
    bokeh: false,                             // big blurred foreground animals
    base: [13, 16, 22],                       // repo's dark base
    gridLine: 'rgba(5, 6, 9, 0.94)',
    scale: 1, mobileScale: 0.75,              // background resolution (× css px)
    scene: { density: 1, speed: 1, size: 1, depth: 0.8, sway: 0.5, cell: 9, reach: 220, scare: 1,
             near: 1.65, dimFar: 0.3, brightNear: 1.18, sizeJitter: 0.18 },   // depth layering: far = small & dim, near = big & bright
    energy: { calm: 0.8, lively: 1.7, indian: 0.9, hush: 0.15 },  // animal speed follows the greeting rhythm
    energyLag: 0.7,
    glows: [   // subtle drifting blue / purple light, kept faint on purpose
      { x: 0.12, y: 0.18, r: 0.38, c: [38, 62, 190], a: 0.14, dx: 0.04, dy: 0.03, s: 0.05 },
      { x: 0.90, y: 0.84, r: 0.42, c: [112, 52, 200], a: 0.12, dx: 0.05, dy: 0.04, s: 0.04 },
      { x: 0.70, y: 0.08, r: 0.26, c: [70, 40, 170], a: 0.08, dx: 0.06, dy: 0.02, s: 0.06 },
    ],
    stars: { small: 0.009, large: 0.0012, size: [7, 16], bigSize: [26, 44] },  // density per grid cell, glow sprite px
  },
  loading: { timeout: 12000, creepAfter: 600, barCells: 28 },
  maxDpr: 2,
  shortOnReturn: false,           // true → returning visitors in the same tab get the ~2 s version
  sessionKey: 'ab_intro_seen',
  assets: { images: [], videos: [], models: [] }, // add real site assets here; they feed the counter
  greetings: [   // 20 languages; the last one (नमस्ते) is the arrival
    ['Hello','English'],['Hola','Spanish'],['Bonjour','French'],['Hallo','German'],['Ciao','Italian'],
    ['Olá','Portuguese'],['Привет','Russian'],['Γειά σου','Greek'],['Merhaba','Turkish'],['مرحبا','Arabic'],
    ['שלום','Hebrew'],['Jambo','Swahili'],['你好','Mandarin'],['こんにちは','Japanese'],['안녕하세요','Korean'],
    ['สวัสดี','Thai'],['Xin chào','Vietnamese'],['নমস্কার','Bengali'],['வணக்கம்','Tamil'],['नमस्ते','Hindi'],
  ],
};

/* ═════════════════════════════════════════════════════════════ */
// site assets the loader waits for (so nothing pops in after the zoom)
if (assets) for (const k of ['images', 'videos', 'models']) CONFIG.assets[k].push(...(assets[k] || []));

const TAU = Math.PI * 2;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const E = {
  inOutCubic: p => p < .5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2,
  inOutQuart: p => p < .5 ? 8 * p ** 4 : 1 - Math.pow(-2 * p + 2, 4) / 2,
  outQuart: p => 1 - Math.pow(1 - p, 4),
  outQuad: p => 1 - (1 - p) * (1 - p),
  outExpo: p => p >= 1 ? 1 : 1 - Math.pow(2, -10 * p),
  outBack: (p, s = 0.8) => 1 + (s + 1) * Math.pow(p - 1, 3) + s * Math.pow(p - 1, 2),
};

const $ = id => document.getElementById(id);
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const TEXT_STYLE = new URLSearchParams(location.search).get('style') || CONFIG.type.style;
const isMobile = matchMedia('(pointer: coarse)').matches || innerWidth < 768;
let W = innerWidth, H = innerHeight;

/* ── fonts: inject stylesheets ── */
const cssLoaded = CONFIG.fonts.css.map(href => new Promise(res => {
  const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = href;
  l.onload = l.onerror = res; document.head.appendChild(l);
}));
function fontFor(word) {
  const s = CONFIG.fonts.scripts.find(s => s.re.test(word)) || CONFIG.fonts.latin;
  return { family: s.family, weight: s.weight, rtl: !!s.rtl, stack: `${s.family}, "Noto Sans", sans-serif` };
}

/* ── virtual clock (pauses with the tab) ── */
const clock = { t: 0 };
const timers = [], tweens = [];
const wait = ms => new Promise(r => timers.push({ at: clock.t + ms, r }));
const tween = (ms, fn) => new Promise(r => tweens.push({ s: clock.t, d: ms, fn, r }));
function tickClock(dt) {
  clock.t += dt;
  for (let i = tweens.length - 1; i >= 0; i--) {
    const tw = tweens[i], p = clamp((clock.t - tw.s) / tw.d);
    tw.fn(p); if (p >= 1) { tweens.splice(i, 1); tw.r(); }
  }
  for (let i = timers.length - 1; i >= 0; i--) if (clock.t >= timers[i].at) { timers[i].r(); timers.splice(i, 1); }
}

/* ═══ ASSET MANIFEST → real progress ═══ */
const Loader = { total: 0, done: 0, last: 0, get p() { return this.total ? this.done / this.total : 1; } };
function track(promise) {
  Loader.total++;
  return Promise.resolve(promise).catch(() => {}).finally(() => { Loader.done++; Loader.last = clock.t; });
}
const fontJobs = CONFIG.greetings.map(([w]) => {
  const f = fontFor(w);
  return track(Promise.all(cssLoaded).then(() => document.fonts.load(`${f.weight} 100px ${f.family}`, w)));
});
const latinReady = Promise.all(cssLoaded).then(() => Promise.all([
  document.fonts.load(`600 100px "Oswald"`, 'Hello'),
  document.fonts.load(`500 14px "Geist Mono"`, '0123456789%'),
  document.fonts.load(`600 12px "Geist Mono"`, ".'`·~-=o°*+"),
]));
const siteCss = new Promise(res => {
  const l = document.getElementById('site-fonts');
  if (!l || l.media === 'all') return res();
  l.addEventListener('load', res); l.addEventListener('error', res);
});
const assetJobs = [
  ...CONFIG.assets.images.map(src => track((() => { const i = new Image(); i.src = src; return i.decode(); })())),
  ...CONFIG.assets.videos.map(src => track(new Promise(res => {
    const v = document.createElement('video'); v.preload = 'auto'; v.muted = true;
    v.oncanplaythrough = v.onerror = res; v.src = src; v.load();
  }))),
  ...CONFIG.assets.models.map(src => track(fetch(src).then(r => r.arrayBuffer()))),
  ...(assets?.ready ? [track(assets.ready)] : []),
  // the site's own type on the first screens (hero, nav, keyboard heading), once its (non-blocking) stylesheet is in
  ...['450 16px "Inter Tight"', '700 16px "Inter Tight"', '600 16px "Inter Tight"', '500 16px "DM Sans"', '600 16px "Fraunces"']
    .map(f => track(siteCss.then(() => document.fonts.load(f)))),
];
let everythingLoaded = false;
const allLoaded = Promise.race([Promise.all([...fontJobs, ...assetJobs]), new Promise(r => setTimeout(r, CONFIG.loading.timeout))])
  .then(() => { Loader.done = Loader.total; everythingLoaded = true; });

/* ═══ COUNTER (odometer, 0 → 100%) + pixel loading bar ═══ */
const counterEl = $('counter');
// odometer: each digit rolls one step at a time; 9 → 0 rolls forward and carries into the next digit
const digitEls = [], dState = [], strips = [0, 1, 2].map(i => {
  const d = document.createElement('div'); d.className = 'd';
  const s = document.createElement('div'); s.className = 's';
  s.innerHTML = [...Array(20)].map((_, n) => `<span>${n % 10}</span>`).join('');
  d.appendChild(s); counterEl.appendChild(d); digitEls.push(d);
  dState[i] = { pos: 0 };
  s.addEventListener('transitionend', () => {   // after rolling past 9, quietly snap back to the first 0–9 run
    if (dState[i].pos < 10) return;
    dState[i].pos %= 10; s.style.transition = 'none'; s.style.transform = `translateY(${-dState[i].pos}em)`;
    void s.offsetHeight; s.style.transition = '';
  });
  return s;
});
counterEl.insertAdjacentHTML('beforeend', '<b>%</b>');
function setDigit(i, d) {
  const st = dState[i], s = strips[i];
  if (st.pos >= 10) { st.pos %= 10; s.style.transition = 'none'; s.style.transform = `translateY(${-st.pos}em)`; void s.offsetHeight; s.style.transition = ''; }
  const cur = st.pos % 10; if (cur === d) return;
  st.pos = d > cur ? d : 10 + d;
  s.style.transform = `translateY(${-st.pos}em)`;
}
const fillEl = $('fill');
function updateBar(v) { fillEl.style.width = v.toFixed(2) + '%'; }
const Counter = { eff: 0, v: 0, creep: 0, cap0: 0, arrivalP: -1, landed: false, expected: 15000 };
function updateCounter(dt) {
  const real = Loader.p;
  if (real < 1 && clock.t - Loader.last > CONFIG.loading.creepAfter)
    Counter.creep += (0.99 - Counter.creep) * (1 - Math.exp(-dt / 4000));
  Counter.creep = Math.max(Counter.creep, real);
  const eff = real >= 1 ? 1 : Math.min(0.99, Counter.creep);
  Counter.eff = eff;
  let cap;
  if (Counter.landed) cap = 1;
  else if (Counter.arrivalP >= 0) cap = Counter.cap0 + (1 - Counter.cap0) * Counter.arrivalP;
  else cap = 0.99 * clamp(clock.t / Counter.expected);
  let target = Math.min(eff, cap) * 100;
  if (!(Counter.landed && real >= 1)) target = Math.min(target, 99.4);
  const rate = Counter.arrivalP >= 0 ? 14 : 5;
  Counter.v = Math.max(Counter.v, Counter.v + (target - Counter.v) * (1 - Math.exp(-dt / 1000 * rate)));
  if (Counter.landed && real >= 1) Counter.v = 100;
  const v = Counter.v, n = Math.min(100, Math.floor(v + 1e-6));
  setDigit(0, Math.floor(n / 100)); setDigit(1, Math.floor(n / 10) % 10); setDigit(2, n % 10);
  digitEls[0].classList.toggle('lead', n < 100);
  digitEls[1].classList.toggle('lead', n < 10);
  updateBar(v);
}

/* ═════════════════════════════════════════════════════════════
   BACKGROUND — pixel / ASCII animals
   Animal samplers, simulation and renderer adapted from
   github.com/Pawan-webdeveloper/Ascii-Animals-extension (MIT © 2026 Pawan-webdeveloper)
   ═════════════════════════════════════════════════════════════ */
const sq = x => x * x;
const rand = (a = 0, b = 1) => a + Math.random() * (b - a);
const pick = arr => arr[(Math.random() * arr.length) | 0];
const ell = (u, v, cu, cv, ru, rv) => sq((u - cu) / ru) + sq((v - cv) / rv);
const angleDiff = (a, b) => { let d = (a - b) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; };
function hash2(i, j, s) {
  let h = (Math.imul(i, 374761393) + Math.imul(j, 668265263) + Math.imul(s, 1442695041)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16; return (h >>> 0) / 4294967296;
}
function vnoise(x, y, s) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const sx = xf * xf * (3 - 2 * xf), sy = yf * yf * (3 - 2 * yf);
  return lerp(lerp(hash2(xi, yi, s), hash2(xi + 1, yi, s), sx), lerp(hash2(xi, yi + 1, s), hash2(xi + 1, yi + 1, s), sx), sy);
}
function segDist(px, py, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay, t = clamp(((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy || 1), 0, 1);
  return Math.hypot(px - (ax + dx * t), py - (ay + dy * t));
}
const out = { r: 0, g: 0, b: 0, a: 1, ch: null, shine: 0 };
function hit(c, a = 1, shine = 0, k = 1) { out.r = c[0] * k; out.g = c[1] * k; out.b = c[2] * k; out.a = a; out.ch = null; out.shine = shine; return true; }
function glyph(chars, c, a = 1, k = 1) { out.r = c[0] * k; out.g = c[1] * k; out.b = c[2] * k; out.a = a; out.ch = chars; out.shine = 0; return true; }
const mixc = (c1, c2, t) => [lerp(c1[0], c2[0], t), lerp(c1[1], c2[1], t), lerp(c1[2], c2[2], t)];
const WHITE = [240, 244, 255];

const ANIMALS = {
  butterflies: {
    id: 'butterflies', label: 'Butterfly', swatch: [50, 135, 255], radius: 10, count: 10.5 /* 75% of 14 */, speed: 5.2, turn: 3.2, phaseRate: 9, bodyR: 0.6,
    mode: 'flow', hoverShy: true, direction: 35, spread: 0.06,   // one shared diagonal heading, calm
    trail: { chars: ".'`·", color: [90, 150, 255], life: 1.1, at: [[-4, 0]] },
    variants: [
      { wing: [50, 135, 255], inner: [24, 64, 170], edge: [12, 22, 56] },
      { wing: [92, 176, 255], inner: [38, 92, 200], edge: [16, 30, 70] },
      { wing: [42, 96, 236], inner: [20, 46, 140], edge: [10, 15, 46] },
    ],
    prep(e) { const c = 0.5 + 0.5 * Math.cos(e.phase); e.f = 0.14 + 0.86 * Math.pow(c, 0.75); },
    wobble(e, t) { return 0.2 * Math.sin(t * 1.3 + e.seed * 5) + 0.08 * Math.sin(t * 2.9 + e.seed); },
    sample(u, v, e) {
      const av = Math.abs(v), P = e.pal;
      if (ell(u, v, 5.0, 0, 1.15, 1.0) < 1) return hit([30, 40, 72]);
      if (av < 0.7 && u > -5.2 && u < 4.4) return hit([38, 50, 88]);
      if (u > 5.8 && u < 9.3) { const cv = 0.45 + (u - 5.8) * 0.5; if (Math.abs(av - cv) < 0.5) return glyph(u > 8.4 ? 'o' : '.', [150, 180, 240], 0.9); }
      if (av < 0.6) return false;
      const w = (av - 0.6) / e.f;
      const d1 = sq((u - 0.8 - 0.42 * w) / 3.7) + sq((w - 4.4) / 4.7);
      const d2 = sq((u + 3.1 + 0.15 * w) / 3.1) + sq((w - 3.3) / 3.7);
      const d = Math.min(d1, d2);
      if (d >= 1) return false;
      const shade = 0.58 + 0.42 * e.f;
      if (d > 0.7) { if (vnoise(u * 1.1 + 3, w * 1.1, e.seed) > 0.7) return hit(WHITE, 1, 0, shade); return hit(P.edge, 1, 0, shade); }
      const c = w < 1.3 ? P.inner : mixc(P.inner, P.wing, clamp((w - 1.3) / 2.4, 0, 1));
      return hit(c, 1, 0.35, shade);
    },
  },
  koi: {
    id: 'koi', label: 'Koi', swatch: [244, 196, 44], radius: 13, count: 12, speed: 4.4, turn: 1.1, phaseRate: 5,
    mode: 'wander', feeds: true, retarget: [2.5, 6], direction: 0, spread: 0.9,
    trail: { chars: '~-~=', color: [150, 175, 210], life: 1.8, at: [[-10, 0]] },
    variants: [
      { base: [236, 232, 226], patch: [214, 48, 36], thr: 0.5 },
      { base: [236, 232, 226], patch: [205, 45, 35], thr: 0.55, dark: [30, 30, 34] },
      { base: [244, 196, 44], patch: [250, 150, 30], thr: 0.72 },
      { base: [240, 118, 38], patch: [255, 172, 72], thr: 0.68 },
      { base: [214, 220, 228], patch: [176, 186, 202], thr: 0.6 },
    ],
    prep(e, sway) { e.amp = 1.3 * (0.35 + sway); },
    sample(u, v, e) {
      if (u < -12.6 || u > 8.4) return false;
      const P = e.pal, tw = clamp((8 - u) / 20, 0, 1);
      const vv = v - e.amp * Math.sin(e.phase - u * 0.34) * tw * tw * 1.6, av = Math.abs(vv);
      let hw = 0;
      if (u > 3.6) hw = 3.0 * Math.sqrt(Math.max(0, 1 - sq((u - 3.6) / 4.7)));
      else if (u > -8) hw = 0.75 + 2.25 * Math.pow((u + 8) / 11.6, 1.25);
      if (av < hw) {
        if (u > 5.5 && u < 6.9 && av > hw - 1.15 && av < hw - 0.2) return hit([22, 22, 26]);
        const n = vnoise(u * 0.3 + e.seed * 7, vv * 0.42, e.seed);
        let c = n > P.thr ? P.patch : P.base;
        if (P.dark && vnoise(u * 0.45, vv * 0.5 + 9, e.seed + 3) > 0.68) c = P.dark;
        const k = hw - av < 0.65 ? 0.78 : av < 0.5 ? 1.05 : 1;
        return hit(c, 1, 0.2, k);
      }
      const fin = mixc(P.base, WHITE, 0.25);
      if (u > 0.2 && u < 3.4 && ell(u + (av - hw) * 0.45, av, 1.6, hw + 1.1, 1.3, 1.3) < 1) return hit(fin, 0.55);
      if (u <= -7.4) { const t = -7.4 - u, fw = 0.55 + t * 0.72; if (av < fw && !(t > 3.7 && av < (t - 3.7) * 1.1)) return hit(fin, 0.62); }
      return false;
    },
  },
  frogs: {
    id: 'frogs', label: 'Frog', swatch: [104, 184, 76], radius: 11, count: 10, speed: 3.4, turn: 2, phaseRate: 3.2,
    mode: 'wander', rippleChars: 'o°', retarget: [2, 5], direction: 0, spread: 1,
    onScare(e) { e.phase = Math.floor(e.phase / TAU) * TAU + TAU + 0.05; },   // leap right away
    trail: { chars: 'o°.', color: [120, 190, 150], life: 1.5, at: [[-6, 0]] },
    variants: [
      { skin: [104, 184, 76], spot: [52, 110, 40], eye: [196, 224, 112] },
      { skin: [150, 170, 70], spot: [82, 96, 36], eye: [214, 214, 120] },
      { skin: [72, 170, 130], spot: [30, 100, 80], eye: [170, 226, 160] },
    ],
    prep(e) { const s = Math.max(0, Math.sin(e.phase)); e.ext = 0.5 + 0.5 * Math.sin(e.phase - 0.5); e.speedMod = 0.08 + 2.6 * s * s * s; },
    sample(u, v, e) {
      const av = Math.abs(v), P = e.pal;
      if (ell(u, av, 3.1, 1.85, 1.0, 1.0) < 1) { if (ell(u, av, 3.25, 2.0, 0.48, 0.48) < 1) return hit([16, 22, 16]); return hit(P.eye); }
      const rv = 3.0 * (1 - 0.28 * Math.max(0, (u - 0.4) / 4.6));
      if (ell(u, v, 0.4, 0, 4.6, rv) < 1) { if (vnoise(u * 0.55 + 4, v * 0.55, e.seed) > 0.68) return hit(P.spot); return hit(P.skin, 1, 0.15, av < 0.6 ? 1.08 : 1); }
      const x = e.ext, kx = lerp(-1.2, -5.2, x), ky = lerp(4.8, 3.4, x), fx = lerp(-4.4, -9.8, x), fy = lerp(4.6, 2.9, x);
      if (segDist(u, av, -2.6, 2.0, kx, ky) < 0.95 || segDist(u, av, kx, ky, fx, fy) < 0.7) return hit(P.skin, 1, 0, 0.84);
      if (ell(u, av, fx - 0.6, fy, 1.3, 1.1) < 1) return hit(P.skin, 0.9, 0, 0.72);
      const hx = lerp(3.8, 3.2, x), hy = lerp(4.2, 4.4, x);
      if (segDist(u, av, 2.0, 2.3, hx, hy) < 0.55) return hit(P.skin, 1, 0, 0.84);
      return false;
    },
  },
};

const SC = CONFIG.bg.scene;
const bgCanvas = document.createElement('canvas');
const wctx = bgCanvas.getContext('2d', { alpha: false });
const bgScale = isMobile ? CONFIG.bg.mobileScale : CONFIG.bg.scale;
const BG = { energy: CONFIG.bg.energy.calm, target: CONFIG.bg.energy.calm, dirty: true };
const BASE = CONFIG.bg.base;
const R = { W: 0, H: 0, cell: 9, cols: 0, rows: 0, line: 1, lo: document.createElement('canvas'), blo: document.createElement('canvas'),
  overlay: document.createElement('canvas'), font: '', sky: null, skyAt: -1 };
R.loCtx = R.lo.getContext('2d'); R.bloCtx = R.blo.getContext('2d');
let entities = [], bokehs = [], seedCounter = 1, simTime = 0, stars = [];
const pointer = { x: -1e9, y: -1e9, active: false };   // in background px
const foods = [], ripples = [];

// which animal this visit — random every load
let current = pick(CONFIG.bg.choices);
let starSprite = null, flareSprite = null;
function makeStarSprites() {
  const mk = (s, draw) => { const c = document.createElement('canvas'); c.width = c.height = s; draw(c.getContext('2d'), s); return c; };
  starSprite = mk(64, (g, s) => {
    const r = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
    r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.07, 'rgba(240,244,255,0.95)');
    r.addColorStop(0.22, 'rgba(175,190,255,0.32)'); r.addColorStop(0.5, 'rgba(130,140,255,0.08)'); r.addColorStop(1, 'rgba(120,130,255,0)');
    g.fillStyle = r; g.fillRect(0, 0, s, s);
  });
  flareSprite = mk(128, (g, s) => {   // soft 4-point flare for the larger stars
    const line = (horiz) => { const lg = horiz ? g.createLinearGradient(0, 0, s, 0) : g.createLinearGradient(0, 0, 0, s);
      lg.addColorStop(0, 'rgba(200,210,255,0)'); lg.addColorStop(0.5, 'rgba(235,240,255,0.85)'); lg.addColorStop(1, 'rgba(200,210,255,0)');
      g.fillStyle = lg; horiz ? g.fillRect(0, s / 2 - 0.75, s, 1.5) : g.fillRect(s / 2 - 0.75, 0, 1.5, s); };
    line(true); line(false);
  });
}

function bgResize() {
  R.W = bgCanvas.width; R.H = bgCanvas.height;
  R.cell = Math.max(4, Math.round(SC.cell * bgScale)); R.line = 1;
  R.cols = Math.ceil(R.W / R.cell) + 1; R.rows = Math.ceil(R.H / R.cell) + 1;
  R.lo.width = R.blo.width = R.cols; R.lo.height = R.blo.height = R.rows;
  R.img = R.loCtx.createImageData(R.cols, R.rows); R.buf = new Uint32Array(R.img.data.buffer);
  R.bimg = R.bloCtx.createImageData(R.cols, R.rows); R.bbuf = new Uint32Array(R.bimg.data.buffer);
  const n = R.cols * R.rows;
  R.occ = new Int16Array(n); R.tLife = new Float32Array(n); R.tChar = new Uint8Array(n); R.tCol = new Uint8Array(n * 3);
  R.sky = new Uint32Array(n); R.skyAt = -1;
  R.font = `600 ${Math.round(R.cell * 1.02)}px "Geist Mono", ui-monospace, monospace`;
  // grid + vignette (the repo's look)
  const o = R.overlay; o.width = R.W; o.height = R.H;
  const g = o.getContext('2d'); g.clearRect(0, 0, R.W, R.H); g.fillStyle = CONFIG.bg.gridLine;
  for (let i = 0; i <= R.cols; i++) g.fillRect(i * R.cell, 0, R.line, R.H);
  for (let j = 0; j <= R.rows; j++) g.fillRect(0, j * R.cell, R.W, R.line);
  const rg = g.createRadialGradient(R.W / 2, R.H * 0.45, Math.min(R.W, R.H) * 0.2, R.W / 2, R.H * 0.5, Math.hypot(R.W, R.H) * 0.62);
  rg.addColorStop(0, 'rgba(0,0,0,0)'); rg.addColorStop(1, 'rgba(0,0,0,0.55)'); g.fillStyle = rg; g.fillRect(0, 0, R.W, R.H);
  // twinkling stars with a soft radiance; the larger ones also get a faint 4-point flare
  const S = CONFIG.bg.stars; stars = [];
  if (!starSprite) makeStarSprites();
  const star = big => ({ x: rand(0, R.W), y: rand(0, R.H), big, b: big ? rand(0.7, 1) : rand(0.35, 0.85), ph: rand(0, TAU),
    sp: big ? rand(0.25, 0.6) : rand(0.35, 1.1), size: (big ? rand(...S.bigSize) : rand(...S.size)) * bgScale });
  for (let k = 0; k < n * S.small; k++) stars.push(star(false));
  for (let k = 0; k < n * S.large; k++) stars.push(star(true));
  syncPopulation(true);
}
const pack = (r, g, b) => (255 << 24) | ((b & 255) << 16) | ((g & 255) << 8) | (r & 255);
function updateSky(t) {   // faint drifting blue/purple light over the dark base
  const { cols, rows, sky } = R, gl_ = CONFIG.bg.glows, asp = R.W / R.H;
  const G = gl_.map(g => ({ x: (g.x + g.dx * Math.sin(t * g.s * TAU + g.r * 9)) * cols, y: (g.y + g.dy * Math.cos(t * g.s * TAU * 0.8 + g.x * 7)) * rows,
    inv: 1 / sq(g.r * rows * Math.max(1, asp * 0.75)), c: g.c, a: g.a }));
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    let r = BASE[0], gg = BASE[1], b = BASE[2];
    for (const g of G) { const w = g.a * Math.exp(-(sq(i - g.x) + sq(j - g.y)) * g.inv); r += (g.c[0] - r) * w; gg += (g.c[1] - gg) * w; b += (g.c[2] - b) * w; }
    sky[j * cols + i] = pack(r | 0, gg | 0, b | 0);
  }
}

function scaleFor(e) { const far = 1 - SC.depth * 0.62; return SC.size * (e.A.scale || 1) * lerp(far, SC.near, e.z) * (e.sz || 1) * (e.bokeh ? 1.7 : 1); }
function makeEntity(A, opts = {}) {
  const dirRad = ((A.direction - 90) * Math.PI) / 180;
  const e = { A, x: opts.x ?? rand(0, R.W), y: opts.y ?? rand(0, R.H), z: opts.z ?? Math.pow(Math.random(), 0.85),
    seed: (seedCounter++ * 2654435761) >>> 16, pal: pick(A.variants), phase: rand(0, TAU), rateMul: rand(0.85, 1.15), speedMul: rand(0.75, 1.25),
    baseOff: rand(-1, 1), heading: 0, target: 0, retargetAt: 0, fade: opts.fade ?? 0, leaving: false, bokeh: !!opts.bokeh,
    speedMod: 1, phaseMod: 1, lastTrail: -1, trailFlip: 0, scared: 0, scareX: 0, scareY: 0,
    sz: 1 + rand(-1, 1) * SC.sizeJitter };   // individual size variation so the depth layers don't look uniform
  e.heading = e.target = dirRad + (A.mode === 'flow' ? e.baseOff * Math.PI * A.spread * 0.35 : rand(-1, 1) * Math.PI * A.spread);
  if (!e.bokeh && opts.x == null) {   // spawn where nobody else is
    for (let tries = 0; tries < 30; tries++) {
      const clash = entities.some(o => !o.bokeh && Math.hypot(o.x - e.x, o.y - e.y) < (bodyR(o) + bodyR(e)) * 1.1);
      if (!clash) break; e.x = rand(0, R.W); e.y = rand(0, R.H);
    }
  }
  return e;
}
function bodyR(e) { return e.A.radius * scaleFor(e) * R.cell * (e.A.bodyR || 0.62); }
function desiredCount(A) { const area = (innerWidth * innerHeight) / (1440 * 900); return Math.max(1, Math.round(A.count * SC.density * clamp(area, 0.35, 2.2))); }
function syncPopulation(initial = false) {
  const A = ANIMALS[current];
  const live = entities.filter(e => !e.leaving && e.A === A), want = desiredCount(A);
  for (let i = live.length; i < want; i++) entities.push(makeEntity(A, { fade: initial ? 1 : 0 }));
  live.slice(want).forEach(e => (e.leaving = true));
  const bWant = reduced || !CONFIG.bg.bokeh ? 0 : 2;
  bokehs.forEach(b => { if (b.A !== A) b.leaving = true; });
  const liveB = bokehs.filter(b => !b.leaving);
  for (let i = liveB.length; i < bWant; i++) bokehs.push(makeEntity(A, { bokeh: true, z: 1, fade: initial ? 1 : 0 }));
}
function switchAnimal(id) {
  if (!ANIMALS[id] || id === current) return;
  current = id; entities.forEach(e => (e.leaving = true)); bokehs.forEach(b => (b.leaving = true)); foods.length = 0;
  syncPopulation();
}
function addRipple(x, y, o = {}) {
  ripples.push({ x, y, age: 0, dur: o.dur ?? 0.9, maxR: o.maxR ?? 6, chars: o.chars ?? '·', color: o.color ?? [200, 210, 230] });
  if (ripples.length > 24) ripples.shift();
}
function tap(x, y) {   // butterflies scatter, frogs leap, koi get fed
  const A = ANIMALS[current], pale = mixc(A.swatch, WHITE, 0.55);
  if (A.feeds) {
    const n = 6 + ((Math.random() * 4) | 0);
    for (let i = 0; i < n; i++) {
      const a = rand(0, TAU), r = Math.sqrt(Math.random()) * 2.6 * R.cell, s = rand(0.3, 1.2) * R.cell;
      foods.push({ x: x + Math.cos(a) * r, y: y + Math.sin(a) * r, vx: Math.cos(a) * s, vy: Math.sin(a) * s, age: 0, life: rand(14, 18), tint: rand(0.85, 1.12) });
    }
    while (foods.length > 80) foods.shift();
    addRipple(x, y, { dur: 1.3, maxR: 7, chars: '~', color: [150, 185, 220] });
    return;
  }
  const reach = SC.reach * bgScale;
  for (const e of entities) {
    if (e.leaving) continue;
    const dx = e.x - x, dy = e.y - y, d = Math.hypot(dx, dy) || 1, lim = reach + A.radius * scaleFor(e) * R.cell;
    if (d > lim) continue;
    e.scared = Math.max(e.scared, 0.45 + 0.55 * (1 - d / lim)); e.scareX = dx / d; e.scareY = dy / d;
    if (A.onScare) A.onScare(e);
  }
  addRipple(x, y, { dur: 0.75, maxR: Math.max(4, (reach / R.cell) * 0.45), chars: A.rippleChars || '·', color: pale });
}

function stepScene(dt) {
  BG.energy += (BG.target - BG.energy) * (1 - Math.exp(-dt / CONFIG.bg.energyLag));
  const sp = SC.speed * BG.energy;
  simTime += dt; const t = simTime, reachPx = SC.reach * bgScale, all = entities.concat(bokehs);
  for (const f of foods) { f.age += dt; f.x += f.vx * dt; f.y += f.vy * dt; f.vx *= Math.pow(0.12, dt); f.vy *= Math.pow(0.12, dt); }
  for (let i = foods.length - 1; i >= 0; i--) if (foods[i].age > foods[i].life || foods[i].eaten) foods.splice(i, 1);
  for (const r of ripples) r.age += dt;
  while (ripples.length && ripples[0].age > ripples[0].dur) ripples.shift();

  for (const e of all) {
    const A = e.A, dirRad = ((A.direction - 90) * Math.PI) / 180;
    e.fade = e.leaving ? Math.max(0, e.fade - dt / 0.6) : Math.min(1, e.fade + dt / 0.9);
    if (e.scared > 0) e.scared = Math.max(0, e.scared - dt / 1.4);
    const scare = e.scared * SC.scare;
    e.speedMod = 1; e.phaseMod = 1; A.prep(e, SC.sway, t);
    if (scare > 0) { e.speedMod = Math.max(e.speedMod, 0.9); e.phaseMod *= 1 + scare * 1.6; }
    e.phase += dt * A.phaseRate * e.rateMul * e.phaseMod * (0.55 + 0.45 * sp);
    if (A.mode === 'flow') e.target = dirRad + e.baseOff * Math.PI * A.spread * 0.35 + (A.wobble ? A.wobble(e, t) * (0.4 + SC.sway * 1.2) : 0);
    else if (t >= e.retargetAt) { e.target = dirRad + rand(-1, 1) * Math.PI * A.spread; e.retargetAt = t + rand(A.retarget[0], A.retarget[1]); }

    let dx = Math.cos(e.target), dy = Math.sin(e.target);
    const k = scaleFor(e), reach = A.radius * k * R.cell;
    let boost = 1, turnMul = 1, crowd = 1.6;
    if (A.feeds && foods.length && !e.bokeh && !e.leaving) {   // koi go for the nearest pellet
      const hx = e.x + Math.cos(e.heading) * 6.5 * k * R.cell, hy = e.y + Math.sin(e.heading) * 6.5 * k * R.cell;
      let best = null, bestD = reachPx * 2.6;
      for (const f of foods) { if (f.eaten) continue; const d = Math.hypot(f.x - hx, f.y - hy); if (d < bestD) { bestD = d; best = f; } }
      if (best) {
        const close = clamp(1 - bestD / reachPx, 0, 1), far = bestD > reachPx;
        const fx = (best.x - hx) / (bestD || 1), fy = (best.y - hy) / (bestD || 1), pull = far ? 2.2 : 3 + 5 * close;
        dx += fx * pull; dy += fy * pull;
        boost = far ? 3.2 : 3.6 + 3.0 * close; turnMul = far ? 2.2 : 2.6 + 3.5 * close; crowd = far ? 0.8 : 0.35;
        if (bestD < 3.5 * k * R.cell) boost *= 0.45;
        if (bestD < (1.3 * k + 0.8) * R.cell && best.age > 0.4 && t >= (e.nextBite || 0)) {
          best.eaten = true; e.nextBite = t + rand(0.5, 0.9);
          addRipple(best.x, best.y, { dur: 0.7, maxR: 2.5, chars: '°', color: [170, 200, 230] });
          e.retargetAt = t + rand(0.4, 1.4);
        }
      }
    }
    if (!e.bokeh) for (const o of entities) {
      if (o === e || o.leaving || Math.abs(o.z - e.z) > 0.35) continue;
      const ox = e.x - o.x, oy = e.y - o.y, d = Math.hypot(ox, oy), lim = (reach + o.A.radius * scaleFor(o) * R.cell) * 0.75;
      if (d > 0 && d < lim) { const w = (1 - d / lim) * crowd; dx += (ox / d) * w; dy += (oy / d) * w; }
    }
    if (scare > 0 && !e.bokeh) { dx += e.scareX * 7 * scare; dy += e.scareY * 7 * scare; boost *= 1 + 2.2 * scare; turnMul *= 1 + 4 * scare; }
    if (A.hoverShy && pointer.active && !e.bokeh) {   // butterflies flutter away from the cursor
      const px = e.x - pointer.x, py = e.y - pointer.y, d = Math.hypot(px, py), lim = reach + 70 * bgScale;
      if (d > 0 && d < lim) { const w = (1 - d / lim) * 2.5; dx += (px / d) * w; dy += (py / d) * w; boost *= 1 + (1 - d / lim) * 0.9; turnMul *= 1.8; }
    }
    const turn = A.turn * turnMul * dt;
    e.heading += clamp(angleDiff(Math.atan2(dy, dx), e.heading), -turn, turn);
    const parallax = e.bokeh ? 0.55 : 0.55 + 0.45 * e.z;
    const v = A.speed * e.speedMul * e.speedMod * sp * parallax * boost * R.cell * k * 0.6;
    e.x += Math.cos(e.heading) * v * dt; e.y += Math.sin(e.heading) * v * dt;
    const m = reach + 4 * R.cell;
    if (e.x < -m) { e.x = R.W + m; e.y = rand(0, R.H); } else if (e.x > R.W + m) { e.x = -m; e.y = rand(0, R.H); }
    if (e.y < -m) { e.y = R.H + m; e.x = rand(0, R.W); } else if (e.y > R.H + m) { e.y = -m; e.x = rand(0, R.W); }
  }
  // hard separation: two animals never overlap
  for (let i = 0; i < entities.length; i++) for (let j = i + 1; j < entities.length; j++) {
    const a = entities[i], b = entities[j]; if (a.leaving || b.leaving) continue;
    const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 0.01, min = bodyR(a) + bodyR(b);
    if (d >= min) continue;
    const push = (min - d) * 0.5, nx = dx / d, ny = dy / d;
    a.x -= nx * push; a.y -= ny * push; b.x += nx * push; b.y += ny * push;
  }
  entities = entities.filter(e => !(e.leaving && e.fade <= 0));
  bokehs = bokehs.filter(e => !(e.leaving && e.fade <= 0));
}

const glyphs = [];
function rasterize(e, order, buf, transparentBg) {
  const A = e.A, k = scaleFor(e), cx = e.x / R.cell, cy = e.y / R.cell, rad = A.radius * k;
  const i0 = Math.max(0, Math.floor(cx - rad)), i1 = Math.min(R.cols - 1, Math.ceil(cx + rad));
  const j0 = Math.max(0, Math.floor(cy - rad)), j1 = Math.min(R.rows - 1, Math.ceil(cy + rad));
  if (i0 > i1 || j0 > j1) return;
  const ang = e.heading + (A.facing || 0), cs = Math.cos(ang) / k, sn = Math.sin(ang) / k;
  const bright = e.bokeh ? 1 : lerp(SC.dimFar, SC.brightNear, e.z), fade = e.fade, tick = (simTime * 5) | 0, cols = R.cols, occ = R.occ;
  for (let j = j0; j <= j1; j++) {
    const dy = j + 0.5 - cy;
    for (let i = i0; i <= i1; i++) {
      const dx = i + 0.5 - cx, u = dx * cs + dy * sn, v = -dx * sn + dy * cs;
      if (!A.sample(u, v, e)) continue;
      const idx = j * cols + i, a = out.a * fade;
      if (a <= 0.01) continue;
      if (out.ch) {
        if (transparentBg) continue;
        const set = out.ch, ch = set.length > 1 ? set[(hash2(i, j, e.seed + tick) * set.length) | 0] : set;
        glyphs.push(i, j, order, out.r * bright, out.g * bright, out.b * bright, a * (0.45 + 0.55 * bright), ch);
        continue;
      }
      const jit = 0.86 + 0.28 * hash2(i, j, e.seed);
      let r = out.r * jit, g = out.g * jit, b = out.b * jit;
      if (out.shine && hash2(i, j, e.seed ^ 77) < out.shine * 0.18) { r = lerp(r, 245, 0.65); g = lerp(g, 248, 0.65); b = lerp(b, 255, 0.65); }
      if (transparentBg) { buf[idx] = ((clamp(a * 255, 0, 255) | 0) << 24) | (clamp(b, 0, 255) << 16) | (clamp(g, 0, 255) << 8) | clamp(r, 0, 255); continue; }
      const p = buf[idx], t = a * Math.min(1, bright);
      if (bright > 1) { r *= bright; g *= bright; b *= bright; }   // near butterflies glow a little brighter
      buf[idx] = pack(clamp(lerp(p & 255, r, t), 0, 255) | 0, clamp(lerp((p >>> 8) & 255, g, t), 0, 255) | 0, clamp(lerp((p >>> 16) & 255, b, t), 0, 255) | 0);
      if (a > 0.5) occ[idx] = order;
    }
  }
}
function emitTrails(e) {
  if (e.bokeh || e.fade < 0.5) return;
  const A = e.A, tr = A.trail, k = scaleFor(e), ang = e.heading + (A.facing || 0), c = Math.cos(ang), s = Math.sin(ang);
  e.trailFlip = (e.trailFlip + 1) % tr.at.length;
  const [tu, tv] = tr.at[e.trailFlip];
  const i = Math.floor(e.x / R.cell + (tu * c - tv * s) * k), j = Math.floor(e.y / R.cell + (tu * s + tv * c) * k);
  if (i < 0 || j < 0 || i >= R.cols || j >= R.rows) return;
  const idx = j * R.cols + i;
  if (idx === e.lastTrail) return; e.lastTrail = idx;
  if (Math.random() > 0.75) return;
  R.tLife[idx] = lerp(0.35, 0.9, e.z); R.tChar[idx] = (Math.random() * tr.chars.length) | 0;
  R.tCol[idx * 3] = tr.color[0]; R.tCol[idx * 3 + 1] = tr.color[1]; R.tCol[idx * 3 + 2] = tr.color[2];
}
const FOOD = [204, 126, 58];
function renderScene(dt) {
  const buf = R.buf, cols = R.cols, t = simTime;
  if (R.skyAt < 0 || clock.t - R.skyAt > 66) { updateSky(clock.t / 1000); R.skyAt = clock.t; }
  buf.set(R.sky); R.occ.fill(-1); glyphs.length = 0;
  const sorted = entities.slice().sort((a, b) => a.z - b.z);
  for (let n = 0; n < sorted.length; n++) { rasterize(sorted[n], n, buf, false); emitTrails(sorted[n]); }
  for (const f of foods) {   // pellets float above the koi
    const i = Math.floor(f.x / R.cell), j = Math.floor(f.y / R.cell);
    if (i < 0 || j < 0 || i >= cols || j >= R.rows) continue;
    const a = clamp(f.age / 0.18) * clamp((f.life - f.age) / 2.5); if (a <= 0.02) continue;
    const idx = j * cols + i, p = buf[idx];
    buf[idx] = pack(clamp(lerp(p & 255, FOOD[0] * f.tint, a), 0, 255) | 0, clamp(lerp((p >>> 8) & 255, FOOD[1] * f.tint, a), 0, 255) | 0, clamp(lerp((p >>> 16) & 255, FOOD[2] * f.tint, a), 0, 255) | 0);
    R.occ[idx] = 32000;
  }
  R.loCtx.putImageData(R.img, 0, 0);
  const ctx = wctx;
  ctx.imageSmoothingEnabled = false; ctx.drawImage(R.lo, 0, 0, R.cols * R.cell, R.rows * R.cell); ctx.drawImage(R.overlay, 0, 0);
  ctx.font = R.font; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const half = R.cell / 2 + R.line / 2, occ = R.occ;
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  for (const s of stars) {   // strong twinkle: dips almost to nothing, then blooms
    const ci = (s.x / R.cell) | 0, cj = (s.y / R.cell) | 0;
    if (occ[cj * cols + ci] >= 0) continue;
    const w = reduced ? 0.6 : 0.5 + 0.5 * Math.sin(clock.t / 1000 * s.sp * TAU + s.ph);
    const tw = w * w * w, a = s.b * (0.08 + 0.92 * tw);
    if (a < 0.02) continue;
    const z = s.size * (0.75 + 0.45 * tw);
    ctx.globalAlpha = a; ctx.drawImage(starSprite, s.x - z / 2, s.y - z / 2, z, z);
    if (s.big) { const f = z * 1.9; ctx.globalAlpha = a * 0.55; ctx.drawImage(flareSprite, s.x - f / 2, s.y - f / 2, f, f); }
  }
  ctx.restore();
  const A = ANIMALS[current], tc = A.trail.chars, life = R.tLife, decay = dt / A.trail.life;
  for (let idx = 0; idx < life.length; idx++) {
    const l = life[idx]; if (l <= 0) continue;
    const nl = l - decay; life[idx] = nl;
    if (nl <= 0.02 || occ[idx] >= 0) continue;
    ctx.fillStyle = `rgba(${R.tCol[idx * 3]},${R.tCol[idx * 3 + 1]},${R.tCol[idx * 3 + 2]},${(nl * 0.55).toFixed(3)})`;
    ctx.fillText(tc[R.tChar[idx] % tc.length], (idx % cols) * R.cell + half, ((idx / cols) | 0) * R.cell + half);
  }
  for (let g = 0; g < glyphs.length; g += 8) {
    const i = glyphs[g], j = glyphs[g + 1];
    if (occ[j * cols + i] > glyphs[g + 2]) continue;
    ctx.fillStyle = `rgba(${glyphs[g + 3] | 0},${glyphs[g + 4] | 0},${glyphs[g + 5] | 0},${glyphs[g + 6].toFixed(3)})`;
    ctx.fillText(glyphs[g + 7], i * R.cell + half, j * R.cell + half);
  }
  for (const rp of ripples) {
    const p = clamp(rp.age / rp.dur), radius = 0.6 + rp.maxR * (1 - Math.pow(1 - p, 2.2)), alpha = Math.pow(1 - p, 1.3) * 0.8;
    if (alpha <= 0.02) continue;
    const ci = rp.x / R.cell, cj = rp.y / R.cell, n = Math.max(8, Math.ceil(TAU * radius * 1.15)), seen = new Set();
    ctx.fillStyle = `rgba(${rp.color[0] | 0},${rp.color[1] | 0},${rp.color[2] | 0},${alpha.toFixed(3)})`;
    for (let q = 0; q < n; q++) {
      const a = (q / n) * TAU, i = Math.floor(ci + Math.cos(a) * radius), j = Math.floor(cj + Math.sin(a) * radius), key = i * 65536 + j;
      if (seen.has(key) || i < 0 || j < 0 || i >= cols || j >= R.rows) continue;
      seen.add(key); ctx.fillText(rp.chars[q % rp.chars.length], i * R.cell + half, j * R.cell + half);
    }
  }
  if (bokehs.length) {   // big out-of-focus foreground animals (soft upscale = blur)
    R.bbuf.fill(0); for (const b of bokehs) rasterize(b, 0, R.bbuf, true);
    R.bloCtx.putImageData(R.bimg, 0, 0);
    ctx.save(); ctx.globalAlpha = 0.5; ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(R.blo, 0, 0, R.cols * R.cell, R.rows * R.cell); ctx.restore();
  }
  BG.dirty = true;
}


/* ═══ TEXT → HEIGHT MAP (browser shaping, so conjuncts like स्ते stay intact) ═══ */
const maskCanvas = document.createElement('canvas'), mctx = maskCanvas.getContext('2d', { willReadFrequently: true });
const heightCanvas = document.createElement('canvas'), hctx = heightCanvas.getContext('2d');
const ts = isMobile ? 0.6 : CONFIG.glass.texScale;
const hasFilter = 'filter' in CanvasRenderingContext2D.prototype;
const tmpA = document.createElement('canvas'), tmpACtx = tmpA.getContext('2d');
let maskDirty = true, currentDraw = null;

function layoutWord(word, big) {
  const f = fontFor(word), T = CONFIG.type;
  mctx.setTransform(1, 0, 0, 1, 0, 0);
  mctx.direction = f.rtl ? 'rtl' : 'ltr'; mctx.textAlign = 'left'; mctx.textBaseline = 'alphabetic';
  mctx.font = `${f.weight} 100px ${f.stack}`;
  const m = mctx.measureText(word);
  const iw = m.actualBoundingBoxLeft + m.actualBoundingBoxRight, ih = m.actualBoundingBoxAscent + m.actualBoundingBoxDescent;
  const size = Math.min((big ? T.namasteWidth : T.width) * W / iw, (big ? T.namasteMaxHeight : T.maxHeight) * H / ih) * 100;
  const k = size / 100, L = m.actualBoundingBoxLeft * k, R_ = m.actualBoundingBoxRight * k,
        A = m.actualBoundingBoxAscent * k, D = m.actualBoundingBoxDescent * k;
  let x0 = W / 2 - (R_ - L) / 2; const y0 = H * T.centerY - (D - A) / 2;
  let dot = null;
  if (!big && T.dot > 0) {   // a dot in front of each hello (on the reading-start side)
    const dd = size * T.dot, gap = size * 0.16, dir = f.rtl ? -1 : 1;
    x0 += dir * (dd + gap) / 2;
    dot = { x: f.rtl ? x0 + R_ + gap + dd / 2 : x0 - L - gap - dd / 2, y: y0 + (D - A) / 2, r: dd / 2 };
  }
  return { word, f, size, dot, font: `${f.weight} ${size}px ${f.stack}`, x0, y0, left: x0 - L, right: x0 + R_, top: y0 - A, bottom: y0 + D };
}
function beginMask(lay) {
  mctx.setTransform(1, 0, 0, 1, 0, 0); mctx.globalAlpha = 1;
  mctx.fillStyle = '#000'; mctx.fillRect(0, 0, maskCanvas.width, maskCanvas.height);
  if (!lay) return;
  mctx.setTransform(ts, 0, 0, ts, 0, 0); mctx.fillStyle = '#fff';
  mctx.font = lay.font; mctx.direction = lay.f.rtl ? 'rtl' : 'ltr'; mctx.textAlign = 'left'; mctx.textBaseline = 'alphabetic';
}
function finishMask(lay) {
  const blur = lay ? Math.max(6, lay.size * (CONFIG.glass.plain ? 0.11 : CONFIG.glass.bevel)) * ts : 4;
  U.tap = clamp(blur * 0.4, 1.5, 10);
  hctx.setTransform(1, 0, 0, 1, 0, 0); hctx.fillStyle = '#000'; hctx.fillRect(0, 0, heightCanvas.width, heightCanvas.height);
  if (hasFilter) { hctx.filter = `blur(${blur.toFixed(1)}px)`; hctx.drawImage(maskCanvas, 0, 0); hctx.filter = 'none'; }
  else { // Safari fallback: down/up-sample blur
    const f = Math.max(2, blur * 0.9);
    tmpA.width = Math.max(1, Math.round(maskCanvas.width / f)); tmpA.height = Math.max(1, Math.round(maskCanvas.height / f));
    tmpACtx.imageSmoothingQuality = 'high'; tmpACtx.drawImage(maskCanvas, 0, 0, tmpA.width, tmpA.height);
    hctx.imageSmoothingQuality = 'high'; hctx.drawImage(tmpA, 0, 0, heightCanvas.width, heightCanvas.height);
  }
  maskDirty = true;
}
// red channel = this word, green channel = the previous word (the shader dissolves between them cell by cell)
function drawWord(lay, prev) {
  beginMask(lay); mctx.globalCompositeOperation = 'lighter';
  const put = (l, col) => {
    mctx.fillStyle = col; mctx.font = l.font; mctx.direction = l.f.rtl ? 'rtl' : 'ltr';
    mctx.fillText(l.word, l.x0, l.y0);
    if (l.dot) { mctx.beginPath(); mctx.arc(l.dot.x, l.dot.y, l.dot.r, 0, TAU); mctx.fill(); }
  };
  if (prev) put(prev, '#00ff00');
  put(lay, '#ff0000');
  mctx.globalCompositeOperation = 'source-over';
  finishMask(lay);
}

// the swap between greetings: inside the line's box, the old word leaves upward and the new one rises from below (p 0 → 1)
function drawRise(lay, prev, p) {
  beginMask(lay);
  const pad = lay.size * .12, top = Math.min(lay.top, prev ? prev.top : lay.top) - pad, bot = Math.max(lay.bottom, prev ? prev.bottom : lay.bottom) + pad, h = bot - top;
  mctx.save(); mctx.beginPath(); mctx.rect(0, top, W, h); mctx.clip();
  const put = (l, dy, a) => {
    mctx.globalAlpha = a; mctx.font = l.font; mctx.direction = l.f.rtl ? 'rtl' : 'ltr';
    mctx.fillText(l.word, l.x0, l.y0 + dy);
    if (l.dot) { mctx.beginPath(); mctx.arc(l.dot.x, l.dot.y + dy, l.dot.r, 0, TAU); mctx.fill(); }
  };
  if (prev && p < 1) put(prev, -h * p, 1 - p * .6);
  put(lay, h * (1 - p), 1);
  mctx.restore(); mctx.globalAlpha = 1;
  finishMask(lay);
}

/* नमस्ते: locate the शिरोरेखा and the grapheme columns */
function prepNamaste() {
  const lay = layoutWord(CONFIG.greetings[CONFIG.greetings.length - 1][0], true);
  beginMask(lay); mctx.fillText(lay.word, lay.x0, lay.y0);
  const x = Math.max(0, Math.floor(lay.left * ts)), y = Math.max(0, Math.floor(lay.top * ts));
  const w = Math.max(1, Math.min(maskCanvas.width - x, Math.ceil((lay.right - lay.left) * ts)));
  const h = Math.max(1, Math.min(maskCanvas.height - y, Math.ceil((lay.bottom - lay.top) * ts)));
  const data = mctx.getImageData(x, y, w, h).data, rows = [];
  for (let r = 0; r < h; r++) { let c = 0; for (let i = 0; i < w; i++) if (data[(r * w + i) * 4] > 127) c++; rows.push(c); }
  let best = 0; for (let r = 0; r < h * 0.55; r++) if (rows[r] > rows[best]) best = r;
  let a = best, b = best; while (a > 0 && rows[a - 1] >= rows[best] * 0.6) a--; while (b < h - 1 && rows[b + 1] >= rows[best] * 0.6) b++;
  lay.barTop = (y + a) / ts; lay.barBot = (y + b + 1) / ts;
  mctx.setTransform(1, 0, 0, 1, 0, 0);
  const segs = window.Intl && Intl.Segmenter ? [...new Intl.Segmenter('hi', { granularity: 'grapheme' }).segment(lay.word)].map(s => s.segment) : [lay.word];
  const cols = [lay.left - 8]; let pre = '';
  for (let i = 0; i < segs.length - 1; i++) { pre += segs[i]; const bx = lay.x0 + mctx.measureText(pre).width; if (bx > cols[cols.length - 1] + 4 && bx < lay.right - 4) cols.push(bx); }
  cols.push(lay.right + 8);
  lay.cols = cols.map(v => Math.round(v * ts) / ts);
  lay.barTop = Math.round(lay.barTop * ts) / ts; lay.barBot = Math.round(lay.barBot * ts) / ts;
  return lay;
}
/* नमस्ते comes into existence from pixels: grid-aligned squares fly in, lock into the word, then resolve into smooth type */
function buildParticles(lay) {
  const NM = CONFIG.namaste, P = NM.pixel;
  beginMask(lay); mctx.fillText(lay.word, lay.x0, lay.y0);
  const data = mctx.getImageData(0, 0, maskCanvas.width, maskCanvas.height).data, mw = maskCanvas.width;
  const list = [], span = Math.max(1, lay.right - lay.left);
  for (let gy = Math.floor(lay.top / P); gy * P <= lay.bottom; gy++) for (let gx = Math.floor(lay.left / P); gx * P <= lay.right; gx++) {
    const cx = Math.round((gx * P + P / 2) * ts), cy = Math.round((gy * P + P / 2) * ts);
    if (cx < 0 || cy < 0 || cx >= mw || cy >= maskCanvas.height || data[(cy * mw + cx) * 4] < 110) continue;
    const tx = gx * P, ty = gy * P;
    list.push({ tx, ty, sx: Math.floor(rand(0, W) / P) * P, sy: Math.floor(rand(0, H) / P) * P,
      d: ((tx - lay.left) / span) * NM.spread + Math.random() * NM.jitter, dur: NM.travel * rand(0.9, 1.1), arc: rand(-1, 1) * H * 0.06 });
  }
  return { P, list };
}
const LAND = 0.78;   // with ease-out, a pixel is visually home by this point of its flight
function drawAssembly(lay, parts, t, prev) {
  beginMask(lay);
  const c = mctx, P = parts.P, s0 = P - 1, intro = clamp(t / 260);
  if (prev && t < 320) {   // the last greeting melts away as the pixels take off
    c.globalAlpha = 1 - E.outQuad(t / 320); c.font = prev.font; c.direction = prev.f.rtl ? 'rtl' : 'ltr';
    c.fillText(prev.word, prev.x0, prev.y0);
    if (prev.dot) { c.beginPath(); c.arc(prev.dot.x, prev.dot.y, prev.dot.r, 0, TAU); c.fill(); }
    c.font = lay.font; c.direction = 'ltr';
  }
  // the smooth word grows in exactly as fast as pixels land, so the pixelated form never lingers
  let landed = 0;
  for (const q of parts.list) if ((t - q.d) / q.dur >= LAND) landed++;
  const sm = parts.list.length ? Math.pow(landed / parts.list.length, 1.2) : 1;
  if (sm < 1) for (const q of parts.list) {
    const p = clamp((t - q.d) / q.dur), home = p >= LAND, e = E.outQuart(p);
    const a = home ? 1 - sm : (0.3 + 0.7 * smooth(0, 0.3, p)) * intro;
    if (a < 0.01) continue;
    const x = home ? q.tx : lerp(q.sx, q.tx, e), y = home ? q.ty : lerp(q.sy, q.ty, e) + Math.sin(p * Math.PI) * q.arc;
    const z = home ? s0 : s0 * (0.55 + 0.45 * e);
    c.globalAlpha = a; c.fillRect(x + (P - z) / 2, y + (P - z) / 2, z, z);
  }
  if (sm > 0) { c.globalAlpha = sm; c.fillText(lay.word, lay.x0, lay.y0); }
  c.globalAlpha = 1;
  finishMask(lay);
}

/* ═══ HANDOFF to the site's white butterfly background ═══
   During the exit the site background follows the loader's butterflies exactly (sync),
   and the shader fades the dark scene into a live picture of it (the "hero" texture). */
let handingOff = false;
const plainWhite = document.createElement('canvas'); plainWhite.width = plainWhite.height = 2;
plainWhite.getContext('2d').fillStyle = '#fff'; plainWhite.getContext('2d').fillRect(0, 0, 2, 2);
function butterflyStates() {
  const V = ANIMALS.butterflies.variants;
  return entities.filter(e => !e.leaving).map(e => ({ x: e.x, y: e.y, z: e.z, heading: e.heading, phase: e.phase, sz: e.sz,
    seed: e.seed, baseOff: e.baseOff, rateMul: e.rateMul, speedMul: e.speedMul,
    scared: e.scared, scareX: e.scareX, scareY: e.scareY, variant: Math.max(0, V.indexOf(e.pal)) }));
}
function beginHandoff() {
  if (handingOff) return;
  handingOff = true;
  if (!site) return;
  site.hold(true); site.sync(butterflyStates()); site.start(); site.renderNow();
}
function heroSource() { return site ? site.canvas : plainWhite; }

/* ═══ WEBGL: one canvas, background refracted through white glass letterforms ═══ */
const glCanvas = $('gl');
const U = { pix: 0, mix: 1, tap: 2, glass: 1, wobble: 0, glow: 0, sweep: -1, sweepAmt: 0, scale: 1, split: 0, splitY: 0.4, cx: 0.5, cy: 0.4,
            heroIn: 0, refK: 1, fin: 0, wcx: 0.5, wcy: 0.46 };
const mouse = { x: -9999, y: -9999, active: false, lx: 0.32, ly: 0.22 };
let gl = null, prog = null, loc = {}, tex = {};
const FRAG = `
precision highp float;
uniform sampler2D uBg, uMask, uHeight, uHero;
uniform vec2 uRes, uTexel, uMouse, uCenter, uWordC;
uniform float uStyle, uHalo, uPlain, uTap, uWhite, uTime, uIOR, uThick, uDisp, uNormal, uMag, uFres, uSpec, uShine, uCaus;
uniform float uWobble, uGlow, uSweep, uSweepAmt, uGlass, uScale, uSplit, uSplitY, uHeroIn, uRefK, uFin;
uniform vec3 uWarm;
uniform vec2 uCss;
uniform float uPix, uMix, uGrid;
float hash(vec2 c) { return fract(sin(dot(c, vec2(12.9898, 78.233))) * 43758.5453); }
float cellVal(vec2 c) {   // one pixel of the pixelated word, dissolving cell-by-cell from the previous word
  vec2 mk = texture2D(uMask, (c + 0.5) * uPix / uCss).rg;
  return step(0.5, mix(mk.g, mk.r, step(hash(c), uMix)));
}
vec3 scene(vec2 p, float hero) {
  vec3 b = texture2D(uBg, p).rgb;
  return hero > 0.0 ? mix(b, texture2D(uHero, p).rgb, hero) : b;
}
void main() {
  vec2 uv = vec2(gl_FragCoord.x / uRes.x, 1.0 - gl_FragCoord.y / uRes.y);
  float aspect = uRes.x / uRes.y;
  // expansion: horizon split + scale past camera
  float side = uv.y < uSplitY ? -1.0 : 1.0;
  float gap = step(abs(uv.y - uSplitY), uSplit) * step(0.0001, uSplit);
  vec2 tuv = uv; tuv.y -= side * uSplit;
  tuv = uCenter + (tuv - uCenter) / uScale;
  float inside = step(0.0, tuv.x) * step(tuv.x, 1.0) * step(0.0, tuv.y) * step(tuv.y, 1.0);
  float vis = uGlass * (1.0 - gap) * uRefK;
  vec2 hh = texture2D(uHeight, tuv).rg * inside;
  float hb = mix(hh.g, hh.r, uMix);            // R = current word, G = previous word
  float glass, ring;
  if (uPix > 0.0) {                            // pixelated type on the background grid
    vec2 c = floor(tuv * uCss / uPix);
    float self = cellVal(c);
    float nb = max(max(cellVal(c + vec2(1.0, 0.0)), cellVal(c - vec2(1.0, 0.0))), max(cellVal(c + vec2(0.0, 1.0)), cellVal(c - vec2(0.0, 1.0))));
    glass = self; ring = (1.0 - self) * nb;
  } else {
    vec2 mk = texture2D(uMask, tuv).rg;
    glass = smoothstep(0.25, 0.75, mix(mk.g, mk.r, uMix));
    ring = smoothstep(0.26, 0.42, hb);
  }
  glass *= uGlass * inside * (1.0 - gap);

  vec3 outC = scene(uv, max(gap, uFin));
  // white outline (outline style) + a barely-there white radiance around the words
  vec2 gm = mod(uv * uCss, uGrid);
  float gridLine = step(0.0001, uPix) * (1.0 - step(1.0, min(gm.x, gm.y)));
  outC = mix(outC, vec3(0.96, 0.97, 1.0), uStyle * ring * vis * (1.0 - 0.55 * gridLine));
  outC += vec3(0.92, 0.95, 1.0) * uHalo * pow(smoothstep(0.0, 0.6, hb), 1.6) * vis;
  if (glass < 0.001) { gl_FragColor = vec4(outC, 1.0); return; }

  // Sobel over a bevel-sized footprint → smooth normals, no 8-bit grain
  vec2 d = uTexel * uTap;
  float h  = texture2D(uHeight, tuv).r;
  float hl = texture2D(uHeight, tuv - vec2(d.x, 0.0)).r, hr = texture2D(uHeight, tuv + vec2(d.x, 0.0)).r;
  float hu = texture2D(uHeight, tuv - vec2(0.0, d.y)).r, hd = texture2D(uHeight, tuv + vec2(0.0, d.y)).r;
  float a1 = texture2D(uHeight, tuv + vec2(-d.x, -d.y)).r, a2 = texture2D(uHeight, tuv + vec2(d.x, -d.y)).r;
  float a3 = texture2D(uHeight, tuv + vec2(-d.x, d.y)).r,  a4 = texture2D(uHeight, tuv + vec2(d.x, d.y)).r;
  vec2 g = vec2((a2 + 2.0 * hr + a4) - (a1 + 2.0 * hl + a3), (a3 + 2.0 * hd + a4) - (a1 + 2.0 * hu + a2)) * 0.25 * uNormal * 2.0 / uTap;
  g += uWobble * vec2(sin(tuv.y * 38.0 + uTime * 23.0), cos(tuv.x * 31.0 - uTime * 19.0)) * 0.55 * h;
  float glassOn = 1.0 - uPlain;
  g *= glassOn;
  vec3 N = normalize(vec3(-g, 1.0));
  float slope = clamp(length(g), 0.0, 1.5);

  // refraction + lens magnification + chromatic dispersion
  float k = (uIOR - 1.0) * uThick * uRefK;
  vec2 off = g * k / max(uScale * 0.35, 1.0);
  vec2 mag = (uWordC - uv) * uMag * h * uRefK * glassOn;
  vec2 base = uv + off + mag;
  vec2 dsp = off * uDisp;
  float hero = max(uHeroIn, uFin);
  vec3 refr = vec3(scene(base - dsp, hero).r, scene(base, hero).g, scene(base + dsp, hero).b);

  // lighting (light follows cursor)
  float hl_ = uRefK;
  vec3 L = normalize(vec3((uMouse - uv) * vec2(aspect, 1.0), 0.45));
  vec3 Hh = normalize(L + vec3(0.0, 0.0, 1.0));
  float ndh = max(dot(N, Hh), 0.0);
  float spec = (pow(ndh, uShine) + pow(ndh, 9.0) * 0.08) * uSpec * (0.25 + 0.75 * smoothstep(0.03, 0.35, slope));
  float fres = pow(smoothstep(0.45, 1.3, slope), 2.0) * uFres;   // only the rims reflect
  float caus = max(-(hl + hr + hu + hd - 4.0 * h), 0.0) * 40.0 * uCaus * 2.0 / uTap;
  vec3 warmW = mix(vec3(1.0), uWarm, 0.35);
  vec3 inC = refr * (1.0 - 0.12 * smoothstep(0.6, 1.3, slope) * (1.0 - fres) * hl_);
  // white letter body; the bevelled rims stay glass and bend the scene behind
  float body = uWhite * mix(1.0 - smoothstep(0.75, 1.35, slope), 1.0, uPlain) * hl_;
  inC = mix(inC, mix(vec3(0.95, 0.965, 1.0), vec3(0.02, 0.024, 0.035), uStyle), body);
  inC += (fres * vec3(1.0) * 0.6 + spec * vec3(1.0, 0.98, 0.95) + caus * warmW) * hl_ * glassOn;
  inC += uGlow * (0.3 + 1.2 * fres) * mix(vec3(1.0), uWarm, 0.5);
  float x2 = uv.x + (uv.y - 0.5) * 0.35;
  float band = exp(-pow((x2 - uSweep) / 0.055, 2.0));
  inC += band * uSweepAmt * (0.18 + 1.4 * fres + spec) * mix(vec3(1.0), uWarm, 0.45);
  vec3 col = mix(outC, inC, glass);
  col = mix(col, col * 0.45, gridLine * glass);  // the grid runs through the pixel letters too
  gl_FragColor = vec4(col, 1.0);
}`;
const VERT = `attribute vec2 p; void main(){ gl_Position = vec4(p, 0.0, 1.0); }`;

function initGL() {
  try {
    gl = glCanvas.getContext('webgl', { antialias: false, alpha: false, premultipliedAlpha: false, preserveDrawingBuffer: false });
    if (!gl) return false;
    const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
    prog = gl.createProgram();
    gl.attachShader(prog, sh(gl.VERTEX_SHADER, VERT)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FRAG));
    gl.linkProgram(prog); if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
    gl.useProgram(prog);
    const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const pl = gl.getAttribLocation(prog, 'p'); gl.enableVertexAttribArray(pl); gl.vertexAttribPointer(pl, 2, gl.FLOAT, false, 0, 0);
    ['uCss','uPix','uMix','uGrid','uStyle','uHalo','uPlain','uTap','uWhite','uBg','uMask','uHeight','uHero','uRes','uTexel','uMouse','uCenter','uWordC','uTime','uIOR','uThick','uDisp','uNormal','uMag','uFres',
     'uSpec','uShine','uCaus','uWobble','uGlow','uSweep','uSweepAmt','uGlass','uScale','uSplit','uSplitY','uHeroIn','uRefK','uFin','uWarm']
      .forEach(n => loc[n] = gl.getUniformLocation(prog, n));
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    ['bg','mask','height','hero'].forEach((n, i) => {
      const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 255]));
      tex[n] = { t, unit: i };
    });
    return true;
  } catch (e) { console.warn('WebGL unavailable → CSS fallback', e); gl = null; return false; }
}
function upload(name, canvas) { gl.activeTexture(gl.TEXTURE0 + tex[name].unit); gl.bindTexture(gl.TEXTURE_2D, tex[name].t);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, canvas); }
function renderGL() {
  if (BG.dirty) { upload('bg', bgCanvas); BG.dirty = false; }
  if (maskDirty) { upload('mask', maskCanvas); upload('height', heightCanvas); maskDirty = false; }
  if (handingOff) upload('hero', heroSource());   // live white page under the zoom
  const G = CONFIG.glass, f = (n, ...v) => gl[`uniform${v.length}f`](loc[n], ...v);
  gl.viewport(0, 0, glCanvas.width, glCanvas.height);
  gl.uniform1i(loc.uBg, 0); gl.uniform1i(loc.uMask, 1); gl.uniform1i(loc.uHeight, 2); gl.uniform1i(loc.uHero, 3);
  f('uRes', glCanvas.width, glCanvas.height); f('uTexel', 1 / maskCanvas.width, 1 / maskCanvas.height);
  f('uCss', W, H); f('uPix', U.pix); f('uMix', U.mix); f('uGrid', R.cell / bgScale);
  f('uStyle', TEXT_STYLE === 'outline' ? 1 : 0); f('uHalo', CONFIG.type.halo); f('uPlain', G.plain ? 1 : 0); f('uTap', U.tap); f('uWhite', G.white); f('uMouse', mouse.lx, mouse.ly); f('uCenter', U.cx, U.cy); f('uWordC', U.wcx, U.wcy); f('uTime', clock.t / 1000);
  f('uIOR', G.ior); f('uThick', G.thickness); f('uDisp', G.dispersion); f('uNormal', G.normalScale * ts); f('uMag', G.magnify);
  f('uFres', G.fresnel); f('uSpec', G.specular); f('uShine', G.shininess); f('uCaus', G.caustics);
  f('uWobble', U.wobble); f('uGlow', U.glow); f('uSweep', U.sweep); f('uSweepAmt', U.sweepAmt); f('uGlass', U.glass);
  f('uScale', U.scale); f('uSplit', U.split); f('uSplitY', U.splitY); f('uHeroIn', U.heroIn); f('uRefK', U.refK); f('uFin', U.fin);
  f('uWarm', ...CONFIG.palette.warm);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
}

/* ═══ CSS / Canvas2D fallback (no WebGL) ═══ */
const fb = $('fbWord'), bg2d = $('bg2d');
function fbShow(lay, opacity = 1) {
  if (gl) return;
  fb.style.display = 'block'; fb.textContent = lay.word; fb.style.font = lay.font; fb.style.direction = lay.f.rtl ? 'rtl' : 'ltr';
  fb.style.lineHeight = '1'; fb.style.left = lay.left + 'px'; fb.style.top = '0px';
  fb.style.transform = `translateY(${lay.y0 - lay.size * 0.8}px)`; fb.style.opacity = opacity;
}

/* ═══ SIZING ═══ */
// adaptive resolution: when frames keep running slow (a weak GPU, software GL), the glass layer draws fewer pixels;
// with headroom again it climbs back. Judged on the median frame of the last 30, so one long task doesn't trip it;
// the gap between the two thresholds keeps it from flapping
let glScale = 1;
const dts = [];
function sizeGL() {
  const dpr = Math.min(devicePixelRatio || 1, CONFIG.maxDpr) * glScale;
  glCanvas.width = Math.round(W * dpr); glCanvas.height = Math.round(H * dpr);
}
function adapt(dt) {
  dts.push(dt); if (dts.length < 30) return;
  const med = dts.sort((a, b) => a - b)[15]; dts.length = 0;
  const next = med > 24 ? Math.max(0.4, glScale * 0.75) : med < 18 && glScale < 1 ? Math.min(1, glScale / 0.75) : glScale;
  if (next !== glScale) { glScale = next; sizeGL(); }
}
function resize() {
  W = innerWidth; H = innerHeight;
  sizeGL();
  bgCanvas.width = Math.round(W * bgScale); bgCanvas.height = Math.round(H * bgScale);
  bg2d.width = bgCanvas.width; bg2d.height = bgCanvas.height;
  maskCanvas.width = heightCanvas.width = Math.round(W * ts); maskCanvas.height = heightCanvas.height = Math.round(H * ts);
  bgResize(); renderScene(0);
  if (currentDraw) currentDraw(); else { beginMask(null); finishMask(null); }
}

/* ═══ UI helpers ═══ */
const labelEl = $('label'), iamEl = $('iam'), uiEl = $('ui');
function showLabel(text, lay) { if (!CONFIG.type.labels) return; labelEl.textContent = text; labelEl.style.top = (lay.bottom + H * 0.045) + 'px'; labelEl.style.opacity = text ? 1 : 0; }

/* ═══ CHOREOGRAPHY ═══ */
const N = CONFIG.greetings.length;
// every greeting gets the same beat — no language is emphasised over another
function durationFor(i) { const T = CONFIG.timing; return i === N - 2 ? T.lastHold : T.each; }
function energyFor(i) { const en = CONFIG.bg.energy; return lerp(en.calm, en.lively, smooth(0, 1, i / 8)); }
// the sequence only moves as fast as the site actually loads: fast network → fast intro, slow network → slower intro
async function waitForLoad(i) {
  const need = (i + 1) / (N - 1) * 0.98, t0 = clock.t;
  while (Counter.eff < need && clock.t - t0 < CONFIG.timing.maxEach) await wait(16);
}

let lastLay = null;
async function run() {
  await Promise.race([latinReady, wait(1500)]);
  const store = (() => { try { return sessionStorage; } catch (e) { return { getItem() {}, setItem() {} }; } })();
  const short = CONFIG.shortOnReturn && !reduced && store.getItem(CONFIG.sessionKey) === '1';
  const T = CONFIG.timing, TM = short ? { ...T, ...T.short } : T;
  if (!short && !reduced) {
    let total = 0; for (let i = 0; i < N - 1; i++) total += durationFor(i);
    Counter.expected = clock.t + total;
    let prev = null;
    U.pix = CONFIG.type.pixel;
    for (let i = 0; i < N - 1; i++) {
      const [word, label] = CONFIG.greetings[i];
      const lay = layoutWord(word, false), dur = durationFor(i);
      currentDraw = () => { const l = layoutWord(word, false); drawWord(l, null); U.mix = 1; fbShow(l); showLabel(label, l); };
      const from = prev; U.mix = 1;
      drawRise(lay, from, 0); fbShow(lay); showLabel(label, lay); prev = lay;
      tween(Math.min(dur * 0.9, CONFIG.type.rise), p => drawRise(lay, from, E.outQuart(p)));   // rises in, like the name does
      U.wcx = (lay.left + lay.right) / 2 / W; U.wcy = (lay.top + lay.bottom) / 2 / H;
      BG.target = energyFor(i);
      await wait(dur);
      await waitForLoad(i);
    }
    lastLay = prev;                    // नमस्ते's pixels start the instant the last greeting finishes — no gap
    BG.target = CONFIG.bg.energy.hush;
  } else {
    BG.target = CONFIG.bg.energy.hush;
    Counter.expected = clock.t + 400;
  }

  await allLoaded;                     // never land before the site is ready
  store.setItem(CONFIG.sessionKey, '1');

  // नमस्ते — the arrival
  let lay = prepNamaste();
  const center = () => { U.wcx = (lay.left + lay.right) / 2 / W; U.wcy = (lay.top + lay.bottom) / 2 / H; };
  center(); U.glass = 1; U.wobble = 0; U.pix = 0; U.mix = 1;   // नमस्ते is smooth type, assembled from pixels
  Counter.cap0 = Counter.v / 100; Counter.arrivalP = 0;
  const NM = CONFIG.namaste, assemble = NM.spread + NM.jitter + NM.travel * 1.1 * LAND + 40;
  let parts = buildParticles(lay), aT = 0;
  currentDraw = () => { lay = prepNamaste(); center(); parts = buildParticles(lay); drawAssembly(lay, parts, aT, null); fbShow(lay); };

  if (reduced || !gl) {
    aT = 1e9; currentDraw();
    await tween(T.reducedFade, p => { U.glass = p; Counter.arrivalP = p; if (!gl) fb.style.opacity = p; });
  } else {
    await tween(assemble, p => { aT = p * assemble; drawAssembly(lay, parts, aT, lastLay); Counter.arrivalP = p; });
    aT = 1e9; drawAssembly(lay, parts, aT, null);
  }
  Counter.landed = true; U.glow = 0;

  // the presence: hold, one sweep of light, name reveal
  iamEl.style.transform = `translateY(${lay.bottom + H * 0.085}px)`;   // same spot as top (it sits at 0), minus a layout shift (CLS)
  tween(TM.sweep, p => { U.sweep = lerp(-0.25, 1.35, E.inOutCubic(p)); U.sweepAmt = reduced ? 0 : Math.sin(p * Math.PI) * 0.6 + 0.4; })
    .then(() => { U.sweepAmt = 0; });
  wait(TM.nameDelay).then(() => iamEl.classList.add('on'));
  await wait(TM.hold);

  // the exit: zoom into नमस्ते — it rushes toward the camera and vanishes, and the portfolio opens behind it
  const X = CONFIG.expand;
  U.cx = U.wcx; U.cy = U.wcy; U.split = 0;
  beginHandoff();
  if (reduced || !gl) {
    await tween(reduced ? T.reducedFade : TM.expand, p => { glCanvas.style.opacity = bg2d.style.opacity = 1 - p; uiEl.style.opacity = 1 - p;
      if (!gl) fb.style.opacity = 1 - p; });
  } else {
    await tween(TM.expand, p => {
      U.scale = Math.pow(X.maxScale, p * p * p);              // accelerating push in
      U.glass = 1 - smooth(X.fadeFrom, X.fadeTo, p);           // the word dissolves as it passes the camera
      U.fin = U.heroIn = smooth(X.siteFrom, 1.0, p);           // portfolio fades up underneath
      uiEl.style.opacity = 1 - smooth(0, 0.25, p);
    });
  }
  finish();
}

let running = true;
/* ═══ SKIP: straight to the site (still waits briefly for loading so nothing pops in) ═══ */
let skipped = false, finished = false;
async function skipNow() {
  if (skipped || finished) return;
  skipped = true;
  const btn = $('skip'); btn.disabled = true; btn.style.opacity = 0;
  await Promise.race([allLoaded, new Promise(r => setTimeout(r, 1500))]);
  if (finished) return;
  beginHandoff();
  loaderRoot.style.opacity = 0;            // fade the loader away; the white page is already underneath
  setTimeout(finish, 520);
}
$('skip').addEventListener('click', skipNow);
addEventListener('keydown', e => { if (e.key === 'Escape') skipNow(); });

function finish() {
  if (finished) return;
  finished = true;
  if (site) { site.sync(butterflyStates()); site.hold(false); }   // the white page's butterflies fly on from here
  running = false;
  glCanvas.style.transition = bg2d.style.transition = 'none';
  glCanvas.style.opacity = 0; bg2d.style.opacity = 0; fb.style.display = 'none'; uiEl.style.opacity = 0;
  document.body.classList.remove('is-loading');           // unlock scroll only now
  loaderRoot.remove();
  onDone();
}

/* ═══ INPUT ═══ */
addEventListener('pointermove', e => {
  mouse.x = e.clientX; mouse.y = e.clientY; mouse.active = true;
  pointer.x = e.clientX * bgScale; pointer.y = e.clientY * bgScale; pointer.active = true;
}, { passive: true });
document.documentElement.addEventListener('pointerleave',() => { mouse.active = false; pointer.active = false; });
addEventListener('pointerdown', e => {
  if (!running || reduced) return;
  tap(e.clientX * bgScale, e.clientY * bgScale);
});
addEventListener('resize', () => { if (running) resize(); });

/* ═══ LOOP ═══ */
let last = performance.now();
document.addEventListener('visibilitychange', () => { last = performance.now(); });
function frame(now) {
  if (!running) return;
  requestAnimationFrame(frame);
  if (document.hidden) return;
  const dt = Math.min(50, now - last); last = now;
  tickClock(dt);
  if (!reduced) stepScene(dt / 1000);
  renderScene(dt / 1000);
  if (handingOff && site) site.sync(butterflyStates());   // white page mirrors the loader's butterflies exactly
  if (mouse.active) { mouse.lx += (mouse.x / W - mouse.lx) * 0.12; mouse.ly += (mouse.y / H - mouse.ly) * 0.12; }
  U.wobble *= Math.exp(-dt / 1000 * 7);
  updateCounter(dt);
  if (gl) { adapt(dt); renderGL(); }
  else bg2d.getContext('2d').drawImage(bgCanvas, 0, 0);
}

/* ═══ BOOT ═══ */
const glOk = initGL();
if (!glOk) { glCanvas.style.display = 'none'; bg2d.style.display = 'block'; }
resize();
latinReady.then(() => { if (currentDraw) currentDraw(); });
requestAnimationFrame(t => { last = t; frame(t); });
run();
}
