/* ═════════════════════════════════════════════════════════════
   05 · PROJECTS BOOK
   A square board book in plain Three.js, pinned while you read it. Thick rigid boards with rounded
   corners; the scroll opens the cover, then each scroll step turns one whole board on its hinge.
   Open, the two piles sit level, so the spread reads as one big rounded rectangle with no spine.
   Every chapter is a project; turning to it makes the keyboard (04) type that project's stack.
   The bar under the book: the hint, arrows and page dots. The buttons on the pages are real links
   laid over the 3D page. A dot matrix behind the book swells round the cursor.
   mountBook(section, { keyboard })   keyboard = what mountKeyboard returned (optional)
   ═════════════════════════════════════════════════════════════ */
import * as THREE from 'three';
import './book.css';
import { glassPanel } from '../02-navigation/panel.js';
import { liquidGlass } from '../02-navigation/glass.js';
import { createBackground } from '../01-background/butterflies.js';
import { drawLive } from './art.js';
import { openReel } from './reel.js';
import { sectionHeading, playHeading } from '../02-navigation/heading.js';
import { BOOK, CHAPTERS, SPREADS, GITHUB } from './projects.js';
import { buildPages, PAGE } from './pages.js';
import { schedule, beat } from '../shared/frame.js';
import { pixelRatio, onQuality } from '../shared/quality.js';

/* world units: a board is W × H (square), hinged at x = 0; right-hand boards run 0…W, the book faces +z */
const W = 3.2, H = 3.2, RAD = 0.26, T = 0.05, GAP = 0.003;   // size, corner radius, board thickness, gap between boards
const LIFT = 0.3;                                             // how far a board lifts off the pile as it turns
const COVER_EDGE = '#262c66', PAPER_EDGE = '#f1eadb';
export const BOOK_STEP = { desktop: 0.8, phone: 0.7 };        // one scroll step, in screen heights
const TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const smooth = t => (t = clamp(t, 0, 1), t * t * (3 - 2 * t));
const easeOut = t => 1 - Math.pow(1 - clamp(t, 0, 1), 3);
const rgb = hex => { const n = parseInt(hex.slice(1), 16); return new THREE.Vector3((n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255); };

/* ── the page shader: art layers (with parallax) under the content, light from the board's angle,
      a faint fold at the hinge, and the shadow of a board that's turning above it ── */
const VERT = `uniform mat4 uToBook; varying vec2 vUv; varying vec3 vN; varying float vBX;
  void main(){ vUv = uv; vN = normalize(normalMatrix * normal); vec4 w = modelMatrix * vec4(position, 1.0); vBX = (uToBook * w).x;
    gl_Position = projectionMatrix * viewMatrix * w; }`;
const FRAG = `uniform sampler2D tC, tA0, tA1, tA2, tFoil, tL; uniform float uBleed, uArt, uGut, uSelf, uFoil, uGlint, uSide, uTime; uniform vec2 uPar; uniform vec4 uShade;
  uniform vec3 uLive;   // the live layer: x offset, x scale into the spread-wide canvas, mode (0 off, 1 among the art, 2 over the words: the cover)
  varying vec2 vUv; varying vec3 vN; varying float vBX;
  void main(){
    vec2 uv = vUv;
    vec3 col = vec3(1.0);
    if (uArt > 0.5) {   // the art: three layers, each drifting on its own slow loop, plus the cursor's parallax
      float s = 1.0 + 2.0 * uBleed, b = uBleed / s; vec2 au = (uv + uBleed) / s, k = uPar * b;
      vec2 d0 = vec2(sin(uTime * 0.21), cos(uTime * 0.17)) * 0.16 * b;
      vec2 d1 = vec2(sin(uTime * 0.29 + 1.7), cos(uTime * 0.23 + 0.6)) * 0.38 * b;
      vec2 d2 = vec2(sin(uTime * 0.37 + 3.1), cos(uTime * 0.31 + 2.2)) * 0.62 * b;
      col = texture2D(tA0, au - k * 0.3 - d0).rgb;
      vec2 m1 = au - k * 0.65 - d1;
      vec4 a1 = texture2D(tA1, m1); col = mix(col, a1.rgb, a1.a);
      if (uLive.z > 0.5 && uLive.z < 1.5) {   // the moving parts ride with the middle layer, behind the front one
        vec4 l = texture2D(tL, vec2(uLive.x + m1.x * uLive.y, m1.y)); col = mix(col, l.rgb, l.a);
      }
      vec4 a2 = texture2D(tA2, au - k - d2); col = mix(col, a2.rgb, a2.a);
    }
    vec4 c = texture2D(tC, uv); col = mix(col, c.rgb, c.a);
    if (uLive.z > 1.5) { vec4 l = texture2D(tL, uv); col = mix(col, l.rgb, l.a); }
    if (uFoil > 0.5) {   // gold foil: a band of light sweeps over it as the book tilts
      float f = texture2D(tFoil, uv).r, band = pow(max(0.0, 1.0 - abs(uv.x * 0.8 + uv.y * 0.6 - uGlint) * 2.4), 3.0);
      col += f * (0.08 + band * 0.7) * vec3(1.0, 0.86, 0.6);
    }
    float lit = 1.0 + 0.3 * (dot(normalize(vN), normalize(vec3(-0.35, 0.45, 1.0))) - 0.87);
    if (uGut > -0.5) {   // the fold: only a breath of shade where the boards meet
      float g = uGut > 0.5 ? 1.0 - vUv.x : vUv.x;
      lit *= 1.0 - 0.045 * (1.0 - smoothstep(0.0, 0.025, g));
    }
    if (uSelf < 0.5 && uShade.y > 0.0 && uSide * uShade.z > 0.0) {   // the turning board's shadow on the pile beneath
      float d = uShade.z > 0.0 ? smoothstep(uShade.x + 0.5, uShade.x - 0.3, vBX) : smoothstep(uShade.x - 0.5, uShade.x + 0.3, vBX);
      lit *= 1.0 - uShade.y * d;
    }
    gl_FragColor = vec4(col * lit, 1.0);
  }`;
const EDGE_VERT = `varying vec3 vN; void main(){ vN = normalize(normalMatrix * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const EDGE_FRAG = `uniform vec3 uCol; varying vec3 vN;
  void main(){ gl_FragColor = vec4(uCol * (0.72 + 0.28 * max(0.0, dot(normalize(vN), normalize(vec3(-0.3, 0.6, 1.0))))), 1.0); }`;

/* a board's outline: square at the hinge (x = 0), rounded on its outer corners. side −1 = mirrored (x −W…0) */
function boardShape(side) {
  const s = new THREE.Shape(), h = H / 2, r = RAD, X = side * W, cx = side * (W - r);
  if (side > 0) {
    s.moveTo(0, -h); s.lineTo(cx, -h); s.absarc(cx, -h + r, r, -Math.PI / 2, 0, false);
    s.lineTo(X, h - r); s.absarc(cx, h - r, r, 0, Math.PI / 2, false); s.lineTo(0, h);
  } else {
    s.moveTo(0, h); s.lineTo(cx, h); s.absarc(cx, h - r, r, Math.PI / 2, Math.PI, false);
    s.lineTo(X, -h + r); s.absarc(cx, -h + r, r, Math.PI, Math.PI * 1.5, false); s.lineTo(0, -h);
  }
  s.closePath();
  return s;
}
function faceGeo(side) {   // a flat face with uv 0…1 across the board
  const g = new THREE.ShapeGeometry(boardShape(side), 14), p = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) uv.setXY(i, side > 0 ? p.getX(i) / W : (p.getX(i) + W) / W, (p.getY(i) + H / 2) / H);
  return g;
}

export function mountBook(section, { keyboard } = {}) {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const phoneQ = matchMedia('(max-width: 767px), (orientation: portrait) and (max-width: 1100px)');
  const last = SPREADS.length - 1;   // spreads 0…last; boards 0…last, and the last board never turns
  section.classList.add('bk');
  // a dot's name, written round it (shown on hover); short names go round twice
  const ring = (label, i) => {
    const t = label.length < 10 ? `${label} · ${label} · ` : `${label} · `;
    return `<svg class="bk-ring" viewBox="0 0 96 96" aria-hidden="true"><defs><path id="bk-ring-${i}" d="M48 48m-30 0a30 30 0 1 1 60 0a30 30 0 1 1-60 0"/></defs>
      <text><textPath href="#bk-ring-${i}" textLength="184" lengthAdjust="spacing">${t}</textPath></text></svg>`;
  };
  const arrow = d => `<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="${d}" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  section.innerHTML = `
    ${sectionHeading(BOOK, 'bk-head')}
    <div class="bk-track">
      <div class="bk-pin">
        <div class="bk-panel">
          <div class="bk-stage">
            <canvas class="bk-matrix" aria-hidden="true"></canvas>
            <canvas class="bk-canvas" aria-hidden="true"></canvas><div class="bk-links"></div>
            <button type="button" class="bk-side bk-arrow" data-step="-1" aria-label="Previous page">${arrow('M15 5l-7 7 7 7')}</button>
            <button type="button" class="bk-side bk-arrow" data-step="1" aria-label="Next page">${arrow('M9 5l7 7-7 7')}</button>
          </div>
          <div class="bk-nav">
            <p class="bk-hint"><span class="bk-mouse" aria-hidden="true"><i></i></span><span class="bk-hint-t">${BOOK.hints.cover}</span></p>
            <nav class="bk-dots" aria-label="Pages of the projects book">
              ${SPREADS.map((s, i) => `<button type="button" class="bk-dot" style="--c:${s.color}" data-i="${i}" aria-label="${s.label}"><i>${ring(s.label, i)}</i><span>${s.label}</span></button>`).join('')}
            </nav>
          </div>
        </div>
      </div>
    </div>
    <div class="bk-list">
      <h3>Projects</h3>
      ${CHAPTERS.map(c => `<article><h4>${c.name} (${c.date})</h4><p>${c.pitch} ${c.intro}</p><ul>${c.story.map(s => `<li>${s}</li>`).join('')}</ul>
        <p>${c.numbers.map(([n, l]) => `${n} ${l}`).join(' · ')}</p><p>Built with: ${c.stack.join(', ')}.</p><a href="${c.repo || GITHUB}" target="_blank" rel="noopener">${c.name} on GitHub</a></article>`).join('')}
    </div>`;
  const $ = s => section.querySelector(s);
  const head = $('.bk-head'), track = $('.bk-track'), panel = glassPanel($('.bk-panel'), { frost: 9 });
  section.navY = () => track.getBoundingClientRect().top + scrollY;   // nav lands where the book pins: closed, whole, keyboard docked
  const stage = $('.bk-stage'), canvas = $('.bk-canvas'), linkLayer = $('.bk-links'), hintT = $('.bk-hint-t'), nav = $('.bk-nav');
  const dots = [...section.querySelectorAll('.bk-dot')], arrows = [...section.querySelectorAll('.bk-side')];
  nav.classList.add('lg-clear'); liquidGlass(nav, { bezel: 8, scale: 44, matte: 0 });   // fully clear: only the bent rim
  playHeading(head, { eyebrow: BOOK.eyebrow, from: 0.85, to: 0.35 });

  /* ── scroll steps: desktop = one per spread; phones = one per page ── */
  let phone = phoneQ.matches, states = [], stepPx = 1;
  function layout() {
    phone = phoneQ.matches;
    states = [{ spread: 0, side: 0 }];
    for (let s = 1; s <= last; s++) phone ? states.push({ spread: s, side: -1 }, { spread: s, side: 1 }) : states.push({ spread: s, side: 0 });
    stepPx = innerHeight * (phone ? BOOK_STEP.phone : BOOK_STEP.desktop);
    track.style.height = `${Math.round(innerHeight + (states.length - 1 + 0.6) * stepPx)}px`;
  }
  layout();
  const stateAt = (top = track.getBoundingClientRect().top) => clamp(Math.floor(-top / stepPx + 0.6), 0, states.length - 1);
  function goTo(spread) {
    spread = clamp(spread, 0, last);
    const k = Math.max(0, states.findIndex(s => s.spread === spread));
    const top = track.getBoundingClientRect().top + scrollY;
    scrollTo({ top: top + Math.max(0, k - 0.3) * stepPx, behavior: reduced ? 'auto' : 'smooth' });
  }
  dots.forEach(d => d.addEventListener('click', () => goTo(+d.dataset.i)));
  arrows.forEach(a => a.addEventListener('click', () => goTo(shownSpread + +a.dataset.step)));

  /* ── three ── */
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.debug.checkShaderErrors = import.meta.env.DEV;   // production: no blocking compile-log query on a shader's first use
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace;   // the pages are drawn in sRGB already: pass them straight through
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(24, 1, 0.1, 100);
  const book = new THREE.Group(); scene.add(book);
  const shared = { uPar: { value: new THREE.Vector2() }, uShade: { value: new THREE.Vector4() }, uGlint: { value: 0.5 }, uToBook: { value: new THREE.Matrix4() }, uTime: { value: 0 } };
  const NONE = (() => { const t = new THREE.DataTexture(new Uint8Array([0, 0, 0, 0]), 1, 1); t.needsUpdate = true; return t; })();
  const maxAniso = renderer.capabilities.getMaxAnisotropy();
  const textures = [];
  const tex = cv => { const t = new THREE.CanvasTexture(cv); t.anisotropy = maxAniso; textures.push(t); return t; };
  /* the live layer: one spread-wide canvas (with the same bleed as the art) of moving parts, redrawn
     ~30 times a second for the spread that's open only, and shared by its two faces */
  const LP = PAGE.live, LB = Math.round(LP * PAGE.bleed), liveCv = document.createElement('canvas');
  liveCv.width = LP * 2 + LB * 2; liveCv.height = LP + LB * 2;
  const lctx = liveCv.getContext('2d'), liveTex = new THREE.CanvasTexture(liveCv);
  liveTex.generateMipmaps = false; liveTex.minFilter = THREE.LinearFilter;
  const LIVE_OFF = 1 / (2 + 2 * PAGE.bleed), LIVE_SCALE = (1 + 2 * PAGE.bleed) / (2 + 2 * PAGE.bleed);
  const THEMES = Object.fromEntries(CHAPTERS.map(c => [c.id, c.theme]));
  let liveSpread = -1, liveAt = 0, sky = null, skyOn = false;
  function setLive(sp) {   // hand the live layer to the open spread's two faces (the cover takes it over its words)
    liveSpread = sp;
    boards.forEach(B => { B.front.uniforms.uLive.value.z = 0; B.back.uniforms.uLive.value.z = 0; });
    if (reduced) return;
    if (sp === 0) boards[0].front.uniforms.uLive.value.set(0, 1, 2);
    else { boards[sp - 1].back.uniforms.uLive.value.set(0, LIVE_SCALE, 1); boards[sp].front.uniforms.uLive.value.set(LIVE_OFF, LIVE_SCALE, 1); }
  }
  /* This Portfolio's page is the site's own night: the real butterfly background (dark: grid, twinkling
     stars, blue butterflies), running off-screen only while that chapter is open */
  function skyRun(on) {
    if (on === skyOn) return;
    skyOn = on;
    if (on && !sky) sky = createBackground(document.createElement('canvas'), { theme: 'dark', autostart: false, scale: 0.75, size: 0.65, count: 15 });
    if (sky) on ? sky.start() : sky.stop();
  }
  function drawLiveLayer(now) {
    if (beat(now) === beat(liveAt)) return;   // ~30 fps is plenty for these: once a beat of the shared 30 Hz grid
    liveAt = now;
    const id = SPREADS[liveSpread].id, t = now / 1000, LW = liveCv.width, LH = liveCv.height;
    if (liveSpread === 0) { lctx.setTransform(LW / LH, 0, 0, 1, 0, 0); drawLive(id, lctx, LH, LH, t); }   // the square cover, drawn across the whole canvas
    else { lctx.setTransform(1, 0, 0, 1, 0, 0); drawLive(id, lctx, LW, LH, t, THEMES[id] || {}, { sky: sky?.canvas }); }
    lctx.setTransform(1, 0, 0, 1, 0, 0);
    liveTex.needsUpdate = true;
  }
  function pageMat(face, { gut = 0, side = 1 } = {}) {
    const art = face.art, foil = face.foil;
    return new THREE.ShaderMaterial({
      vertexShader: VERT, fragmentShader: FRAG,
      uniforms: {
        tC: { value: tex(face.content) }, tA0: { value: art ? tex(art[0]) : NONE }, tA1: { value: art ? tex(art[1]) : NONE }, tA2: { value: art ? tex(art[2]) : NONE },
        tFoil: { value: foil ? tex(foil) : NONE }, uFoil: { value: foil ? 1 : 0 }, uGlint: shared.uGlint,
        uBleed: { value: PAGE.bleed }, uArt: { value: art ? 1 : 0 }, uGut: { value: gut }, uSelf: { value: 0 }, uSide: { value: side },
        uPar: shared.uPar, uShade: shared.uShade, uToBook: shared.uToBook, uTime: shared.uTime,
        tL: { value: liveTex }, uLive: { value: new THREE.Vector3() },
      },
    });
  }
  const edgeMat = hex => new THREE.ShaderMaterial({ vertexShader: EDGE_VERT, fragmentShader: EDGE_FRAG, uniforms: { uCol: { value: rgb(hex) } } });
  // one set of geometry for every board: its front face, its back face (turned over), and its edge
  const frontGeo = faceGeo(1).translate(0, 0, T + 0.0008);
  const backGeo = faceGeo(-1).rotateY(Math.PI).translate(0, 0, -0.0008);
  const edgeGeo = new THREE.ExtrudeGeometry(boardShape(1), { depth: T, bevelEnabled: false, curveSegments: 14 });

  /* ── the book's shadow on the panel: a soft blurred shape under the bottom board, light from the upper left ── */
  const SH_PAD = 0.22;   // how far the blur spreads past the book, as a fraction of the texture
  const shadow = (() => {
    const cv = document.createElement('canvas'); cv.width = 512; cv.height = 512;
    const c = cv.getContext('2d'), p = 512 * SH_PAD;
    c.filter = 'blur(34px)'; c.fillStyle = '#0e1030';
    for (let n = 0; n < 3; n++) { c.beginPath(); c.roundRect(p, p, 512 - 2 * p, 512 - 2 * p, 30); c.fill(); }   // three times: a denser core
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(cv), transparent: true, opacity: 0.95, depthWrite: false }));
    m.renderOrder = -1; book.add(m);
    return m;
  })();

  /* ── build the boards (after the pages are drawn) ── */
  let boards = [], built = false;
  buildPages().then(P => {
    const edges = { cover: edgeMat(COVER_EDGE), paper: edgeMat(PAPER_EDGE) };
    boards = P.boards.map((bd, i) => {
      const hinge = new THREE.Group(); book.add(hinge);
      const front = pageMat(bd.front, { gut: i === 0 ? -1 : 0, side: 1 }), back = pageMat(bd.back, { gut: i === last ? -1 : 1, side: -1 });
      hinge.add(new THREE.Mesh(edgeGeo, i === 0 || i === last ? edges.cover : edges.paper), new THREE.Mesh(frontGeo, front), new THREE.Mesh(backGeo, back));
      return { hinge, front, back, faces: bd };
    });
    buildLinks();
    built = true;
    // upload the textures a few at a time, so the first page turn doesn't stutter
    let ti = 0; const up = () => { for (let n = 0; n < 4 && ti < textures.length; n++) renderer.initTexture(textures[ti++]); if (ti < textures.length) (window.requestIdleCallback || (f => setTimeout(f, 30)))(up); };
    up();
    renderer.compileAsync(scene, camera).catch(() => {});   // shaders compiled in the background, not on the first frame it's seen
    resize(); wake();
  });

  /* ── links laid over the pages: one element per button / contents entry, shown on the open spread at rest ── */
  const links = [];
  function buildLinks() {
    const add = (face, sideOf) => face.links.forEach(l => {
      const el = document.createElement(l.href ? 'a' : 'button');
      el.className = 'bk-link'; el.setAttribute('aria-label', l.aria); el.tabIndex = -1;
      if (l.href) { el.href = l.href; el.target = '_blank'; el.rel = 'noopener'; }
      else if (l.reel) {   // the showreel: grows out of this button, folds back into it when it ends
        const ch = CHAPTERS.find(c => c.reel === l.reel);
        el.type = 'button'; el.classList.add('bk-reel'); el.setAttribute('aria-haspopup', 'dialog');
        el.addEventListener('click', () => openReel(l.reel, { title: ch?.name || '', from: el, accent: ch?.theme.accent }));
      } else { el.type = 'button'; el.addEventListener('click', () => goTo(l.jump)); }
      linkLayer.appendChild(el);
      links.push({ el, l, sideOf });
    });
    boards.forEach((b, i) => { if (i > 0) add(b.faces.front, { spread: i, side: 1 }); if (i < last) add(b.faces.back, { spread: i + 1, side: -1 }); });
  }
  const lv = new THREE.Vector3();
  function placeLinks(spread, show) {
    const sr = { width: sw, height: sh };   // the stage's size, kept by resize(): no layout read mid-frame
    for (const k of links) {
      const on = show && k.sideOf.spread === spread;
      k.el.classList.toggle('on', on); k.el.tabIndex = on ? 0 : -1;
      if (!on) continue;
      const { x, y, w, h, r } = k.l, side = k.sideOf.side;
      let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
      for (const [cx, cy] of [[x, y], [x + w, y], [x, y + h], [x + w, y + h]]) {
        const u = cx / PAGE.s, v = cy / PAGE.s;
        lv.set(side > 0 ? u * W : (u - 1) * W, H / 2 - v * H, 0.002);
        book.localToWorld(lv).project(camera);
        const px = (lv.x + 1) / 2 * sr.width, py = (1 - lv.y) / 2 * sr.height;
        x0 = Math.min(x0, px); x1 = Math.max(x1, px); y0 = Math.min(y0, py); y1 = Math.max(y1, py);
      }
      Object.assign(k.el.style, { left: `${x0.toFixed(1)}px`, top: `${y0.toFixed(1)}px`, width: `${(x1 - x0).toFixed(1)}px`, height: `${(y1 - y0).toFixed(1)}px`,
        borderRadius: `${((r || 12) * (x1 - x0) / w).toFixed(1)}px` });
    }
  }

  /* ── sizing: on desktop the open spread fills most of the stage, a little left of centre, with the
        keyboard resting by its lower right corner; phones show one page, the keyboard docked below ── */
  let sw = 1, sh = 1;
  function resize() {
    const w = stage.clientWidth, h = stage.clientHeight;
    if (!w || !h) return;
    const wasPhone = phone; layout();
    if (wasPhone !== phone) pos = Math.min(pos, last);
    sw = w; sh = h; staleQ = false;
    renderer.setPixelRatio(pixelRatio()); renderer.setSize(w, h, false);
    camera.aspect = w / h;
    sizeMatrix();
    wake();
  }
  function area() {   // where the book goes in the stage, in px: centre and the space it may fill (desktop: hard left)
    return phone ? { cx: sw * 0.5, cy: sh * 0.36, w: sw * 0.9, h: sh * 0.54 } : { cx: sw * 0.442, cy: sh * 0.45, w: sw * 0.85, h: sh * 0.865 };
  }
  function fitCamera(panX, open) {
    const A = area(), worldW = phone ? W + 0.12 : W * 2 + 0.12, worldH = H + 0.12;
    const ppu = Math.min(A.w / worldW, A.h / worldH), vis = sh / ppu;
    const d = vis / 2 / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    camera.position.set(panX, 0, d); camera.lookAt(panX, 0, 0);
    camera.near = Math.max(0.1, d - 10); camera.far = d + 10;
    camera.setViewOffset(sw, sh, sw / 2 - A.cx, sh / 2 - A.cy, sw, sh);
    camera.updateProjectionMatrix();
    // the bar centres under the book; the side arrows sit on its left and right edges
    const half = ppu * W * (phone ? 0.5 : 0.5 + 0.5 * open);
    stage.style.setProperty('--bk-al', `${(A.cx - half).toFixed(1)}px`); stage.style.setProperty('--bk-ar', `${(A.cx + half).toFixed(1)}px`);
    stage.style.setProperty('--bk-ay', `${A.cy.toFixed(1)}px`);
    nav.style.setProperty('--bk-cx', `${(A.cx / sw * 100).toFixed(2)}%`);
  }

  /* ── where the keyboard goes (in screen px), and how far it's got. "hang" = waiting beside the closed
        book; "dock" = resting by the open book's corner ── */
  let pos = 0, travel = 0;
  function dockState() {
    const pr = panel.getBoundingClientRect(), sr = section.getBoundingClientRect(), tr = track.getBoundingClientRect();
    const headH = tr.top - sr.top;
    travel = clamp((innerHeight * 0.95 - sr.top) / (innerHeight * 0.95 + headH), 0, 1);
    const dock = phone ? { x: pr.left + pr.width * 0.5, y: pr.top + pr.height * 0.875, w: pr.width * 0.7 }
      : { x: pr.left + pr.width * 0.885, y: pr.top + pr.height * 0.75, w: pr.width * 0.27 };
    const hang = phone ? { x: dock.x, y: pr.top + pr.height * 0.84, w: dock.w * 0.94 } : { x: pr.left + pr.width * 0.8, y: pr.top + pr.height * 0.47, w: pr.width * 0.32 };
    return { travel, drop: smooth(clamp(pos, 0, 1)), hang, dock };
  }
  keyboard?.dock(dockState);
  keyboard?.watch(section);

  /* ── the cursor: tilts the book a touch (at rest) and swells the dot matrix ── */
  let mx = 0, my = 0, tiltX = 0, tiltY = 0, px = -1e4, py = -1e4, mouseIn = 0, mouseAmt = 0;
  panel.addEventListener('pointermove', e => {
    if (e.pointerType !== 'mouse') return;
    const r = stage.getBoundingClientRect();
    px = e.clientX - r.left; py = e.clientY - r.top; mx = px / r.width - 0.5; my = py / r.height - 0.5; mouseIn = 1; wake();
  });
  panel.addEventListener('pointerleave', () => { mx = my = 0; mouseIn = 0; wake(); });

  /* ── dot matrix behind the book: faint everywhere, swelling round the cursor (bucketed by size,
        so a frame is a handful of fills) ── */
  const mCv = $('.bk-matrix'), mctx = mCv.getContext('2d'), DOT = { gap: 22, min: 1.1, cursor: 2.2, r: 150 };
  let mW = 0, mH = 0, mDpr = 1, matrixDirty = true;
  const BUCKETS = 8, mPaths = Array.from({ length: BUCKETS }, () => []);
  function sizeMatrix() {
    mDpr = Math.min(devicePixelRatio || 1, 2); mW = stage.clientWidth; mH = stage.clientHeight;
    mCv.width = Math.round(mW * mDpr); mCv.height = Math.round(mH * mDpr); matrixDirty = true;
  }
  function drawMatrix(dt) {
    if (!mW) return false;
    const was = mouseAmt;
    mouseAmt += (mouseIn - mouseAmt) * (reduced ? 1 : Math.min(1, dt * 6));
    const R2 = 2 * DOT.r * DOT.r, g = DOT.gap;
    mPaths.forEach(p => (p.length = 0));
    for (let y = g / 2; y < mH; y += g) for (let x = g / 2; x < mW; x += g) {
      const dx = x - px, dy = y - py, m = mouseAmt * Math.exp(-(dx * dx + dy * dy) / R2);
      mPaths[Math.min(BUCKETS - 1, (m * BUCKETS) | 0)].push(x, y);
    }
    mctx.setTransform(mDpr, 0, 0, mDpr, 0, 0); mctx.clearRect(0, 0, mW, mH);
    // blue across to purple (one gradient over the whole stage), brighter and bigger near the cursor
    const grad = mctx.createLinearGradient(0, 0, mW, mH * 0.6);
    grad.addColorStop(0, '#4d6bff'); grad.addColorStop(0.5, '#6f62ff'); grad.addColorStop(1, '#a35cff');
    mctx.fillStyle = grad;
    mPaths.forEach((p, b) => {
      if (!p.length) return;
      const m = (b + 0.5) / BUCKETS, r = DOT.min + DOT.cursor * (b ? m : 0);
      mctx.globalAlpha = 0.38 + 0.55 * (b ? m : 0); mctx.beginPath();   // always faintly there, brighter by the cursor
      for (let i = 0; i < p.length; i += 2) { mctx.moveTo(p[i] + r, p[i + 1]); mctx.arc(p[i], p[i + 1], r, 0, TAU); }
      mctx.fill();
    });
    mctx.globalAlpha = 1;
    matrixDirty = false;
    return Math.abs(mouseIn - was) > 0.004;
  }

  /* ── loop: renders only while something moves, and only on screen ── */
  let raf = 0, lastT = performance.now(), visible = false, dirty = true, drawnAt = -1e9, arr = -1, pan = 0, shownSpread = -1, pressedSpread = -1, lastPx = 0, lastPy = 0;
  const job = { read: () => track.getBoundingClientRect(), write: (now, tr) => frame(now, tr) };   // shared frame: measure first, then draw
  function wake() { dirty = true; if (visible && !raf) { lastT = performance.now(); raf = 1; schedule(job); } }
  function frame(now, tr) {
    raf = 0;
    if (!visible) return;   // queued before it left the screen
    const dt = Math.min(0.05, (now - lastT) / 1000); lastT = now;
    let moving = false;
    // arrival: the closed book rises and settles as the pin arrives
    const arrT = reduced ? 1 : clamp((innerHeight - tr.top) / innerHeight, 0, 1);
    arr = arr < 0 ? arrT : arr + (arrT - arr) * (1 - Math.exp(-9 * dt));
    if (Math.abs(arrT - arr) > 0.0005) moving = true; else arr = arrT;
    // which spread the scroll asks for; pos (in spreads) runs toward it, turning boards on the way
    const st = states[stateAt(tr.top)] || states[0], target = st.spread;
    const d = target - pos;
    if (reduced) pos = target;
    else if (Math.abs(d) > 0.0005) {
      pos += Math.sign(d) * Math.min(Math.abs(d), Math.max(Math.abs(d) * (1 - Math.exp(-4 * dt)), 0.85 * dt));
      moving = true;
    } else pos = target;
    const wantPan = phone ? (st.side || 0) : 0;
    pan += (wantPan - pan) * (reduced ? 1 : 1 - Math.exp(-6 * dt));
    if (Math.abs(wantPan - pan) > 0.001) moving = true; else pan = wantPan;
    // tilt
    const rest = Math.abs(d) < 0.02 ? 1 : 0;
    const wantX = reduced ? 0 : my * 0.05 * rest, wantY = reduced ? 0 : mx * 0.07 * rest;
    tiltX += (wantX - tiltX) * Math.min(1, dt * 5); tiltY += (wantY - tiltY) * Math.min(1, dt * 5);
    if (Math.abs(wantX - tiltX) + Math.abs(wantY - tiltY) > 0.0004) moving = true;
    shared.uPar.value.set(tiltY * 8, -tiltX * 8);
    if (!reduced) shared.uTime.value = now / 1000;
    // drawn every frame while it really moves (arriving, a page turning, the pan, the tilt) or something asked (wake: a resize,
    // the cursor, a click); otherwise only the art's own drift is left, drawn once a beat of the 30 Hz grid like the rest
    // under the panel's glass, which then re-filters 30 times a second instead of every frame
    const draw = moving || dirty || (!reduced && beat(now) !== beat(drawnAt));

    if (built) {
      const e = easeOut(arr), open = smooth(clamp(pos, 0, 1)), closed = 1 - open;
      // closed, the book lies back a little and turns its page edges toward you; open, it lies flat
      book.position.set(-W / 2 * closed, -(1 - e) * 1.6, 0);
      book.rotation.set(-(1 - e) * 0.35 - 0.2 * closed + tiltX, -(1 - e) * 0.6 - 0.3 * closed + tiltY, (1 - e) * 0.06);
      shared.uGlint.value = 0.35 + (1 - e) * 0.9 + closed * 0.25 + tiltY * 4 - tiltX * 2;
      // the boards: both piles keep their top faces at z = 0, so the open spread is one flat sheet;
      // the board that's turning swings whole on its hinge, lifting off the pile as it goes
      let turning = null;
      boards.forEach((B, i) => {
        const u = clamp(pos - i, 0, 1), t = smooth(u);
        let z;
        if (u <= 0) z = -(i - pos) * (T + GAP) - T;              // still on the right-hand pile
        else if (u >= 1) z = -(pos - 1 - i) * (T + GAP);         // turned: on the left-hand pile
        else { z = (u * (T + GAP) - T) * (1 - t) + (1 - u) * (T + GAP) * t + (reduced ? 0 : LIFT * Math.sin(Math.PI * t)); turning = t; }
        B.hinge.position.z = z; B.hinge.rotation.y = -Math.PI * t;
        B.front.uniforms.uSelf.value = B.back.uniforms.uSelf.value = u > 0 && u < 1 ? 1 : 0;
      });
      if (turning !== null) {
        const th = Math.PI * turning;
        shared.uShade.value.set(W * Math.cos(th), 0.5 * Math.pow(Math.sin(th), 0.7), th < Math.PI / 2 ? 1 : -1, 0);
      } else shared.uShade.value.set(0, 0, 1, 0);
      // the shadow: square under the closed book, the whole spread once open, offset down and right
      const bw = W * (1 + open) / (1 - 2 * SH_PAD), bh = H / (1 - 2 * SH_PAD);
      shadow.scale.set(bw, bh, 1);
      shadow.position.set(W / 2 * closed + 0.3, -0.52, -boards.length * (T + GAP) - 0.35);
      // the live layer follows the open spread
      const ls = Math.round(pos);
      if (ls !== liveSpread) setLive(ls);
      skyRun(visible && !reduced && SPREADS[ls].id === 'portfolio');
      if (!reduced && draw) drawLiveLayer(now);
      fitCamera(pan * W / 2, open);
      book.updateMatrixWorld();
      shared.uToBook.value.copy(book.matrixWorld).invert();
      if (draw) { renderer.render(scene, camera); drawnAt = now; dirty = false; }
      // links: only on the open spread, once it has settled
      const settled = rest && Math.abs(d) < 0.001 && Math.abs(pan - wantPan) < 0.01 && arr > 0.98;
      placeLinks(Math.round(pos), settled && Math.round(pos) > 0);
      if (!reduced) moving = true;   // the art drifts on its own: keep drawing while on screen
    }
    // the dot matrix: redrawn when the cursor moves, enters or leaves
    if (matrixDirty || px !== lastPx || py !== lastPy || Math.abs(mouseIn - mouseAmt) > 0.002) {
      if (drawMatrix(dt)) moving = true;
      lastPx = px; lastPy = py;
    }
    // the spread being shown: dots, arrows, hint, glow, keys
    const sp = Math.round(pos);
    if (sp !== shownSpread) {
      shownSpread = sp;
      dots.forEach((dEl, i) => { dEl.classList.toggle('on', i === sp); dEl.setAttribute('aria-current', i === sp ? 'page' : 'false'); });
      arrows[0].disabled = sp === 0; arrows[1].disabled = sp === last;
      hintT.textContent = sp === 0 ? BOOK.hints.cover : sp === last ? BOOK.hints.end : BOOK.hints.page;
      nav.classList.toggle('bk-closed', sp === 0);   // clear bar: on the light panel while closed, on the book's shadow once open
      panel.style.setProperty('--bk-glow', SPREADS[sp].color);
      stage.dataset.spread = SPREADS[sp].id;
    }
    const pressFor = arr > 0.95 && pos > 0.6 ? sp : 0;   // the keyboard types the open chapter's stack
    if (pressFor !== pressedSpread) { pressedSpread = pressFor; keyboard?.press(SPREADS[pressFor].keys); }
    if (visible && moving && !raf) { raf = 1; schedule(job); }
  }
  new IntersectionObserver(([en]) => { visible = en.isIntersecting; if (visible) { if (staleQ) resize(); wake(); } else { raf = 0; skyRun(false); } }, { threshold: 0 }).observe(section);
  new ResizeObserver(resize).observe(stage);
  let staleQ = false;   // a new resolution while off screen: applied once it's back (all 3D canvases at once was a hitch)
  onQuality(() => { staleQ = !visible; if (visible) resize(); });
  addEventListener('resize', () => { layout(); wake(); });
  addEventListener('scroll', wake, { passive: true });
  resize();
  return { goTo };
}
