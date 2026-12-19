/* ═════════════════════════════════════════════════════════════
   06 · Achievements: the living cards on an endless 3D ring (motion after pmndrs' "cards with border radius").
     scroll    the section pins; scrolling through it turns the ring (a flywheel: it coasts and settles)
     enter     the ring unfolds from a fan as the section arrives, and folds back as you scroll up
     cursor    the camera leans after it; the card under it lifts, and its glass catches the light
     drag      grab and throw the ring (touch: swipe sideways)
     click     the card comes out to the left, the rest blurs, its story comes in on the right
               (← → or the buttons turn to the next card · Esc, the glass cross or a click outside closes)
   mountCarousel(section)
   ═════════════════════════════════════════════════════════════ */
import * as THREE from 'three';
import '../02-navigation/glass.css';
import './carousel.css';
import { glassPanel } from '../02-navigation/panel.js';
import { liquidGlass } from '../02-navigation/glass.js';
import { dotMatrix } from '../02-navigation/dots.js';
import { sectionHeading, playHeading } from '../02-navigation/heading.js';
import { CARDS, LOGO, makeCard, loadLogos, CW, CH, FONTS } from './cards-art.js';
import { ACH, STORY } from './achievements.js';
import { darkMix } from '../01-background/zones.js';
import { schedule, beat } from '../shared/frame.js';
import { pixelRatio, onQuality } from '../shared/quality.js';
import { steppedKeyframes, EASE } from '../shared/stepped.js';

// the hint's arrow nudging side to side inside its glass pill, stepped (shared/stepped.js): moving every frame, it made the
// glass re-filter every frame (on an integrated GPU that alone was more than half of the section's GPU time)
steppedKeyframes('ac-nudge', 2.4, [[0, -2], [.5, 2, EASE.easeInOut], [1, -2, EASE.easeInOut]], v => `translate:${v}px 0`);

const TAU = Math.PI * 2;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const lerp = (a, b, k) => a + (b - a) * k;
const io = x => x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
const damp = (a, b, l, dt) => a + (b - a) * (1 - Math.exp(-l * dt));
const wrap = a => a - TAU * Math.round(a / TAU);   // → (−π, π]

/* ring */
const N = 16, R = 2.1, W = .66, H = W * CH / CW, RING_ART = .66;   // 16 slots: each of the 8 cards twice · ring art at under half size (cards are ~250px tall on screen)
const TAN = Math.tan(7.5 * Math.PI / 180);                         // half of the 15° field of view
const smooth01 = x => { x = clamp(x); return x * x * (3 - 2 * x); };
/* the entrance: SEQ screen heights of the pin (plus the arrival) play it before the ring starts turning.
   a / b: where the zoom-in ends and the chain's fold begins (share of the entrance); zoom: a close-up card's share of
   the screen's height; dip: how far the camera pulls back between two cards */
const SEQ = 1.8, EN = { a: .2, b: .72, zoom: .62, dip: .28 };

const VERT = `
  uniform float uBend, uR; varying vec2 vUv; varying float vDepth;
  void main() {
    vUv = uv; vec3 p = position; float th = p.x / uR;
    p = mix(p, vec3(uR * sin(th), p.y, uR * cos(th) - uR), uBend);   // bent to the ring
    vec4 mv = modelViewMatrix * vec4(p, 1.); vDepth = -mv.z;
    gl_Position = projectionMatrix * mv;
  }`;
const FRAG = `
  uniform sampler2D map; uniform vec3 uCol, uFog, uGold; uniform float uAspect, uSheen, uHolo, uNear, uFar, uGlow, uBmp;
  varying vec2 vUv; varying float vDepth;
  float sdRR(vec2 p, vec2 b, float r) { vec2 q = abs(p) - b + r; return length(max(q, 0.)) + min(max(q.x, q.y), 0.) - r; }
  void main() {
    vec2 p = (vUv - .5) * vec2(1., uAspect);
    float d = sdRR(p, vec2(.5, .5 * uAspect), .066), a = 1. - smoothstep(-.003, .003, d);
    if (a < .01) discard;
    vec3 col;
    if (gl_FrontFacing) {
      vec4 tx = texture2D(map, uBmp > .5 ? vec2(vUv.x, 1. - vUv.y) : vUv);   // uBmp: an ImageBitmap from the worker, upright and premultiplied
      if (uBmp > .5 && tx.a > 0.) tx.rgb /= tx.a;
      col = tx.rgb; a *= tx.a;
      // a holographic band sliding across as the card turns
      float f = vUv.x * .8 + vUv.y * .45 + uSheen, band = exp(-pow((fract(f) - .5) * 6., 2.));
      vec3 irid = .5 + .5 * cos(6.2831 * (f * 1.3 + vec3(0., .33, .67)));
      col += band * uHolo * mix(vec3(1.), irid, .65);
    } else {
      // its back, seen across the ring: the card's colour in fine diagonal lines
      float s = step(.5, fract((vUv.x + vUv.y * uAspect) * 18.));
      col = uCol * (.42 + s * .1) + (1. - smoothstep(0., .012, -d)) * .25;
      // the inner faces of the far cards look at the glowing word: they catch its warm light
      col += uGold * uGlow * .5 * exp(-pow((vUv.y - .6) * 2.2, 2.));
    }
    float fog = smoothstep(uNear, uFar, vDepth);
    col = mix(col, uFog, fog * .5);
    gl_FragColor = vec4(col, a * (1. - fog * .3));
  }`;

/* the centre word is a light. Light shafts are done the screen-space way (volumetric light scattering):
   1 · OCC: a mask where only the word glows and every card is solid black (cards in front of the word block it);
   2 · RAY: that mask smeared outward from the word, decaying, so light leaks through the gaps between cards as shafts
       and each card throws a shadow streak; 3 · ADD: the result added onto the ring canvas as light. */
const RAYS = { samples: 72, reach: .95, decay: .978, exposure: .85, gold: [1, .74, .3] };
const OCC_FRAG = `
  uniform float uAspect; varying vec2 vUv;
  float sdRR(vec2 p, vec2 b, float r) { vec2 q = abs(p) - b + r; return length(max(q, 0.)) + min(max(q.x, q.y), 0.) - r; }
  void main() { vec2 p = (vUv - .5) * vec2(1., uAspect); if (sdRR(p, vec2(.5, .5 * uAspect), .066) > 0.) discard; gl_FragColor = vec4(0., 0., 0., 1.); }`;
const QUAD_VERT = `varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }`;
const RAY_FRAG = `
  uniform sampler2D tOcc; uniform vec2 uLight; varying vec2 vUv;
  void main() {
    vec2 tc = vUv, d = (vUv - uLight) * (${RAYS.reach.toFixed(3)} / ${RAYS.samples}.);
    float il = 1., tot = 0.; vec3 c = vec3(0.);
    for (int i = 0; i < ${RAYS.samples}; i++) { c += texture2D(tOcc, tc).rgb * il; tot += il; il *= ${RAYS.decay.toFixed(3)}; tc -= d; }
    gl_FragColor = vec4(c / tot, 1.);
  }`;
const ADD_FRAG = `
  uniform sampler2D tRay, tOcc; uniform float uK; varying vec2 vUv;
  void main() {
    vec3 o = texture2D(tOcc, vUv).rgb;   // the letters themselves: keep the added light off them, so the word stays gold and readable
    gl_FragColor = vec4(texture2D(tRay, vUv).rgb * uK * (1. - .85 * max(o.r, max(o.g, o.b))), 0.);   // alpha 0: adds light without covering the page
  }`;
const WORD_VERT = `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`;
const WORD_FRAG = `
  uniform sampler2D map; uniform float uT, uOp, uCore; varying vec2 vUv;
  void main() {
    vec4 c = texture2D(map, vUv);
    float s = vUv.x * 1.6 + vUv.y * .6 - mod(uT * .16, 1.) * 3.4 + .7, band = exp(-s * s * 16.);   // a shine sweeping across the gold
    float pulse = .93 + .05 * sin(uT * 1.7) + .02 * sin(uT * 5.3);                                     // and the glow breathing
    c.rgb = c.rgb * pulse + vec3(1., .95, .82) * band * .75 * smoothstep(.55, 1., c.a);
    // uCore (light mask only): just the letters, no halo, so the shafts come off the strokes instead of one big bloom
    float a = c.a * mix(1., smoothstep(.8, 1., c.a), uCore);
    gl_FragColor = vec4(c.rgb, a * uOp);
  }`;

export function mountCarousel(section) {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const phoneQ = matchMedia('(max-width: 767px), (orientation: portrait) and (max-width: 1100px)');
  section.classList.add('ac');
  section.innerHTML = `
    ${sectionHeading(ACH, 'ac-head')}
    <div class="ac-track">
      <div class="ac-pin">
        <div class="ac-panel">
          <div class="ac-stage">
            <canvas class="ac-ring" aria-hidden="true"></canvas>
            <div class="ac-scrim"></div>
            <canvas class="ac-focus" aria-hidden="true"></canvas>
            <article class="ac-desc" aria-live="polite">
              <p class="ac-who"><canvas width="84" height="84"></canvas><span></span></p>
              <h3></h3>
              <p class="ac-sub"></p>
              <div class="ac-chips"></div>
              <p class="ac-story"></p>
              <div class="ac-acts">
                <button type="button" class="ac-btn ac-prev" aria-label="Previous achievement">←</button>
                <button type="button" class="ac-btn ac-next">Next achievement →</button>
              </div>
            </article>
            <button type="button" class="ac-x" aria-label="Close"><svg viewBox="0 0 24 24"><path d="M7 7l10 10M17 7L7 17"/></svg></button>
            <p class="ac-hint"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 12h8M8 12l3-3M8 12l3 3M16 12l-3-3M16 12l-3 3"/></svg><span>${ACH.hint}</span></p>
            <ul class="ac-sr">${CARDS.map((k, i) => `<li><button type="button" data-k="${i}">Open: ${STORY[k.id].title}</button></li>`).join('')}</ul>
          </div>
        </div>
      </div>
    </div>`;
  const $ = s => section.querySelector(s);
  const head = $('.ac-head'), track = $('.ac-track'), stage = $('.ac-stage'), ringCv = $('.ac-ring'), focusCv = $('.ac-focus'),
    scrim = $('.ac-scrim'), desc = $('.ac-desc'), xb = $('.ac-x'), hint = $('.ac-hint');
  glassPanel($('.ac-panel'), { frost: 9 });
  liquidGlass(desc, { bezel: 12, scale: 50 });
  liquidGlass(xb, { bezel: 8, scale: 40, radius: 22 });
  liquidGlass(hint, { bezel: 8, scale: 44 });
  dotMatrix(stage, { cls: 'ac-dots', gap: 24 });   // dots on the glass behind the ring, swelling round the cursor
  playHeading(head, { eyebrow: ACH.eyebrow, from: 0.85, to: 0.35 });

  /* ── the cards' art: a small copy for the ring, a full one for the card you open ── */
  const tex = cv => { const t = new THREE.CanvasTexture(cv); t.anisotropy = 8; t.colorSpace = THREE.NoColorSpace; return t; };
  const ART = CARDS.map((k, i) => makeCard(k, i, CARDS.length, RING_ART)), TEX = ART.map(a => tex(a.canvas));
  const SEEN = ART.map(() => false), WAS = SEEN.slice(), cv3 = new THREE.Vector3();   // which cards are on screen, this frame and last
  const NEXT = ART.map((_, k) => k);   // the clock tick each card's art is next drawn on (staggered)
  // once the fonts and logos are in, a worker draws the ring's art (cards.worker.js) and this thread only uploads it;
  // until then, or where a worker can't (no OffscreenCanvas, fonts that won't load), it's drawn here
  let artW = null;
  const BUSY = ART.map(() => false);
  async function artWorker() {
    const href = document.querySelector('link[href*="fonts.googleapis.com/css2"]')?.href;
    if (!href || typeof OffscreenCanvas === 'undefined') return;
    const logos = Object.fromEntries(await Promise.all(Object.entries(LOGO).map(async ([id, im]) => [id, await createImageBitmap(im)])));
    const w = new Worker(new URL('./cards.worker.js', import.meta.url), { type: 'module' });
    w.onmessage = ({ data }) => {
      if ('ready' in data) { if (data.ready) artW = w; else w.terminate(); return; }
      for (const { k, bmp } of data.out) {
        const T = TEX[k];
        if (T.image instanceof ImageBitmap) T.image.close();
        T.image = bmp; T.needsUpdate = true; BMP[k].value = 1; BUSY[k] = false;
      }
    };
    w.onerror = () => {   // back to drawing here, onto the cards' own canvases
      w.terminate(); artW = null;
      TEX.forEach((T, k) => { if (T.image instanceof ImageBitmap) { T.image.close(); T.image = ART[k].canvas; T.needsUpdate = true; BMP[k].value = 0; } });
    };
    w.postMessage({ init: { href, logos, scale: RING_ART } }, Object.values(logos));
  }
  const BIG = [];
  const big = k => (BIG[k] ||= (a => ({ art: a, tex: tex(a.canvas) }))(makeCard(CARDS[k], k)));

  /* ── three ── */
  const mkR = cv => { const r = new THREE.WebGLRenderer({ canvas: cv, antialias: true, alpha: true }); r.setPixelRatio(pixelRatio()); r.outputColorSpace = THREE.LinearSRGBColorSpace;
    r.debug.checkShaderErrors = import.meta.env.DEV; return r; };   // production: no blocking compile-log query on first use
  const ringR = mkR(ringCv), focusR = mkR(focusCv);
  const camera = new THREE.PerspectiveCamera(15, 1, .1, 100);
  const scene = new THREE.Scene(), fscene = new THREE.Scene();
  const tilt = new THREE.Group(); tilt.rotation.z = .1; scene.add(tilt);
  const ring = new THREE.Group(); tilt.add(ring);
  const raw = hex => new THREE.Color().setStyle(hex, THREE.LinearSRGBColorSpace);   // the hex as-is: the shader writes colours straight through
  const geo = new THREE.PlaneGeometry(W, H, 32, 1);
  // the far side of the ring fades into the page: milky by day, night-blue once the page goes dark (zones.js's blend)
  const FOG = new THREE.Vector3(), FOG_L = new THREE.Vector3(.94, .95, .99), FOG_D = new THREE.Vector3(.05, .06, .11);
  const fogNow = () => FOG.lerpVectors(FOG_L, FOG_D, darkMix());
  const GLOW = { value: 0 }, GOLD = { value: new THREE.Vector3(...RAYS.gold) };   // shared by every card: how lit the word is
  const BMP = CARDS.map(() => ({ value: 0 }));   // per card: 1 once its texture is the worker's bitmap
  const mkMat = (k, bmp = BMP[k]) => new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, transparent: true, side: THREE.DoubleSide,
    uniforms: { map: { value: TEX[k] }, uCol: { value: raw(CARDS[k].c) }, uBend: { value: 1 }, uR: { value: R },
      uAspect: { value: H / W }, uSheen: { value: 0 }, uHolo: { value: .16 }, uNear: { value: 9.6 }, uFar: { value: 12.4 }, uFog: { value: FOG },
      uGlow: GLOW, uGold: GOLD, uBmp: bmp } });
  const cards = Array.from({ length: N }, (_, i) => { const m = new THREE.Mesh(geo, mkMat(i % CARDS.length)); m.userData.i = i; ring.add(m); return m; });
  // each card's stand-in for the light mask: the same bent shape (it shares the card's uniforms), solid black
  const MAT = cards.map(m => m.material);
  const OCC = cards.map(m => new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: OCC_FRAG, uniforms: m.material.uniforms, side: THREE.DoubleSide }));
  /* the word in the middle of the ring: the back of the ring passes behind it, the front in front of it.
     It changes each time the ring turns one card, crossfading old → new. It's gold and glowing: the light the rays come from.
     Humane (Rajesh Rajput, freeware incl. commercial; fonts/Humane-Bold.woff), its letters 3× the height the Fraunces ones had */
  const WCV = document.createElement('canvas'); WCV.width = 2048; WCV.height = 768;
  const WORD_CAP = 400, WORD_FONT = '700 100px "Humane"', WORD_SLIDE = 90;   // letter height in canvas px; the crossfade's slide
  const wctx = WCV.getContext('2d'), wtex = new THREE.CanvasTexture(WCV); wtex.colorSpace = THREE.NoColorSpace; wtex.anisotropy = 8;
  const WORD_W = R * 2.63;   // letters on screen twice the height they were (R * 1.5 wide at a 240 / 1400 cap)
  const word = new THREE.Mesh(new THREE.PlaneGeometry(WORD_W, WORD_W * WCV.height / WCV.width),
    new THREE.ShaderMaterial({ vertexShader: WORD_VERT, fragmentShader: WORD_FRAG, transparent: true, depthWrite: false,
      uniforms: { map: { value: wtex }, uT: { value: 0 }, uOp: { value: 0 }, uCore: { value: 0 } } }));
  scene.add(word);
  const W8 = { from: -1, to: 0, k: 1 };
  function drawWord() {
    wctx.clearRect(0, 0, WCV.width, WCV.height);
    wctx.font = WORD_FONT; wctx.textAlign = 'center'; wctx.textBaseline = 'alphabetic';
    const cap = wctx.measureText('H').actualBoundingBoxAscent || 75;   // the font's letter height at 100px
    wctx.font = WORD_FONT.replace('100px', `${Math.round(100 * WORD_CAP / cap)}px`);
    const k = io(W8.k), base = WCV.height / 2 + WORD_CAP / 2, cx = WCV.width / 2;
    const put = (txt, y, a) => {
      if (a <= .001) return;
      const g = wctx.createLinearGradient(0, y - WORD_CAP, 0, y);   // molten gold: pale at the top, deep amber at the foot
      g.addColorStop(0, '#ffeaa0'); g.addColorStop(.45, '#ffc42e'); g.addColorStop(1, '#dc840f');
      wctx.globalAlpha = a; wctx.fillStyle = g;
      wctx.shadowColor = 'rgba(255, 168, 30, .95)'; wctx.shadowBlur = 90; wctx.fillText(txt, cx, y);   // the wide halo
      wctx.shadowColor = 'rgba(255, 216, 110, .9)'; wctx.shadowBlur = 24; wctx.fillText(txt, cx, y);  // the hot rim
      wctx.shadowBlur = 0; wctx.fillText(txt, cx, y);
    };
    if (W8.from >= 0 && k < 1) put(ACH.words[W8.from], base - k * WORD_SLIDE, 1 - k);
    put(ACH.words[W8.to], base + (1 - k) * WORD_SLIDE, k);
    wctx.globalAlpha = 1; wctx.shadowBlur = 0;
    wtex.needsUpdate = true;
  }
  // the light passes (see RAYS): two small targets and a full-screen quad
  const RT_A = new THREE.WebGLRenderTarget(1, 1), RT_B = new THREE.WebGLRenderTarget(1, 1);
  const RAY = new THREE.ShaderMaterial({ vertexShader: QUAD_VERT, fragmentShader: RAY_FRAG, depthTest: false, depthWrite: false,
    uniforms: { tOcc: { value: RT_A.texture }, uLight: { value: new THREE.Vector2(.5, .5) } } });
  const ADD = new THREE.ShaderMaterial({ vertexShader: QUAD_VERT, fragmentShader: ADD_FRAG, depthTest: false, depthWrite: false, transparent: true,
    blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
    blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, uniforms: { tRay: { value: RT_B.texture }, tOcc: { value: RT_A.texture }, uK: { value: 0 } } });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), RAY), quadScene = new THREE.Scene(), quadCam = new THREE.Camera();
  quad.frustumCulled = false; quadScene.add(quad);
  const lp = new THREE.Vector3();
  function rays(k) {
    // 1 · the mask: only the word glows; the cards, black, stand in its way
    cards.forEach((m, i) => { m.material = OCC[i]; }); word.material.uniforms.uCore.value = 1;
    ringR.setRenderTarget(RT_A); ringR.setClearColor(0x000000, 1); ringR.clear(); ringR.render(scene, camera);
    cards.forEach((m, i) => { m.material = MAT[i]; }); word.material.uniforms.uCore.value = 0;
    // 2 · smeared outward from the word
    lp.copy(word.position).project(camera); RAY.uniforms.uLight.value.set((lp.x + 1) / 2, (lp.y + 1) / 2);
    quad.material = RAY; ringR.setRenderTarget(RT_B); ringR.render(quadScene, quadCam);
    // 3 · added onto the ring as light
    quad.material = ADD; ADD.uniforms.uK.value = k * RAYS.exposure;
    ringR.setRenderTarget(null); ringR.setClearColor(0x000000, 0);
    ringR.autoClear = false; ringR.render(quadScene, quadCam); ringR.autoClear = true;
  }
  const fcard = new THREE.Mesh(geo, mkMat(0, { value: 0 })); fscene.add(fcard); fcard.visible = false;
  fcard.material.uniforms.uNear.value = 100; fcard.material.uniforms.uFar.value = 101;

  let SW = 1, SH = 1, dist = 10.2;
  // a new resolution while off screen: applied once it's back (all 3D canvases at once was a hitch)
  let staleQ = false;
  const requality = () => { staleQ = false; ringR.setPixelRatio(pixelRatio()); focusR.setPixelRatio(pixelRatio()); size(); wake(); };
  onQuality(() => { if (visible) requality(); else staleQ = true; });
  function size() {
    const r = stage.getBoundingClientRect(); SW = Math.max(1, r.width); SH = Math.max(1, r.height);
    ringR.setSize(SW, SH, false); focusR.setSize(SW, SH, false);
    RT_A.setSize(Math.ceil(SW / 2), Math.ceil(SH / 2)); RT_B.setSize(Math.ceil(SW / 2), Math.ceil(SH / 2));   // the light is soft: half size is plenty
    camera.aspect = SW / SH;
    // wide screens: the ring fills the panel and its sides just run off; phones: the front of it fills the width
    dist = phoneQ.matches ? Math.max(10.2, 1.05 / (TAN * camera.aspect)) : Math.max(7.2, (R + W / 2) * .86 / (TAN * camera.aspect));
    camera.updateProjectionMatrix();
    cards.forEach(m => { m.material.uniforms.uNear.value = dist - .6; m.material.uniforms.uFar.value = dist + 2.2; });   // the far side of the ring fades
    $('.ac-hint span').textContent = phoneQ.matches ? ACH.hintTouch : ACH.hint;
    wake();
  }

  /* ── state ── */
  let t = 0, enter = reduced ? 1 : 0, rot = 0, vel = 0, drift = 0, dragOff = 0, fling = 0;
  let px = 0, py = 0, cpx = 0, cpy = 0, pointerIn = false, hover = -1, light = null;
  const HV = new Float32Array(N);
  let open = null, focusT = 0, flip = null, opener = null, frame = 0, frontK = -1, focusDrawn = false;
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  const v3 = new THREE.Vector3(), pa = new THREE.Vector3(), pb = new THREE.Vector3(), sa = new THREE.Vector3();
  const qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), qt = new THREE.Quaternion(), eul = new THREE.Euler();

  const angleOf = i => wrap(i / N * TAU + rot);
  // the slot of card k that's nearest the front
  const slotOf = k => [k, k + CARDS.length].sort((a, b) => Math.cos(angleOf(b)) - Math.cos(angleOf(a)))[0];
  function pick(x, y) {
    const r = stage.getBoundingClientRect();
    ndc.set((x - r.left) / r.width * 2 - 1, 1 - (y - r.top) / r.height * 2);
    ray.setFromCamera(ndc, camera);
    for (const h of ray.intersectObjects(cards, false)) {
      if (Math.cos(angleOf(h.object.userData.i)) > .2) return { i: h.object.userData.i, uv: h.uv };   // only cards facing you
    }
    return null;
  }

  /* ── the story panel ── */
  const whoCtx = $('.ac-who canvas').getContext('2d');
  function fill(k) {
    const K = CARDS[k], S = STORY[K.id];
    desc.style.setProperty('--c', K.c);
    $('.ac-who span').textContent = K.logo.text || K.title;
    $('.ac-desc h3').textContent = S.title;
    $('.ac-sub').textContent = S.sub;
    $('.ac-chips').innerHTML = S.chips.map(([a, b]) => `<span><b>${a}</b>${b}</span>`).join('');
    $('.ac-story').textContent = S.story;
    // the organisation's mark in a small white disc
    whoCtx.clearRect(0, 0, 84, 84); whoCtx.fillStyle = '#fff'; whoCtx.beginPath(); whoCtx.arc(42, 42, 42, 0, TAU); whoCtx.fill();
    const img = LOGO[K.id];
    if (img) { const w = img.width || img.naturalWidth, h = img.height || img.naturalHeight, s = Math.min(52 / w, 52 / h); whoCtx.drawImage(img, 42 - w * s / 2, 42 - h * s / 2, w * s, h * s); }
    else { whoCtx.fillStyle = K.c; whoCtx.font = '700 26px "Geist Mono"'; whoCtx.textAlign = 'center'; whoCtx.textBaseline = 'middle'; whoCtx.fillText('</>', 42, 43); }
  }
  function setFocusCard(k) { const B = big(k), u = fcard.material.uniforms; u.map.value = B.tex; u.uCol.value.copy(raw(CARDS[k].c)); }

  function openCard(slot) {
    const k = slot % CARDS.length;
    open = { slot, k }; flip = null;
    fill(k); setFocusCard(k);
    section.classList.add('is-open');
    opener = document.activeElement !== document.body ? document.activeElement : null;
    setTimeout(() => xb.focus({ preventScroll: true }), 60);
    wake();
  }
  function close() {
    if (!open) return;
    section.classList.remove('is-open');
    open.closing = true;
    if (opener && opener.isConnected && section.contains(opener)) opener.focus({ preventScroll: true });
    else if (desc.contains(document.activeElement) || document.activeElement === xb) document.activeElement.blur();   // never leave focus on a hidden button
    opener = null; wake();
  }
  function turn(dir) {
    if (!open || open.closing || flip) return;
    flip = { s: 0, dir, to: (open.k + dir + CARDS.length) % CARDS.length, swapped: false };
    wake();
  }

  /* ── input ── */
  let drag = null;
  const inUI = e => e.target.closest('.ac-desc, .ac-x, .ac-sr');
  stage.addEventListener('pointerdown', e => {
    if (inUI(e) || e.button > 0) return;
    drag = { id: e.pointerId, x: e.clientX, lx: e.clientX, lt: performance.now(), moved: 0, v: 0 };
    if (!open) stage.setPointerCapture(e.pointerId);
    fling = 0;
  });
  stage.addEventListener('pointermove', e => {
    const r = stage.getBoundingClientRect();
    px = clamp((e.clientX - r.left) / r.width * 2 - 1, -1, 1); py = clamp(1 - (e.clientY - r.top) / r.height * 2, -1, 1);
    pointerIn = true; wake();
    if (!drag || drag.id !== e.pointerId || open) return;
    const dx = e.clientX - drag.lx, now = performance.now(), d = dx / SW * 2.6;
    dragOff += d; drag.moved += Math.abs(dx);
    drag.v = lerp(drag.v, d / Math.max(.008, (now - drag.lt) / 1000), .5);
    drag.lx = e.clientX; drag.lt = now;
    if (drag.moved > 6) stage.classList.add('is-grabbing');
  });
  const release = e => {
    if (!drag || drag.id !== e.pointerId) return;
    const tap = drag.moved < 6;
    if (!tap && !open && performance.now() - drag.lt < 90) fling = clamp(drag.v, -9, 9);   // let go while moving: it coasts
    drag = null; stage.classList.remove('is-grabbing');
    if (!tap || e.type === 'pointercancel') return;
    if (open) { if (!inUI(e)) close(); return; }
    const p = pick(e.clientX, e.clientY);
    if (p) openCard(p.i);
  };
  stage.addEventListener('pointerup', release);
  stage.addEventListener('pointercancel', release);
  stage.addEventListener('pointerleave', () => { pointerIn = false; hover = -1; light = null; });
  xb.addEventListener('click', close);
  $('.ac-prev').addEventListener('click', () => turn(-1));
  $('.ac-next').addEventListener('click', () => turn(1));
  addEventListener('keydown', e => {
    if (!open || open.closing) return;
    if (e.key === 'Escape') close();
    else if (e.key === 'ArrowRight') turn(1);
    else if (e.key === 'ArrowLeft') turn(-1);
  });
  // keyboard: each card has a (hidden until focused) button; focusing one turns it to the front
  section.querySelectorAll('.ac-sr button').forEach(b => {
    const k = +b.dataset.k;
    b.addEventListener('focus', () => { if (!open) { dragOff += wrap(-(slotOf(k) / N * TAU) - rot); wake(); } });
    b.addEventListener('click', () => openCard(slotOf(k)));
  });

  /* ── the frame ── */
  let raf = 0, last = 0, visible = false, ready = false, drawnAt = -1e9, lastTop = NaN, lcx = 0, lcy = 0, lastE = 0;
  // rects measured in the shared read pass, before any module writes styles this frame
  const job = { read: () => ({ tr: track.getBoundingClientRect(), sr: stage.getBoundingClientRect() }), write: (now, m) => tick(now, m) };
  function wake() { if (!raf && visible && ready) { last = performance.now(); raf = 1; schedule(job); } }
  function tick(now, m) {
    if (!visible) { raf = 0; return; }
    const dt = Math.min(.05, (now - last) / 1000); last = now;
    if (!reduced) t += dt;
    step(dt, m);
    schedule(job);
  }

  function step(dt, m) {
    const phone = phoneQ.matches;
    fogNow();
    // scroll: arriving and the first SEQ of the pin play the entrance (enter 0 → 1); the rest turns the ring half a turn
    const tr = m.tr, seqPx = SEQ * innerHeight;
    const goalE = clamp(1 - tr.top / innerHeight) * EN.a + clamp(-tr.top / seqPx) * (1 - EN.a);
    enter = reduced ? 1 : damp(enter, goalE, 7, dt);
    const sp = clamp((-tr.top - seqPx) / Math.max(1, tr.height - innerHeight - seqPx));
    if (!drag) { dragOff += fling * dt; fling *= Math.exp(-2.4 * dt); }
    if (!reduced && !drag && hover < 0 && !open && enter > .999) drift += dt * .07;
    const prev = rot;
    rot = damp(rot, -sp * Math.PI + dragOff - drift, reduced ? 30 : 3.4, dt);   // the flywheel: it eases after the target
    vel = lerp(vel, (rot - prev) / Math.max(dt, 1e-3), .2);

    // the camera leans after the cursor (and comes back to centre while a card is open)
    const focusK = io(focusT), lean = 1 - focusK;
    cpx = damp(cpx, pointerIn ? px : 0, 3.5, dt); cpy = damp(cpy, pointerIn ? py : 0, 3.5, dt);
    camera.position.set(-cpx * 1.3 * lean, dist * .147 + cpy * .6 * lean, dist); camera.lookAt(0, 0, 0);

    // the entrance, as a camera move (played by the scroll, so it reverses too). The ring is unrolled into a flat chain
    // (each card at its arc length s round the ring), then:
    //   A  the chain's first card zooms up on screen
    //   B  the camera travels the chain left → right, closing in on each card in turn
    //   C  the chain bends round into the ring (a line wrapped onto the cylinder), the camera pulling back
    const E = enter, sOf = i => wrap(angleOf(i)) * R;
    const CHAIN = [8, 9, 10, 11, 12, 13, 14, 15, 0];   // left end → front: cards 1st → 8th, then the first again
    const Zc = EN.zoom * 2 * dist * TAN / H;            // close-up: a card fills EN.zoom of the screen's height
    let Fs, Z, bend, rise = 0, u = 0;
    if (E < EN.a) { const k = io(E / EN.a); Fs = sOf(CHAIN[0]); Z = lerp(Zc * .35, Zc, k); bend = 0; rise = (1 - k) * -.9; }
    else if (E < EN.b) {
      u = (E - EN.a) / (EN.b - EN.a) * (CHAIN.length - 1);
      const n = Math.min(CHAIN.length - 2, Math.floor(u)), fr = io(u - n);
      Fs = lerp(sOf(CHAIN[n]), sOf(CHAIN[n + 1]), fr); Z = Zc * (1 - EN.dip * Math.sin(Math.PI * fr)); bend = 0;
    } else { const k = io((E - EN.b) / (1 - EN.b)); u = CHAIN.length; Fs = sOf(CHAIN.at(-1)) * (1 - k); Z = lerp(Zc, 1, k); bend = k; }
    const f = smooth01((E - .9) / .1);   // the word and the hint wait for the ring
    let best = -2, front = 0;
    cards.forEach((m, i) => {
      const a = angleOf(i), h = HV[i], r = R + h * .16, uu = m.material.uniforms, s = sOf(i);
      // the chain is revealed card by card as the camera reaches it; the rest of the ring joins as it folds
      const c = (s - sOf(CHAIN[0])) / (TAU * R / N);
      const show = Math.max(clamp(u - c + 1.3), clamp((E - EN.b) / .12));
      // the line wrapped onto a cylinder of radius r / bend: straight at 0, the ring at 1
      const rho = r / Math.max(bend, 1e-3), th = s / rho;
      const x = rho * Math.sin(th), z = r - rho * (1 - Math.cos(th));
      m.position.set((x - Fs) * Z, (h * .03 + rise) * Z, (z - R) * Z + R);
      m.rotation.set(0, th, 0);
      m.scale.setScalar((1 + h * .14) * Z * (.4 + .6 * io(show)));
      uu.uBend.value = bend;
      if (show <= 0) { m.visible = false; return; }
      uu.uSheen.value = a / TAU * 1.4 + t * .04;
      uu.uHolo.value = .14 + h * .24 + Math.min(.3, Math.abs(vel) * .07);
      m.visible = !(open && i === open.slot && focusT > .001);
      if (Math.cos(a) > best) { best = Math.cos(a); front = i; }
    });
    // the centre word: one step per card turned; faces the camera, rises with the ring
    const wi = ((Math.floor(-rot / (TAU / CARDS.length)) % ACH.words.length) + ACH.words.length) % ACH.words.length;
    if (wi !== W8.to) { W8.from = W8.to; W8.to = wi; W8.k = reduced ? 1 : 0; }
    if (W8.k < 1) { W8.k = Math.min(1, W8.k + dt / .45); drawWord(); }
    word.position.set(0, H * .42, 0);   // up among the back cards: its top clears the front row, its foot shines through the gaps
    word.quaternion.copy(camera.quaternion);
    const lit = f * (1 - focusK);
    word.scale.setScalar(.62 + .38 * f); word.material.uniforms.uOp.value = lit; word.material.uniforms.uT.value = t;
    GLOW.value = lit;
    scene.updateMatrixWorld();
    // hover
    if (pointerIn && !open && !(drag && drag.moved > 6) && enter > .98) {
      const r = m.sr, p = pick(r.left + (px + 1) / 2 * r.width, r.top + (1 - py) / 2 * r.height);
      hover = p ? p.i : -1; light = p ? { x: p.uv.x, y: 1 - p.uv.y } : null;
    } else if (!pointerIn || open) { hover = -1; light = null; }
    let hvMove = 0;   // how far the hover lift moved this frame (a card held under a still cursor is drawn with the rest)
    for (let i = 0; i < N; i++) { const h = damp(HV[i], i === hover ? 1 : 0, 9, dt); hvMove = Math.max(hvMove, Math.abs(h - HV[i])); HV[i] = h; }
    stage.classList.toggle('is-over', hover >= 0);
    const fk = front % CARDS.length;
    if (fk !== frontK) { frontK = fk; stage.style.setProperty('--glow', CARDS[fk].c); }

    // the art lives at 30 fps, on a 60 Hz clock: each card every second tick, half of them on each (a 120 Hz screen doesn't
    // draw it twice as often); while a card is open, the blurred ring barely needs it: every 16th tick.
    // Only cards on screen: on a phone the ring is wider than the stage and one or two of the eight show; a card is
    // drawn afresh the frame it comes into view
    frame++;
    const slot = Math.floor(t * 60), every = open && focusT > .98 ? 16 : 2;
    const hk = hover >= 0 ? hover % CARDS.length : -1, sr = m.sr;
    const x0 = Math.max(0, sr.left) - 32, x1 = Math.min(innerWidth, sr.right) + 32, y0 = Math.max(0, sr.top) - 32, y1 = Math.min(innerHeight, sr.bottom) + 32;   // 32: the open card's blur
    SEEN.fill(false);
    for (const c of cards) {
      if (!c.visible) continue;
      cv3.setFromMatrixPosition(c.matrixWorld);
      const d = cv3.distanceTo(camera.position), rpx = Math.hypot(W, H) / 2 * c.scale.x / (d * TAN) * sr.height / 2;   // the card's bounding circle, in px
      cv3.project(camera);
      const sx = sr.left + (cv3.x + 1) / 2 * sr.width, sy = sr.top + (1 - cv3.y) / 2 * sr.height;
      if (cv3.z > 1 || (sx + rpx > x0 && sx - rpx < x1 && sy + rpx > y0 && sy - rpx < y1)) SEEN[c.userData.i % CARDS.length] = true;   // z > 1: behind the camera, keep it
    }
    // and never more than half the cards on screen in one frame (a slow phone falls behind the rota: the most overdue go first)
    const go = ART.map((_, k) => k).filter(k => frame <= 1 || SEEN[k] && (slot >= NEXT[k] || k === hk || !WAS[k]))
      .sort((a, b) => (b === hk) - (a === hk) || WAS[a] - WAS[b] || NEXT[a] - NEXT[b]);
    if (frame > 1) go.length = Math.min(go.length, Math.max(1, Math.ceil(SEEN.filter(Boolean).length / 2), (hk >= 0) + 1));
    const jobs = [];
    for (const k of go) {
      if (artW && BUSY[k]) continue;   // the worker is still drawing it: due again next frame
      NEXT[k] = Math.max(NEXT[k] + every, slot + 1);   // keeps its place in the rota
      if (artW) { BUSY[k] = true; jobs.push({ k, t: t + k * 1.7, light: k === hk ? light : null }); }
      else { ART[k].draw(t + k * 1.7, k === hk ? light : null); TEX[k].needsUpdate = true; }
    }
    if (jobs.length) artW.postMessage({ jobs });
    for (let k = 0; k < ART.length; k++) WAS[k] = SEEN[k];

    // opening and closing
    const goal = open && !open.closing ? 1 : 0;
    focusT = reduced ? goal : clamp(focusT + (goal ? dt : -dt) / .85, 0, 1);
    if (open && open.closing && focusT === 0) open = null;
    ringCv.style.filter = focusK > .001 ? `blur(${(focusK * 9).toFixed(2)}px) saturate(${(1 - focusK * .3).toFixed(3)})` : 'none';
    scrim.style.opacity = focusK.toFixed(3);
    hint.style.opacity = ((1 - focusK) * f).toFixed(3);
    // left alone (just the slow drift, the word's shine, the art's own 30 fps) the ring is drawn on the page's 30 Hz grid
    // (frame.js), on the same frames as everything else under the panel's glass, which then re-filters 30 times a second
    // instead of every frame. Anything you do (scroll, drag, a fling, the cursor, hover, opening a card), and the entrance
    // still easing after the scroll, draws every frame; an entrance held part-way (the scroll stopped in it) is left alone.
    const live = drag || open || focusT > 0 || flip || Math.abs(enter - lastE) > 1e-4 || Math.abs(vel) > .1 || m.tr.top !== lastTop
      || Math.abs(cpx - lcx) + Math.abs(cpy - lcy) > 1e-4 || hvMove > 1e-4;
    lastTop = m.tr.top; lcx = cpx; lcy = cpy; lastE = enter;
    if (live || beat(last) !== beat(drawnAt)) {
      drawnAt = last;
      ringR.render(scene, camera);
      if (GLOW.value > .01) rays(GLOW.value);
    }

    // the card that comes out: from its slot on the ring to the left (phones: the top), facing you
    if (open && focusT > 0) {
      if (flip) {
        flip.s = Math.min(1, flip.s + dt / .8);
        if (!flip.swapped && io(flip.s) >= .25) {   // edge-on: swap to the next card
          flip.swapped = true; open.k = flip.to; open.slot = slotOf(flip.to); fill(flip.to); setFocusCard(flip.to);
        }
        if (flip.s >= 1) flip = null;
      }
      const src = cards[open.slot]; src.getWorldPosition(pa); src.getWorldQuaternion(qa); src.getWorldScale(sa);
      const FX = phone ? 0 : -.44, FY = phone ? .5 : 0, D = 5.2;
      v3.set(FX, FY, .5).unproject(camera).sub(camera.position).normalize();
      pb.copy(camera.position).addScaledVector(v3, D);
      const sc = (phone ? .38 : .8) * (2 * D * TAN) / H;
      // it tilts toward the cursor, and the cursor is the light on its glass
      v3.copy(pb).project(camera);
      const cxs = (v3.x + 1) / 2, cys = (1 - v3.y) / 2, half = sc * H / (2 * D * TAN) / 2;
      const tx = pointerIn ? clamp(((px + 1) / 2 - cxs) * SW / (half * SH * 1.4), -1, 1) : 0;
      const ty = pointerIn ? clamp(((1 - py) / 2 - cys) / (half * 1.4), -1, 1) : 0;
      const spin = flip ? io(flip.s) * TAU * flip.dir : 0;
      qb.copy(camera.quaternion).multiply(qt.setFromEuler(eul.set(ty * .22, tx * .32 + spin, 0)));
      const k = focusK;
      fcard.position.lerpVectors(pa, pb, k); fcard.position.z += Math.sin(k * Math.PI) * .6;
      fcard.quaternion.slerpQuaternions(qa, qb, k);
      fcard.scale.setScalar(lerp(sa.x, sc, k));
      const u = fcard.material.uniforms;
      u.uBend.value = lerp(1, .12, k); u.uSheen.value = t * .06 + tx * .5 + ty * .3; u.uHolo.value = .2;
      fcard.visible = true;
      const B = big(open.k);
      B.art.draw(t + open.k * 1.7, pointerIn ? { x: clamp(.5 + tx * .5), y: clamp(.5 + ty * .5) } : null); B.tex.needsUpdate = true;
      focusR.render(fscene, camera); focusDrawn = true;
    } else if (focusDrawn) { fcard.visible = false; focusR.render(fscene, camera); focusDrawn = false; }

    // the story slides in after the card is out, and leaves first
    const dk = io(clamp(focusT * 1.7 - .7));
    desc.style.opacity = dk.toFixed(3);
    desc.style.transform = phone ? `translateY(${((1 - dk) * 110).toFixed(1)}%)` : `translateX(${((1 - dk) * 40).toFixed(1)}px)`;
    desc.style.visibility = dk > .001 ? 'visible' : 'hidden';
    xb.style.opacity = dk.toFixed(3); xb.style.scale = (.8 + dk * .2).toFixed(3);
  }

  new IntersectionObserver(([en]) => { visible = en.isIntersecting; if (visible) { if (staleQ) requality(); wake(); } else raf = 0; }, { rootMargin: '200px 0px' }).observe(section);
  new ResizeObserver(size).observe(stage);
  phoneQ.addEventListener('change', size);
  addEventListener('scroll', wake, { passive: true });
  Promise.all([...FONTS.map(f => document.fonts.load(f)), document.fonts.load('700 100px "Humane"'), loadLogos()]).catch(() => {}).then(() => { ready = true; drawWord(); size(); wake(); artWorker().catch(() => {}); });
  section.navY = () => track.getBoundingClientRect().top + scrollY + SEQ * innerHeight;   // nav lands on the finished ring
  return { open: k => openCard(slotOf(k)), close };
}
