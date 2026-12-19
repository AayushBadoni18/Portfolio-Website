/* ═════════════════════════════════════════════════════════════
   Shared butterfly + grid background
   Used behind the whole site (and, later, by the loader).

   Butterfly sampler, flight simulation and pixel/ASCII renderer adapted from
   github.com/Pawan-webdeveloper/Ascii-Animals-extension (MIT © 2026 Pawan-webdeveloper)

   Usage:
     import { createBackground } from './butterflies.js';
     const bg = createBackground(document.querySelector('canvas'), { theme: 'light' });

   Clicks scatter the butterflies only on empty background: anything inside
   a, button, input, textarea, select, label or [data-solid] keeps its click.
   ═════════════════════════════════════════════════════════════ */

import { schedule, beat } from '../shared/frame.js';

export const THEMES = {
  light: {
    base: [255, 255, 255],
    gridLine: 'rgba(22, 30, 60, 0.07)',
    vignette: 0.09,                    // just a hint of darker edges
    glows: [                           // soft drifting hues, barely noticeable
      { x: 0.10, y: 0.16, r: 0.42, c: [176, 200, 255], a: 0.42, dx: 0.04, dy: 0.03, s: 0.05 },   // blue
      { x: 0.90, y: 0.86, r: 0.46, c: [206, 184, 255], a: 0.40, dx: 0.05, dy: 0.04, s: 0.04 },   // violet
      { x: 0.78, y: 0.12, r: 0.30, c: [255, 196, 226], a: 0.30, dx: 0.06, dy: 0.02, s: 0.06 },   // pink
      { x: 0.20, y: 0.82, r: 0.32, c: [186, 226, 255], a: 0.32, dx: 0.05, dy: 0.05, s: 0.035 },  // sky
    ],
    stars: false,
    flowers: {                         // tiny pixel flowers that bloom and fade, in place of stars
      small: 0.0016, large: 0.00035,   // density per grid cell
      life: [5, 10], gap: [0.5, 4],    // seconds visible / seconds before the next one appears
      alpha: 0.82,
      palettes: [
        { petal: [244, 168, 200], inner: [252, 210, 228], center: [250, 196, 84] },   // pink
        { petal: [176, 156, 240], inner: [214, 202, 252], center: [255, 212, 108] },  // lavender
        { petal: [140, 180, 250], inner: [196, 216, 255], center: [255, 224, 136] },  // blue
        { petal: [250, 184, 150], inner: [255, 214, 192], center: [246, 160, 96] },   // peach
      ],
    },
    speck: [196, 216, 255],            // wing-edge sparkle (white would vanish on white)
    trail: [70, 120, 235], trailAlpha: 0.5,
    ripple: [60, 110, 230],
    nearGlow: false,                   // on white, near butterflies are deeper, not brighter
    variants: [
      { wing: [40, 112, 240], inner: [18, 52, 150], edge: [10, 18, 50] },
      { wing: [72, 150, 250], inner: [30, 78, 186], edge: [14, 26, 64] },
      { wing: [96, 84, 230], inner: [44, 34, 150], edge: [16, 12, 52] },     // a violet one
    ],
  },
  dark: {
    base: [13, 16, 22],
    gridLine: 'rgba(5, 6, 9, 0.94)',
    vignette: 0.55,
    glows: [
      { x: 0.12, y: 0.18, r: 0.38, c: [38, 62, 190], a: 0.14, dx: 0.04, dy: 0.03, s: 0.05 },
      { x: 0.90, y: 0.84, r: 0.42, c: [112, 52, 200], a: 0.12, dx: 0.05, dy: 0.04, s: 0.04 },
      { x: 0.70, y: 0.08, r: 0.26, c: [70, 40, 170], a: 0.08, dx: 0.06, dy: 0.02, s: 0.06 },
    ],
    stars: { small: 0.009, large: 0.0012, size: [7, 16], bigSize: [26, 44] },
    flowers: false,
    speck: [240, 244, 255],
    trail: [90, 150, 255], trailAlpha: 0.55,
    ripple: [150, 190, 255],
    nearGlow: true,
    variants: [
      { wing: [50, 135, 255], inner: [24, 64, 170], edge: [12, 22, 56] },
      { wing: [92, 176, 255], inner: [38, 92, 200], edge: [16, 30, 70] },
      { wing: [42, 96, 236], inner: [20, 46, 140], edge: [10, 15, 46] },
    ],
  },
};

export const DEFAULTS = {
  theme: 'light',
  count: 10.5,            // at 1440×900 (75% of the original 14); scales with screen area
  cell: 9,                // grid cell, css px
  scale: 1, mobileScale: 0.75,
  speed: 1, size: 1, depth: 0.8, sway: 0.5,
  reach: 220,             // click scatter radius, css px
  scare: 1,
  near: 1.65, dimFar: 0.3, brightNear: 1.18, sizeJitter: 0.18,   // depth layering
  direction: 35, spread: 0.06,                                   // one shared diagonal heading
  maxDt: 0.05,
  // layer mode (e.g. hero butterflies stacked between the name and the photo):
  layer: false,           // true → transparent canvas: butterflies + trails only, no sky / grid / flowers
  fit: 'viewport',        // 'viewport' (fixed full-screen) or 'element' (size of the canvas element)
  avoid: null,            // () => [{ x, y, rx, ry }] in css px relative to the canvas: areas butterflies keep out of
};

const TAU = Math.PI * 2;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const sq = x => x * x;
const rand = (a = 0, b = 1) => a + Math.random() * (b - a);
const pick = arr => arr[(Math.random() * arr.length) | 0];
const ell = (u, v, cu, cv, ru, rv) => sq((u - cu) / ru) + sq((v - cv) / rv);
const angleDiff = (a, b) => { let d = (a - b) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; };
const mixc = (c1, c2, t) => [lerp(c1[0], c2[0], t), lerp(c1[1], c2[1], t), lerp(c1[2], c2[2], t)];
const pack = (r, g, b) => (255 << 24) | ((b & 255) << 16) | ((g & 255) << 8) | (r & 255);
function hash2(i, j, s) {
  let h = (Math.imul(i, 374761393) + Math.imul(j, 668265263) + Math.imul(s, 1442695041)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16; return (h >>> 0) / 4294967296;
}
function vnoise(x, y, s) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const sx = xf * xf * (3 - 2 * xf), sy = yf * yf * (3 - 2 * yf);
  return lerp(lerp(hash2(xi, yi, s), hash2(xi + 1, yi, s), sx), lerp(hash2(xi, yi + 1, s), hash2(xi + 1, yi + 1, s), sx), sy);
}

const SOLID = 'a, button, input, textarea, select, label, [data-solid]';

// pixel flowers: [dx, dy, part, bloom order]   part 0 = center · 1 = petal · 2 = petal highlight
const parse = (rows, o) => rows.flatMap((row, j) => [...row].map((ch, i) => ch === '.' ? null :
  [i - o, j - o, ch === 'c' ? 0 : ch === 'P' ? 1 : 2, Math.max(Math.abs(i - o), Math.abs(j - o))]).filter(Boolean));
const FLOWER_SMALL = parse(['.P.', 'PcP', '.P.'], 1);
const FLOWER_LARGE = parse(['PP.PP', 'Pp.pP', '..c..', 'Pp.pP', 'PP.PP'], 2);

export function createBackground(canvas, options = {}) {
  const C = { ...DEFAULTS, ...options };
  let T = typeof C.theme === 'string' ? THEMES[C.theme] : C.theme;
  // light ↔ dark blend (setMix): 0 = light, 1 = dark. Only for the built-in themes.
  const TL = THEMES.light, TD = THEMES.dark, mixable = typeof C.theme === 'string';
  let mix = C.theme === 'dark' ? 1 : 0;
  const blendTheme = m => {
    const mc = (a, b) => mixc(a, b, m);
    return {
      base: mc(TL.base, TD.base),
      glows: [...TL.glows.map(g => ({ ...g, a: g.a * (1 - m) })), ...TD.glows.map(g => ({ ...g, a: g.a * m }))].filter(g => g.a > 0.002),
      stars: TD.stars, flowers: TL.flowers,
      speck: mc(TL.speck, TD.speck), trail: mc(TL.trail, TD.trail), trailAlpha: lerp(TL.trailAlpha, TD.trailAlpha, m), ripple: mc(TL.ripple, TD.ripple),
      nearGlow: m > 0.5,
      variants: TL.variants.map((v, i) => { const d = TD.variants[i % TD.variants.length]; return { wing: mc(v.wing, d.wing), inner: mc(v.inner, d.inner), edge: mc(v.edge, d.edge) }; }),
    };
  };
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const isMobile = matchMedia('(pointer: coarse)').matches || innerWidth < 768;
  const bgScale = isMobile ? C.mobileScale : C.scale;
  const LAYER = !!C.layer;
  const ctx = canvas.getContext('2d', { alpha: LAYER });
  const cssW = () => (C.fit === 'element' ? canvas.clientWidth : innerWidth) || innerWidth;
  const cssH = () => (C.fit === 'element' ? canvas.clientHeight : innerHeight) || innerHeight;
  let avoidZones = [];   // in canvas px

  /* ── butterfly shape ── */
  const out = { r: 0, g: 0, b: 0, a: 1, ch: null, shine: 0 };
  const hit = (c, a = 1, shine = 0, k = 1) => { out.r = c[0] * k; out.g = c[1] * k; out.b = c[2] * k; out.a = a; out.ch = null; out.shine = shine; return true; };
  const glyph = (chars, c, a = 1) => { out.r = c[0]; out.g = c[1]; out.b = c[2]; out.a = a; out.ch = chars; out.shine = 0; return true; };
  const A = {
    radius: 10, speed: 5.2, turn: 3.2, phaseRate: 9, bodyR: 0.6,
    trailChars: ".'`·", trailLife: 1.1, trailAt: [-4, 0],
    prep(e) { const c = 0.5 + 0.5 * Math.cos(e.phase); e.f = 0.14 + 0.86 * Math.pow(c, 0.75); },
    wobble(e, t) { return 0.2 * Math.sin(t * 1.3 + e.seed * 5) + 0.08 * Math.sin(t * 2.9 + e.seed); },
    sample(u, v, e) {
      const av = Math.abs(v), P = T.variants[e.vi % T.variants.length];
      if (ell(u, v, 5.0, 0, 1.15, 1.0) < 1) return hit([30, 40, 72]);
      if (av < 0.7 && u > -5.2 && u < 4.4) return hit([38, 50, 88]);
      if (u > 5.8 && u < 9.3) { const cv = 0.45 + (u - 5.8) * 0.5; if (Math.abs(av - cv) < 0.5) return glyph(u > 8.4 ? 'o' : '.', T.nearGlow ? [150, 180, 240] : [40, 60, 120], 0.9); }
      if (av < 0.6) return false;
      const w = (av - 0.6) / e.f;
      const d1 = sq((u - 0.8 - 0.42 * w) / 3.7) + sq((w - 4.4) / 4.7);
      const d2 = sq((u + 3.1 + 0.15 * w) / 3.1) + sq((w - 3.3) / 3.7);
      const d = Math.min(d1, d2);
      if (d >= 1) return false;
      const shade = 0.58 + 0.42 * e.f;
      if (d > 0.7) { if (vnoise(u * 1.1 + 3, w * 1.1, e.seed) > 0.7) return hit(T.speck, 1, 0, shade); return hit(P.edge, 1, 0, shade); }
      const c = w < 1.3 ? P.inner : mixc(P.inner, P.wing, clamp((w - 1.3) / 2.4, 0, 1));
      return hit(c, 1, 0.35, shade);
    },
  };

  /* ── state ── */
  const R = { W: 0, H: 0, cell: 9, cols: 0, rows: 0, lo: document.createElement('canvas'), overlay: document.createElement('canvas'), overlayD: document.createElement('canvas'), font: '', skyAt: -1 };
  R.loCtx = R.lo.getContext('2d');
  let entities = [], seedCounter = 1, simTime = 0, stars = [], ripples = [], flowers = [];
  const pointer = { x: -1e9, y: -1e9, active: false };
  let starSprite = null, flareSprite = null;

  const scaleFor = e => { const far = 1 - C.depth * 0.62; return C.size * lerp(far, C.near, e.z) * e.sz; };
  const bodyR = e => A.radius * scaleFor(e) * R.cell * A.bodyR;
  const dirRad = () => ((C.direction - 90) * Math.PI) / 180;
  const desiredCount = () => C.count <= 0 ? 0 : Math.max(1, Math.round(C.count * clamp((cssW() * cssH()) / (1440 * 900), 0.35, 2.2)));
  const inAvoid = (x, y, pad) => avoidZones.some(z => sq((x - z.x) / (z.rx + pad)) + sq((y - z.y) / (z.ry + pad)) < 1);

  function makeEntity(opts = {}) {
    const e = { x: rand(0, R.W), y: rand(0, R.H), z: Math.pow(Math.random(), 0.85),
      seed: (seedCounter++ * 2654435761) >>> 16, vi: (Math.random() * 3) | 0, phase: rand(0, TAU), rateMul: rand(0.85, 1.15), speedMul: rand(0.75, 1.25),
      baseOff: rand(-1, 1), heading: 0, target: 0, fade: opts.fade ?? 0, leaving: false,
      speedMod: 1, phaseMod: 1, lastTrail: -1, scared: 0, scareX: 0, scareY: 0, sz: 1 + rand(-1, 1) * C.sizeJitter };
    e.heading = e.target = dirRad() + e.baseOff * Math.PI * C.spread * 0.35;
    for (let tries = 0; tries < 30; tries++) {   // spawn where nobody else is (and outside avoid zones)
      if (!entities.some(o => Math.hypot(o.x - e.x, o.y - e.y) < (bodyR(o) + bodyR(e)) * 1.1) && !inAvoid(e.x, e.y, bodyR(e))) break;
      e.x = rand(0, R.W); e.y = rand(0, R.H);
    }
    return e;
  }
  function syncPopulation(initial = false) {
    const live = entities.filter(e => !e.leaving), want = desiredCount();
    for (let i = live.length; i < want; i++) entities.push(makeEntity({ fade: initial ? 1 : 0 }));
    live.slice(want).forEach(e => (e.leaving = true));
  }

  function makeStarSprites() {
    const mk = (s, draw) => { const c = document.createElement('canvas'); c.width = c.height = s; draw(c.getContext('2d'), s); return c; };
    starSprite = mk(64, (g, s) => {
      const r = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
      r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.07, 'rgba(240,244,255,0.95)');
      r.addColorStop(0.22, 'rgba(175,190,255,0.32)'); r.addColorStop(0.5, 'rgba(130,140,255,0.08)'); r.addColorStop(1, 'rgba(120,130,255,0)');
      g.fillStyle = r; g.fillRect(0, 0, s, s);
    });
    flareSprite = mk(128, (g, s) => {
      const line = horiz => { const lg = horiz ? g.createLinearGradient(0, 0, s, 0) : g.createLinearGradient(0, 0, 0, s);
        lg.addColorStop(0, 'rgba(200,210,255,0)'); lg.addColorStop(0.5, 'rgba(235,240,255,0.85)'); lg.addColorStop(1, 'rgba(200,210,255,0)');
        g.fillStyle = lg; horiz ? g.fillRect(0, s / 2 - 0.75, s, 1.5) : g.fillRect(s / 2 - 0.75, 0, 1.5, s); };
      line(true); line(false);
    });
  }

  // grid lines + vignette for one theme, drawn once per resize
  function paintOverlay(o, th) {
    o.width = R.W; o.height = R.H;
    const g = o.getContext('2d'); g.clearRect(0, 0, R.W, R.H); g.fillStyle = th.gridLine;
    for (let i = 0; i <= R.cols; i++) g.fillRect(i * R.cell, 0, 1, R.H);
    for (let j = 0; j <= R.rows; j++) g.fillRect(0, j * R.cell, R.W, 1);
    if (th.vignette) {
      const rg = g.createRadialGradient(R.W / 2, R.H * 0.45, Math.min(R.W, R.H) * 0.2, R.W / 2, R.H * 0.5, Math.hypot(R.W, R.H) * 0.62);
      rg.addColorStop(0, 'rgba(0,0,0,0)'); rg.addColorStop(1, `rgba(0,0,0,${th.vignette})`); g.fillStyle = rg; g.fillRect(0, 0, R.W, R.H);
    }
  }
  function buildOverlay() {
    stars = []; flowers = []; R.skyAt = -1;
    if (LAYER) { R.overlay.width = R.overlay.height = 1; return; }   // layers carry butterflies only
    paintOverlay(R.overlay, mixable ? TL : T);
    if (mixable) paintOverlay(R.overlayD, TD); else R.overlayD.width = R.overlayD.height = 1;
    const starsT = mixable ? TD.stars : T.stars, flowersT = mixable ? TL.flowers : T.flowers;
    stars = [];
    if (starsT) {
      const S = starsT, n = R.cols * R.rows;
      if (!starSprite) makeStarSprites();
      const star = big => ({ x: rand(0, R.W), y: rand(0, R.H), big, b: big ? rand(0.7, 1) : rand(0.35, 0.85), ph: rand(0, TAU),
        sp: big ? rand(0.25, 0.6) : rand(0.35, 1.1), size: (big ? rand(...S.bigSize) : rand(...S.size)) * bgScale });
      for (let k = 0; k < n * S.small; k++) stars.push(star(false));
      for (let k = 0; k < n * S.large; k++) stars.push(star(true));
    }
    flowers = [];
    if (flowersT) {
      const F = flowersT, n = R.cols * R.rows, now = performance.now() / 1000;
      const mk = big => placeFlower({ big }, now - rand(0, F.life[1]));   // start mid-cycle so the screen isn't empty
      for (let k = 0; k < n * F.small; k++) flowers.push(mk(false));
      for (let k = 0; k < n * F.large; k++) flowers.push(mk(true));
    }
    R.skyAt = -1;
  }
  function placeFlower(f, born) {
    const F = mixable ? TL.flowers : T.flowers, m = f.big ? 2 : 1;
    f.i = Math.floor(rand(m, R.cols - m - 1)); f.j = Math.floor(rand(m, R.rows - m - 1));
    f.pal = pick(F.palettes); f.born = born; f.life = rand(...F.life);
    return f;
  }
  function drawFlowers(now) {
    const fw = mixable ? 1 - mix : 1;   // flowers fade out as it goes dark
    if (!flowers.length || fw < 0.02) return;
    const F = mixable ? TL.flowers : T.flowers, buf = R.buf, cols = R.cols;
    for (const f of flowers) {
      let age = now - f.born;
      if (age > f.life) { placeFlower(f, now + rand(...F.gap)); continue; }
      if (age < 0) continue;
      const p = reduced ? 0.5 : age / f.life;
      const open = clamp(p / 0.22), close = clamp((1 - p) / 0.3);   // bloom open → rest → fade away
      const shape = f.big ? FLOWER_LARGE : FLOWER_SMALL, rings = f.big ? 2 : 1;
      for (const [dx, dy, part, ring] of shape) {
        const grow = clamp(open * (rings + 1) - ring);                // center first, then outward
        const a = F.alpha * grow * close * (part === 0 ? 1 : 0.92) * fw;
        if (a <= 0.02) continue;
        const idx = (f.j + dy) * cols + f.i + dx, c = part === 0 ? f.pal.center : part === 1 ? f.pal.petal : f.pal.inner, q = buf[idx];
        buf[idx] = pack(lerp(q & 255, c[0], a) | 0, lerp((q >>> 8) & 255, c[1], a) | 0, lerp((q >>> 16) & 255, c[2], a) | 0);
      }
    }
  }

  function resize() {
    canvas.width = Math.round(cssW() * bgScale); canvas.height = Math.round(cssH() * bgScale); R.textSet = false;
    avoidZones = (C.avoid ? C.avoid() : []).map(z => ({ x: z.x * bgScale, y: z.y * bgScale, rx: z.rx * bgScale, ry: z.ry * bgScale }));
    R.W = canvas.width; R.H = canvas.height;
    R.cell = Math.max(4, Math.round(C.cell * bgScale));
    R.cols = Math.ceil(R.W / R.cell) + 1; R.rows = Math.ceil(R.H / R.cell) + 1;
    R.lo.width = R.cols; R.lo.height = R.rows;
    R.img = R.loCtx.createImageData(R.cols, R.rows); R.buf = new Uint32Array(R.img.data.buffer);
    const n = R.cols * R.rows;
    R.occ = new Int16Array(n); R.tLife = new Float32Array(n); R.tChar = new Uint8Array(n); R.sky = new Uint32Array(n);
    R.font = `600 ${Math.round(R.cell * 1.02)}px "Geist Mono", ui-monospace, monospace`;
    buildOverlay();
    syncPopulation(true);
  }

  function updateSky(t) {
    if (LAYER) { R.sky.fill(0); return; }   // transparent
    const { cols, rows, sky } = R, asp = R.W / R.H, B = T.base;
    const G = T.glows.map(g => ({ x: (g.x + g.dx * Math.sin(t * g.s * TAU + g.r * 9)) * cols, y: (g.y + g.dy * Math.cos(t * g.s * TAU * 0.8 + g.x * 7)) * rows,
      inv: 1 / sq(g.r * rows * Math.max(1, asp * 0.75)), c: g.c, a: g.a }));
    // exp(-(dx²+dy²)k) = exp(-dx²k)·exp(-dy²k): one exp per column and per row instead of one per cell per glow
    // (checked cell for cell against the per-cell exp across sizes, times and blends: same colours)
    for (const g of G) {
      g.ex = new Float64Array(cols); g.ey = new Float64Array(rows);
      for (let i = 0; i < cols; i++) g.ex[i] = Math.exp(-sq(i - g.x) * g.inv);
      for (let j = 0; j < rows; j++) g.ey[j] = g.a * Math.exp(-sq(j - g.y) * g.inv);
    }
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
      let r = B[0], gg = B[1], b = B[2];
      for (const g of G) { const w = g.ey[j] * g.ex[i]; r += (g.c[0] - r) * w; gg += (g.c[1] - gg) * w; b += (g.c[2] - b) * w; }
      sky[j * cols + i] = pack(r | 0, gg | 0, b | 0);
    }
  }

  /* ── interaction ── */
  function tap(x, y) {
    const reach = C.reach * bgScale;
    for (const e of entities) {
      if (e.leaving) continue;
      const dx = e.x - x, dy = e.y - y, d = Math.hypot(dx, dy) || 1, lim = reach + A.radius * scaleFor(e) * R.cell;
      if (d > lim) continue;
      e.scared = Math.max(e.scared, 0.45 + 0.55 * (1 - d / lim)); e.scareX = dx / d; e.scareY = dy / d;
    }
    ripples.push({ x, y, age: 0, dur: 0.75, maxR: Math.max(4, (reach / R.cell) * 0.45) });
    if (ripples.length > 24) ripples.shift();
  }
  const local = ev => {   // client px → this canvas's px (works for fixed and scrolling canvases)
    if (C.fit !== 'element') return [ev.clientX * bgScale, ev.clientY * bgScale];
    const r = canvas.getBoundingClientRect();
    return [(ev.clientX - r.left) * (R.W / (r.width || 1)), (ev.clientY - r.top) * (R.H / (r.height || 1))];
  };
  const onMove = ev => { [pointer.x, pointer.y] = local(ev); pointer.active = true; };
  const onLeave = () => { pointer.active = false; };
  const onDown = ev => {
    if (ev.button !== 0 && ev.pointerType === 'mouse') return;
    if (ev.target instanceof Element && ev.target.closest(SOLID)) return;   // content keeps its click
    const [x, y] = local(ev);
    if (x < -R.W * 0.25 || y < -R.H * 0.25 || x > R.W * 1.25 || y > R.H * 1.25) return;   // click far from this layer
    tap(x, y);
  };
  addEventListener('pointermove', onMove, { passive: true });
  addEventListener('pointerdown', onDown, { passive: true });
  document.addEventListener('pointerleave', onLeave);
  addEventListener('blur', onLeave);

  /* ── simulation ── */
  function step(dt) {
    simTime += dt; const t = simTime, sp = C.speed;
    for (const r of ripples) r.age += dt;
    while (ripples.length && ripples[0].age > ripples[0].dur) ripples.shift();
    for (const e of entities) {
      e.fade = e.leaving ? Math.max(0, e.fade - dt / 0.6) : Math.min(1, e.fade + dt / 0.9);
      if (e.scared > 0) e.scared = Math.max(0, e.scared - dt / 1.4);
      const scare = e.scared * C.scare;
      e.speedMod = 1; e.phaseMod = 1; A.prep(e);
      if (scare > 0) { e.speedMod = Math.max(e.speedMod, 0.9); e.phaseMod *= 1 + scare * 1.6; }
      e.phase += dt * A.phaseRate * e.rateMul * e.phaseMod * (0.55 + 0.45 * sp);
      e.target = dirRad() + e.baseOff * Math.PI * C.spread * 0.35 + A.wobble(e, t) * (0.4 + C.sway * 1.2);
      let dx = Math.cos(e.target), dy = Math.sin(e.target);
      const k = scaleFor(e), reach = A.radius * k * R.cell;
      let boost = 1, turnMul = 1;
      for (const o of entities) {
        if (o === e || o.leaving || Math.abs(o.z - e.z) > 0.35) continue;
        const ox = e.x - o.x, oy = e.y - o.y, d = Math.hypot(ox, oy), lim = (reach + A.radius * scaleFor(o) * R.cell) * 0.75;
        if (d > 0 && d < lim) { const w = (1 - d / lim) * 1.6; dx += (ox / d) * w; dy += (oy / d) * w; }
      }
      if (scare > 0) { dx += e.scareX * 7 * scare; dy += e.scareY * 7 * scare; boost *= 1 + 2.2 * scare; turnMul *= 1 + 4 * scare; }
      if (pointer.active) {   // flutter away from the cursor
        const px = e.x - pointer.x, py = e.y - pointer.y, d = Math.hypot(px, py), lim = reach + 70 * bgScale;
        if (d > 0 && d < lim) { const w = (1 - d / lim) * 2.5; dx += (px / d) * w; dy += (py / d) * w; boost *= 1 + (1 - d / lim) * 0.9; turnMul *= 1.8; }
      }
      for (const z of avoidZones) {   // keep out of avoid zones (e.g. the face): steer away early
        const pad = bodyR(e), nx = (e.x - z.x) / (z.rx + pad), ny = (e.y - z.y) / (z.ry + pad), d = Math.hypot(nx, ny) || 0.01;
        if (d < 1.7) { const w = (1.7 - d) * 6; dx += (nx / d) * w; dy += (ny / d) * w; turnMul *= 2.5; }
      }
      const turn = A.turn * turnMul * dt;
      e.heading += clamp(angleDiff(Math.atan2(dy, dx), e.heading), -turn, turn);
      const v = A.speed * e.speedMul * e.speedMod * sp * (0.55 + 0.45 * e.z) * boost * R.cell * k * 0.6;
      e.x += Math.cos(e.heading) * v * dt; e.y += Math.sin(e.heading) * v * dt;
      const m = reach + 4 * R.cell;
      if (e.x < -m) { e.x = R.W + m; e.y = rand(0, R.H); } else if (e.x > R.W + m) { e.x = -m; e.y = rand(0, R.H); }
      if (e.y < -m) { e.y = R.H + m; e.x = rand(0, R.W); } else if (e.y > R.H + m) { e.y = -m; e.x = rand(0, R.W); }
    }
    for (let i = 0; i < entities.length; i++) for (let j = i + 1; j < entities.length; j++) {   // never overlap
      const a = entities[i], b = entities[j]; if (a.leaving || b.leaving) continue;
      const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 0.01, min = bodyR(a) + bodyR(b);
      if (d >= min) continue;
      const push = (min - d) * 0.5, nx = dx / d, ny = dy / d;
      a.x -= nx * push; a.y -= ny * push; b.x += nx * push; b.y += ny * push;
    }
    for (const e of entities) for (const z of avoidZones) {   // hard limit: never inside an avoid zone
      const pad = bodyR(e), nx = (e.x - z.x) / (z.rx + pad), ny = (e.y - z.y) / (z.ry + pad), d = Math.hypot(nx, ny);
      if (d < 1) { const k = 1 / (d || 0.01); e.x = z.x + nx * k * (z.rx + pad); e.y = z.y + ny * k * (z.ry + pad); }
    }
    entities = entities.filter(e => !(e.leaving && e.fade <= 0));
  }

  /* ── rendering ── */
  const glyphs = [];
  function rasterize(e, order) {
    const buf = R.buf, k = scaleFor(e), cx = e.x / R.cell, cy = e.y / R.cell, rad = A.radius * k;
    const i0 = Math.max(0, Math.floor(cx - rad)), i1 = Math.min(R.cols - 1, Math.ceil(cx + rad));
    const j0 = Math.max(0, Math.floor(cy - rad)), j1 = Math.min(R.rows - 1, Math.ceil(cy + rad));
    if (i0 > i1 || j0 > j1) return;
    const cs = Math.cos(e.heading) / k, sn = Math.sin(e.heading) / k;
    const bright = lerp(C.dimFar, C.brightNear, e.z), tick = (simTime * 5) | 0, cols = R.cols, occ = R.occ;
    for (let j = j0; j <= j1; j++) {
      const dy = j + 0.5 - cy;
      for (let i = i0; i <= i1; i++) {
        const dx = i + 0.5 - cx, u = dx * cs + dy * sn, v = -dx * sn + dy * cs;
        if (!A.sample(u, v, e)) continue;
        const idx = j * cols + i, a = out.a * e.fade;
        if (a <= 0.01) continue;
        if (out.ch) {
          const set = out.ch, ch = set.length > 1 ? set[(hash2(i, j, e.seed + tick) * set.length) | 0] : set;
          glyphs.push(i, j, order, out.r, out.g, out.b, a * (0.45 + 0.55 * Math.min(1, bright)), ch);
          continue;
        }
        const jit = 0.86 + 0.28 * hash2(i, j, e.seed);
        let r = out.r * jit, g = out.g * jit, b = out.b * jit;
        if (out.shine && hash2(i, j, e.seed ^ 77) < out.shine * 0.18) { const s = T.speck; r = lerp(r, s[0], 0.65); g = lerp(g, s[1], 0.65); b = lerp(b, s[2], 0.65); }
        const p = buf[idx], t = a * Math.min(1, bright);   // far butterflies fade into the background
        if (bright > 1 && T.nearGlow) { r *= bright; g *= bright; b *= bright; }
        if (LAYER) {   // transparent layer: "over" compositing with straight alpha
          const pa = (p >>> 24) / 255, oa = t + pa * (1 - t), k = oa ? t / oa : 0;
          buf[idx] = ((clamp(oa * 255, 0, 255) | 0) << 24) | ((clamp(lerp((p >>> 16) & 255, b, k), 0, 255) | 0) << 16)
            | ((clamp(lerp((p >>> 8) & 255, g, k), 0, 255) | 0) << 8) | (clamp(lerp(p & 255, r, k), 0, 255) | 0);
          if (a > 0.5) occ[idx] = order;
          continue;
        }
        buf[idx] = pack(clamp(lerp(p & 255, r, t), 0, 255) | 0, clamp(lerp((p >>> 8) & 255, g, t), 0, 255) | 0, clamp(lerp((p >>> 16) & 255, b, t), 0, 255) | 0);
        if (a > 0.5) occ[idx] = order;
      }
    }
  }
  function emitTrail(e) {
    if (e.fade < 0.5) return;
    const k = scaleFor(e), c = Math.cos(e.heading), s = Math.sin(e.heading), [tu, tv] = A.trailAt;
    const i = Math.floor(e.x / R.cell + (tu * c - tv * s) * k), j = Math.floor(e.y / R.cell + (tu * s + tv * c) * k);
    if (i < 0 || j < 0 || i >= R.cols || j >= R.rows) return;
    const idx = j * R.cols + i;
    if (idx === e.lastTrail) return; e.lastTrail = idx;
    if (Math.random() > 0.75) return;
    R.tLife[idx] = lerp(0.35, 0.9, e.z); R.tChar[idx] = (Math.random() * A.trailChars.length) | 0;
  }

  function render(dt, nowMs) {
    const buf = R.buf, cols = R.cols;
    if (R.skyAt < 0 || nowMs - R.skyAt > 66) { updateSky(nowMs / 1000); R.skyAt = nowMs; }
    buf.set(R.sky); R.occ.fill(-1); glyphs.length = 0;
    drawFlowers(nowMs / 1000);   // under the butterflies
    const sorted = entities.slice().sort((a, b) => a.z - b.z);
    for (let n = 0; n < sorted.length; n++) { rasterize(sorted[n], n); emitTrail(sorted[n]); }
    R.loCtx.putImageData(R.img, 0, 0);
    ctx.imageSmoothingEnabled = false;
    if (LAYER) ctx.clearRect(0, 0, R.W, R.H);
    ctx.drawImage(R.lo, 0, 0, R.cols * R.cell, R.rows * R.cell);
    if (!LAYER) {   // grid + vignette: light, dark, or both cross-faded
      const m = mixable ? mix : 0;
      if (m < 0.999) { ctx.globalAlpha = 1 - m; ctx.drawImage(R.overlay, 0, 0); }
      if (m > 0.001) { ctx.globalAlpha = m; ctx.drawImage(R.overlayD, 0, 0); }
      ctx.globalAlpha = 1;
    }
    // set once per canvas size (resizing resets them): assigning ctx.font re-parses the font string every time, even the
    // same one, and that alone was ~2 ms of every phone frame. Nothing else here changes these three
    if (!R.textSet) { ctx.font = R.font; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; R.textSet = true; }
    const half = R.cell / 2 + 0.5, occ = R.occ;
    const sw = mixable ? mix : 1;   // stars fade in as it goes dark
    if (stars.length && sw > 0.02) {
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      for (const s of stars) {
        const ci = (s.x / R.cell) | 0, cj = (s.y / R.cell) | 0;
        if (occ[cj * cols + ci] >= 0) continue;
        const w = reduced ? 0.6 : 0.5 + 0.5 * Math.sin(nowMs / 1000 * s.sp * TAU + s.ph);
        const tw = w * w * w, a = s.b * (0.08 + 0.92 * tw) * sw;
        if (a < 0.02) continue;
        const z = s.size * (0.75 + 0.45 * tw);
        ctx.globalAlpha = a; ctx.drawImage(starSprite, s.x - z / 2, s.y - z / 2, z, z);
        if (s.big) { const f = z * 1.9; ctx.globalAlpha = a * 0.55; ctx.drawImage(flareSprite, s.x - f / 2, s.y - f / 2, f, f); }
      }
      ctx.restore();
    }
    const tc = A.trailChars, life = R.tLife, decay = dt / A.trailLife, tr = T.trail;
    for (let idx = 0; idx < life.length; idx++) {
      const l = life[idx]; if (l <= 0) continue;
      const nl = l - decay; life[idx] = nl;
      if (nl <= 0.02 || occ[idx] >= 0) continue;
      ctx.fillStyle = `rgba(${tr[0]},${tr[1]},${tr[2]},${(nl * T.trailAlpha).toFixed(3)})`;
      ctx.fillText(tc[R.tChar[idx] % tc.length], (idx % cols) * R.cell + half, ((idx / cols) | 0) * R.cell + half);
    }
    for (let g = 0; g < glyphs.length; g += 8) {
      const i = glyphs[g], j = glyphs[g + 1];
      if (occ[j * cols + i] > glyphs[g + 2]) continue;
      ctx.fillStyle = `rgba(${glyphs[g + 3] | 0},${glyphs[g + 4] | 0},${glyphs[g + 5] | 0},${glyphs[g + 6].toFixed(3)})`;
      ctx.fillText(glyphs[g + 7], i * R.cell + half, j * R.cell + half);
    }
    const rc = T.ripple;
    for (const rp of ripples) {
      const p = clamp(rp.age / rp.dur), radius = 0.6 + rp.maxR * (1 - Math.pow(1 - p, 2.2)), alpha = Math.pow(1 - p, 1.3) * 0.8;
      if (alpha <= 0.02) continue;
      const ci = rp.x / R.cell, cj = rp.y / R.cell, n = Math.max(8, Math.ceil(TAU * radius * 1.15)), seen = new Set();
      ctx.fillStyle = `rgba(${rc[0]},${rc[1]},${rc[2]},${alpha.toFixed(3)})`;
      for (let q = 0; q < n; q++) {
        const a = (q / n) * TAU, i = Math.floor(ci + Math.cos(a) * radius), j = Math.floor(cj + Math.sin(a) * radius), key = i * 65536 + j;
        if (seen.has(key) || i < 0 || j < 0 || i >= cols || j >= R.rows) continue;
        seen.add(key); ctx.fillText('·', i * R.cell + half, j * R.cell + half);
      }
    }
  }

  /* ── handoff: follow butterflies simulated elsewhere (the loader) ── */
  let held = false;   // while held, positions come from sync() and the engine only draws
  function sync(states) {
    const V = T.variants;
    entities.length = states.length;
    states.forEach((s, i) => {
      const e = entities[i] || (entities[i] = makeEntity({ fade: 1 }));
      e.x = s.x; e.y = s.y; e.z = s.z; e.heading = e.target = s.heading; e.phase = s.phase; e.sz = s.sz;
      e.seed = s.seed; e.baseOff = s.baseOff; e.rateMul = s.rateMul; e.speedMul = s.speedMul;
      e.scared = s.scared || 0; e.scareX = s.scareX || 0; e.scareY = s.scareY || 0;
      e.vi = (s.variant ?? i) % V.length; e.fade = 1; e.leaving = false;
    });
  }

  /* ── loop (pauses with the tab) ── */
  let last = 0, running = false, wanted = C.autostart !== false;
  const job = { write: now => { if (running) frame(now); } };   // drawn in the shared frame's write pass
  // drawn 30 times a second (the sky's glows already move at 15): on a 9 px grid a butterfly crosses at most a cell or so
  // in that time, so faster only redraws the same picture, and every redraw also makes each glass panel over it filter it
  // again. While the loader drives it (held), every frame, in step with the loader's own drawing.
  function frame(now) {
    if (!held && beat(now) === beat(last)) { schedule(job); return; }   // once per beat of the shared 30 Hz grid
    const dt = Math.min(C.maxDt, (now - last) / 1000 || 0); last = now;
    if (!reduced && !held) step(dt);
    else if (held) for (const e of entities) A.prep(e);   // wings follow the synced phase
    render(dt, now);
    schedule(job);
  }
  let onScreen = true;
  function start() { wanted = true; if (running || document.hidden || !onScreen) return; running = true; last = performance.now(); schedule(job); }
  function stop() { running = false; }   // a queued frame sees !running and skips
  const onVis = () => (document.hidden ? stop() : wanted && start());
  let io = null, ro = null;
  if (C.fit === 'element') {   // scrolling layers: pause offscreen, follow the element's size
    io = new IntersectionObserver(([en]) => { onScreen = en.isIntersecting; onScreen ? wanted && start() : stop(); });
    io.observe(canvas);
    ro = new ResizeObserver(() => onResize()); ro.observe(canvas);
  }
  document.addEventListener('visibilitychange', onVis);
  let rt = 0;
  const onResize = () => { clearTimeout(rt); rt = setTimeout(resize, 120); };
  addEventListener('resize', onResize);
  const onFonts = () => { R.textSet = false; };   // a font that loads later only shows once ctx.font is set again
  document.fonts?.addEventListener('loadingdone', onFonts);

  resize();
  if (wanted) start();

  return {
    start, tap, sync,
    canvas,
    /** hold(true): stop simulating and draw whatever sync() provides · hold(false): fly on from there */
    hold(on) { held = !!on; },
    /** draw one frame right now (e.g. to grab the canvas as a texture) */
    renderNow() { render(0, performance.now()); },
    stop() { wanted = false; stop(); },
    setTheme(name) { T = typeof name === 'string' ? THEMES[name] : name; if (name === 'dark') mix = 1; else if (name === 'light') mix = 0; buildOverlay(); },
    /** blend light (0) ↔ dark (1): sky, hues, grid, butterflies; flowers fade out and stars fade in */
    setMix(m) {
      if (!mixable) return;
      m = clamp(m); if (Math.abs(m - mix) < 0.001) return;
      mix = m; T = m <= 0.001 ? TL : m >= 0.999 ? TD : blendTheme(m); R.skyAt = -1;
    },
    get mix() { return mix; },
    get config() { return C; },
    destroy() {
      stop();
      removeEventListener('pointermove', onMove); removeEventListener('pointerdown', onDown);
      document.removeEventListener('pointerleave', onLeave); removeEventListener('blur', onLeave);
      document.removeEventListener('visibilitychange', onVis); removeEventListener('resize', onResize); document.fonts?.removeEventListener('loadingdone', onFonts);
      io?.disconnect(); ro?.disconnect();
    },
  };
}
