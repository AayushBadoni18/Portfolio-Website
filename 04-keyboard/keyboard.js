/* ═════════════════════════════════════════════════════════════
   04 · TECH STACK KEYBOARD  (v3: the dark section)
   A 3D keyboard (plain Three.js) whose keycaps are the tools I use. The page goes dark around it
   (data-theme="dark", see 01-background/zones.js).
     · the heading decodes / rises in above a frosted HUD panel
     · the board slides in from the side, every keycap drops onto its switch,
       then a coiled USB-C cable swings in and plugs into the back, and the board lights up
     · hover (or tap) a key: it glows in its category colour and an orange dotted line curls round it
       once and runs over to its name in the readout
     · drag to spin it; it eases back on its own
     · left alone, it types a key now and then by itself
   ═════════════════════════════════════════════════════════════ */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import './keyboard.css';
import { glassPanel } from '../02-navigation/panel.js';
import { sectionHeading, playHeading } from '../02-navigation/heading.js';
import { ROWS, CATEGORIES } from './skills.js';
import { schedule, beat } from '../shared/frame.js';
import { pixelRatio, onQuality } from '../shared/quality.js';

export const KEYBOARD = {
  eyebrow: 'Tech stack // 01',
  title: 'The tools I build with',
  first: 'C++',             // the key the readout starts on
  hint: 'Hover a key · drag to spin', hintTouch: 'Tap a key · drag to spin',
  demoAfter: 5,             // seconds without interaction before it starts typing by itself
  demoEvery: [2.4, 3.8],    // seconds between self-typed keys
  rgbSpeed: 0.08,           // rainbow drift, cycles per second
  /* the dot matrix on the panel: big round the keyboard, shrinking with distance; dots near the cursor swell */
  dots: { gap: 22, min: 0.45, max: 2.3, cursor: 2.6, cursorR: 140 },
};

/* sizes in world units: 1 = one key */
const GAP = 0.045, CAP_H = 0.42, TAPER = 0.07, RADIUS = 0.07, PRESS = 0.14;   // tight gaps between caps
const PLATE_TOP = 0.07, SWITCH_H = 0.24;                 // caps sit on switches, so light shows underneath them
const BOARD_W = 10, BOARD_D = ROWS.length;
const CAP_Y = PLATE_TOP + SWITCH_H + CAP_H / 2;          // resting height of a cap's centre
const OUT_W = BOARD_W + 0.9, OUT_D = BOARD_D + 0.9;      // the tray case
const RIM_H = 0.42, FLOOR_H = 0.5;                       // rim above the floor, floor thickness
const ACR = 0.45, ACR_H = 0.34;                         // acrylic base: how far it sticks out, thickness
const ACR_Y = -FLOOR_H - 0.01 - ACR_H / 2;
/* the clear liquid-glass tray everything sits in */
const TRAY_M = 0.4, TRAY_FLOOR = 0.14, TRAY_RIM = 0.5;   // margin round the acrylic, floor thickness, rim height
const TRAY_W = OUT_W + ACR * 2 + TRAY_M * 2, TRAY_D = OUT_D + ACR * 2 + TRAY_M * 2;
const TRAY_Y = ACR_Y - ACR_H / 2 - 0.01;                 // top of the tray's floor
/* the entrance, played by the scroll (and reversed scrolling back up). Ranges of u, where
   u = 0 when the panel's top is at the bottom of the screen and 1 when it reaches the top */
const SEQ = { slide: [0.02, 0.4], swing: [0.4, 0.68], push: [0.68, 0.78] };
const TAU = Math.PI * 2;
const rand = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const easeOut = t => 1 - Math.pow(1 - clamp(t, 0, 1), 3);
const easeInOut = t => (t = clamp(t, 0, 1), t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const wrapPI = a => ((a + Math.PI) % TAU + TAU) % TAU - Math.PI;

/* the rainbow, same formula in JS and GLSL: hue 0..1 → rgb */
const HUE_GLSL = 'vec3 hue(float h){ return clamp(abs(mod(h*6.0+vec3(0.0,4.0,2.0),6.0)-3.0)-1.0,0.0,1.0); }';
const hueJS = (h, out) => {
  const f = o => clamp(Math.abs((((h * 6 + o) % 6) + 6) % 6 - 3) - 1, 0, 1);
  return out.setRGB(f(0), f(4), f(2), THREE.SRGBColorSpace);
};
const rgbAt = (x, z, t) => x * 0.045 + z * 0.025 - t * KEYBOARD.rgbSpeed;
const SPEED = KEYBOARD.rgbSpeed.toFixed(3);
/* light that adds onto whatever is behind it, without making the transparent canvas opaque */
const addLight = m => Object.assign(m, { transparent: true, depthWrite: false, blending: THREE.CustomBlending,
  blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor });
/* a cap material whose glow comes per instance (attribute iEm), so all caps of one shape and colour are a single draw */
const instEmissive = m => Object.assign(m, { onBeforeCompile: s => {
  s.vertexShader = 'attribute vec3 iEm;\nvarying vec3 vEm;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n\tvEm = iEm;');
  s.fragmentShader = 'varying vec3 vEm;\n' + s.fragmentShader.replace('vec3 totalEmissiveRadiance = emissive;', 'vec3 totalEmissiveRadiance = emissive + vEm;');
} });

/* a keycap: rounded box whose top narrows a little, like a real cap */
const capCache = new Map();
function capGeometry(w) {
  if (capCache.has(w)) return capCache.get(w);
  const g = new RoundedBoxGeometry(w - GAP, CAP_H, 1 - GAP, 3, RADIUS);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i), t = (y + CAP_H / 2) / CAP_H, inset = TAPER * t * t;
    let x = p.getX(i), z = p.getZ(i);
    x -= Math.sign(x) * Math.min(Math.abs(x), inset); z -= Math.sign(z) * Math.min(Math.abs(z), inset);
    p.setXYZ(i, x, y, z);
  }
  capCache.set(w, g);
  return g;
}

/* brand colours on a black cap: too dark → white; mid-dark (Python, Postgres blue) → lifted toward white so they still read */
const onBlack = hex => {
  const n = parseInt(hex, 16), r = n >> 16, g = (n >> 8) & 255, b = n & 255;
  const lum = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
  if (lum < 0.3) return '#f1f3f8';
  if (lum >= 0.55) return `#${hex}`;
  const k = 0.45 * (0.55 - lum) / 0.25, mix = c => Math.round(c + (255 - c) * k);
  return `rgb(${mix(r)},${mix(g)},${mix(b)})`;
};

/* the printing on a keycap, drawn once into a canvas texture */
const LEGEND_PX = 320;   // legend texture pixels per key unit
function capLegend(key, pw, ph) {   // → the legend's RGBA pixels (top row first)
  const W = Math.round(pw * LEGEND_PX), H = Math.round(ph * LEGEND_PX);
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const c = cv.getContext('2d', { willReadFrequently: true });   // read back once: a CPU canvas hands its pixels over without a GPU stall
  const fit = (text, weight, size, maxW, family = '"Inter Tight", system-ui, sans-serif') => {
    let s = size; c.font = `${weight} ${s}px ${family}`;
    while (c.measureText(text).width > maxW && s > 8) { s -= 1; c.font = `${weight} ${s}px ${family}`; }
  };
  const INK = '#eef1f7', SUB = '#9ba3b8';
  c.textAlign = 'center'; c.textBaseline = 'middle';
  if (key.mod) {   // white modifier caps, dark legends
    c.fillStyle = key.accent ? 'rgba(255,255,255,.96)' : '#2a2f3d';
    c.font = `600 ${H * 0.2}px "Inter Tight", system-ui, sans-serif`; c.textAlign = 'left'; c.textBaseline = 'alphabetic';
    c.fillText(key.accent ? `${key.label} ↵` : key.label, H * 0.12, H * 0.86);
  } else {         // black tool caps, full-colour legends
    const cat = CATEGORIES[key.cat];
    c.fillStyle = cat.color; c.beginPath(); c.arc(H * 0.11, H * 0.11, H * 0.045, 0, TAU); c.fill();   // category dot
    const label = key.short || key.name;
    if (key.space) {
      c.fillStyle = INK; fit(key.name, 700, H * 0.2, W * 0.86); c.fillText(key.name, W / 2, H * 0.44);
      c.fillStyle = SUB; fit('1,000+ problems solved', 600, H * 0.14, W * 0.8); c.fillText('1,000+ problems solved', W / 2, H * 0.72);
    } else if (key.icon) {
      const s = H * 0.44 / 24, path = new Path2D(key.icon.path);
      c.save(); c.translate(W / 2 - 12 * s, H * 0.1); c.scale(s, s);
      c.fillStyle = onBlack(key.icon.hex); c.fill(path); c.restore();
      c.fillStyle = INK; fit(label, 650, H * 0.175, W * 0.92); c.fillText(label, W / 2, H * 0.8);
    } else {
      c.fillStyle = cat.color; fit(key.text, 800, H * 0.36, W * 0.8); c.fillText(key.text, W / 2, H * 0.36);
      c.fillStyle = INK; fit(label, 650, H * 0.175, W * 0.92); c.fillText(label, W / 2, H * 0.8);
    }
  }
  return c.getImageData(0, 0, W, H).data;
}

function radialTexture(stops, size = 256) {
  const cv = document.createElement('canvas'); cv.width = cv.height = size;
  const c = cv.getContext('2d'), g = c.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2 - 1);
  stops.forEach(([o, col]) => g.addColorStop(o, col));
  c.fillStyle = g; c.fillRect(0, 0, size, size);
  return new THREE.CanvasTexture(cv);
}

/* rounded rectangle outline, for the tray's rim (as a shape, or as the hole in it) */
function roundRect(p, w, h, r) {
  const x = -w / 2, y = -h / 2;
  p.moveTo(x + r, y); p.lineTo(x + w - r, y); p.quadraticCurveTo(x + w, y, x + w, y + r);
  p.lineTo(x + w, y + h - r); p.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  p.lineTo(x + r, y + h); p.quadraticCurveTo(x, y + h, x, y + h - r);
  p.lineTo(x, y + r); p.quadraticCurveTo(x, y, x + r, y);
  return p;
}

/* a telephone-cord coil wound round a centreline curve */
class Coil extends THREE.Curve {
  constructor(path, { turns, r, from, to, M = 600 }) {
    super();
    Object.assign(this, { path, turns, r, from, to, M });
    this.frames = path.computeFrenetFrames(M, false);
    this.arcLengthDivisions = 4000;
  }
  getPoint(t, out = new THREE.Vector3()) {
    this.path.getPointAt(t, out);
    const env = smooth(this.from, this.from + 0.04, t) * (1 - smooth(this.to - 0.03, this.to, t));
    if (env > 0) {
      const i = Math.round(t * this.M), a = t * this.turns * TAU, rr = this.r * env;
      out.addScaledVector(this.frames.normals[i], Math.cos(a) * rr).addScaledVector(this.frames.binormals[i], Math.sin(a) * rr);
    }
    return out;
  }
}

/* USB-C: port on the back edge of the case, right of centre; the plug goes in along +z */
const PLUG_BODY = 0.8, PLUG_TIP = 0.42, INSERT = 0.34;
const PORT = new THREE.Vector3(2.7, 0.12, -OUT_D / 2);
const PLUG_AT = new THREE.Vector3(PORT.x, PORT.y, PORT.z - (PLUG_BODY + PLUG_TIP - INSERT));   // back of the plug when it's in
/* the cord's centreline, from the back of the plug (relative to PLUG_AT): straight out, a little sag behind the board,
   then a long sweep up and away to the top right. Long enough to leave the frame even when the board is spun. */
const CORD = [[0, 0, 0], [0, 0, -0.6], [0.1, -0.18, -1.35], [0.5, -0.3, -2.2], [1.1, 0.0, -2.9], [1.6, 0.9, -3.3], [2.0, 2.3, -3.45],
  [2.4, 4.1, -3.35], [2.8, 6.4, -3.1], [3.3, 9.3, -2.7], [3.9, 13.0, -2.3]];   // rises to the top edge, left of the RGB switch
const COIL = { r: 0.2, tube: 0.058, pitch: 0.132, from: 0.07, to: 0.995 };   // coil radius, wire radius, spacing between turns

/* a braided sleeve, as a small tiling texture (colour + bump) */
function braidTexture() {
  const S = 64, cv = document.createElement('canvas'); cv.width = cv.height = S;
  const c = cv.getContext('2d');
  c.fillStyle = '#d9dce4'; c.fillRect(0, 0, S, S);
  c.lineWidth = 7; c.lineCap = 'round';
  for (const [dir, col] of [[1, '#f6f7fa'], [-1, '#eceef3']]) {
    c.strokeStyle = col;
    for (let i = -S; i <= S * 2; i += 16) { c.beginPath(); c.moveTo(i, 0); c.lineTo(i + dir * S, S); c.stroke(); }
  }
  c.strokeStyle = 'rgba(120,126,140,.35)'; c.lineWidth = 1;   // fine shadow lines between the strands
  for (let i = -S; i <= S * 2; i += 16) { c.beginPath(); c.moveTo(i + 4, 0); c.lineTo(i + 4 + S, S); c.stroke(); }
  const t = new THREE.CanvasTexture(cv);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
const SWING_FROM = new THREE.Vector3(6.5, 6.5, -2.5);   // where the cable swings in from (offset from plugged-in)

const LEADER_ICON = {
  cat: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3 3 8l9 5 9-5-9-5Z"/><path d="m3 13 9 5 9-5"/></svg>',
  used: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7Z"/></svg>',
};
const nameSize = n => n.length <= 3 ? 'xl' : n.length <= 6 ? 'l' : n.length <= 10 ? 'm' : 's';

export function mountKeyboard(section) {
  const touch = matchMedia('(pointer: coarse)').matches;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const root = document.documentElement;
  const skills = ROWS.flat().filter(k => !k.mod);
  const firstKey = skills.find(k => k.name === KEYBOARD.first) || skills[0];
  section.classList.add('kb');
  section.innerHTML = `
    ${sectionHeading(KEYBOARD, 'kb-head')}
    <div class="kb-panel">
      <div class="kb-hud" aria-hidden="true">
        <i class="c tl"></i><i class="c tr"></i><i class="c bl"></i><i class="c br"></i>
        <span class="tick bottom">${touch ? KEYBOARD.hintTouch : KEYBOARD.hint}</span>
        <span class="plus p1">+</span><span class="plus p2">+</span><span class="plus p3">+</span>
      </div>
      <button class="kb-rgb" type="button" role="switch" aria-checked="true" aria-label="Keyboard RGB lighting">
        <span>RGB</span><span class="kb-rgb-track"><i></i></span>
      </button>
      <div class="kb-stage"><canvas class="kb-dots" aria-hidden="true"></canvas><canvas class="kb-canvas" aria-hidden="true"></canvas></div>
      <div class="kb-readout" aria-live="polite">
        <div class="kb-id">
          <h3 class="kb-name"><span></span></h3>
          <p class="kb-role"></p>
        </div>
        <div class="kb-info">
          <p class="kb-desc"></p>
          <hr class="kb-rule">
          <ul class="kb-meta">
            <li class="kb-meta-cat">${LEADER_ICON.cat}<span></span></li>
            <li class="kb-meta-used">${LEADER_ICON.used}<span></span></li>
          </ul>
        </div>
      </div>
      <canvas class="kb-leader" aria-hidden="true"></canvas>
    </div>
    <ul class="kb-list">${skills.map(k => `<li><b>${k.name}</b> (${CATEGORIES[k.cat].label}, ${k.role}): ${k.desc} Used in: ${k.used}.</li>`).join('')}</ul>`;
  const $ = s => section.querySelector(s);
  const head = $('.kb-head'), panel = glassPanel($('.kb-panel'), { frost: 9 });   // lighter frost than other panels: butterflies show through
  const canvas = $('.kb-canvas'), stage = $('.kb-stage'), readout = $('.kb-readout');
  const rName = $('.kb-name'), rNameText = $('.kb-name span'), rRole = $('.kb-role'), rDesc = $('.kb-desc');
  const rCat = $('.kb-meta-cat span'), rUsed = $('.kb-meta-used span'), rgbBtn = $('.kb-rgb');
  let rgbOn = true;
  rgbBtn.addEventListener('click', () => { rgbOn = !rgbOn; rgbBtn.setAttribute('aria-checked', rgbOn); wake(); });
  const leader = $('.kb-leader');

  /* ── heading, played by the scroll (02-navigation/heading.js) ── */
  playHeading(head, { eyebrow: KEYBOARD.eyebrow, from: 0.8, to: 0.3 });

  /* ── three ── */
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.debug.checkShaderErrors = import.meta.env.DEV;   // production: no blocking compile-log query on a shader's first use
  renderer.setClearColor(0x000000, 0);
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.15;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;   // keys shade each other and the case
  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  // its own task: the room's light map is the heaviest step of the build (renders a cube and blurs it), no need to hold the mount up
  setTimeout(() => { scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture; pmrem.dispose(); wake(); });
  scene.environmentIntensity = 0.32;   // low: soft, matte surfaces rather than mirror-like reflections
  const sun = new THREE.DirectionalLight(0xffffff, 2.1); sun.position.set(-5, 8, 6.5); scene.add(sun);
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.radius = 3;
  sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.02;
  Object.assign(sun.shadow.camera, { left: -9, right: 9, top: 7, bottom: -7, near: 1, far: 30 });
  const rim = new THREE.DirectionalLight(0x9fb4ff, 1.6); rim.position.set(6, 3, -8); scene.add(rim);   // cool rim light, so the black case reads on the dark page
  scene.add(new THREE.HemisphereLight(0xe6ecff, 0x1a1640, 0.55));

  const camera = new THREE.PerspectiveCamera(24, 1, 0.1, 100);
  const camDir = new THREE.Vector3(0, 11, 8.6).normalize();
  const board = new THREE.Group(); scene.add(board);
  const uRGB = { uTime: { value: 0 }, uPower: { value: 0 } };   // shared by everything that glows

  // tray case: a floor, and a raised rim round the keys, in dark anodised aluminium, with a screw in each corner
  const caseMat = new THREE.MeshStandardMaterial({ color: '#1a1b21', roughness: 0.62, metalness: 0.35 });   // bead-blasted, not polished
  const floor = new THREE.Mesh(new RoundedBoxGeometry(OUT_W, FLOOR_H, OUT_D, 4, 0.2), caseMat);
  floor.position.y = -FLOOR_H / 2 - 0.01; floor.receiveShadow = true; board.add(floor);
  const rimShape = roundRect(new THREE.Shape(), OUT_W - 0.08, OUT_D - 0.08, 0.22);
  rimShape.holes.push(roundRect(new THREE.Path(), BOARD_W + 0.16, BOARD_D + 0.16, 0.1));
  const rimGeo = new THREE.ExtrudeGeometry(rimShape, { depth: RIM_H - 0.08, bevelEnabled: true, bevelThickness: 0.04, bevelSize: 0.04, bevelSegments: 3, curveSegments: 10 });
  rimGeo.rotateX(-Math.PI / 2);
  const rimMesh = new THREE.Mesh(rimGeo, caseMat); rimMesh.position.y = 0.03; rimMesh.castShadow = rimMesh.receiveShadow = true; board.add(rimMesh);
  const screwMat = new THREE.MeshStandardMaterial({ color: '#9aa0ad', metalness: 1, roughness: 0.3 });
  const screwGeo = mergeGeometries([new THREE.CylinderGeometry(0.1, 0.1, 0.03, 20), new THREE.BoxGeometry(0.13, 0.034, 0.025).translate(0, 0.002, 0)]);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const s = new THREE.Mesh(screwGeo, screwMat); s.position.set(sx * (OUT_W / 2 - 0.24), RIM_H + 0.02, sz * (OUT_D / 2 - 0.24));
    s.rotation.y = rand(0, Math.PI); board.add(s);
  }
  // plate: the RGB wave that shows between the keys
  const glowMat = new THREE.ShaderMaterial({
    uniforms: uRGB,
    vertexShader: 'varying vec3 vP; void main(){ vec4 w = modelMatrix * vec4(position,1.0); vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `${HUE_GLSL} uniform float uTime, uPower; varying vec3 vP;
      void main(){ vec3 c = hue(vP.x*0.045 + vP.z*0.025 - uTime*${SPEED});
        gl_FragColor = vec4(mix(vec3(0.035,0.038,0.05), c, uPower*0.7), 1.0); }`,
  });
  const plate = new THREE.Mesh(new THREE.BoxGeometry(BOARD_W + 0.16, 0.08, BOARD_D + 0.16), glowMat);
  plate.position.y = PLATE_TOP - 0.04; board.add(plate);
  // USB-C port on the back edge
  const port = new THREE.Mesh(new RoundedBoxGeometry(0.52, 0.22, 0.06, 2, 0.05), new THREE.MeshStandardMaterial({ color: '#07080b', roughness: 0.6 }));
  port.position.copy(PORT); port.position.z -= 0.01; board.add(port);

  // clear acrylic base: glassy body, bright bevelled edges, and the RGB caught inside it
  const acrGeo = new RoundedBoxGeometry(OUT_W + ACR * 2, ACR_H, OUT_D + ACR * 2, 4, 0.14);
  /* glass edges: light gathers where the surface turns away from you (fresnel), so bevels and rims glow.
     rgb = how much the board's rainbow tints it once powered; base/lit = brightness off/on */
  const glassEdges = (rgb, base, lit, power = 3.0) => addLight(new THREE.ShaderMaterial({
    uniforms: uRGB,
    vertexShader: 'varying vec3 vN, vV, vW; void main(){ vec4 w = modelMatrix * vec4(position,1.0); vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal); vV = cameraPosition - w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `${HUE_GLSL} uniform float uTime, uPower; varying vec3 vN, vV, vW;
      void main(){ float f = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), ${power.toFixed(1)});
        vec3 c = mix(vec3(0.78,0.83,1.0), hue(vW.x*0.045 + vW.z*0.025 - uTime*${SPEED}), uPower*${rgb.toFixed(2)});
        gl_FragColor = vec4(c * f * (${base.toFixed(2)} + ${lit.toFixed(2)}*uPower), 0.0); }`,
  }));
  const acrylic = new THREE.Mesh(acrGeo, new THREE.MeshPhysicalMaterial({ color: '#dfe6ff', transparent: true, opacity: 0.18, roughness: 0.12,
    clearcoat: 0.3, clearcoatRoughness: 0.2, ior: 1.5, depthWrite: false }));
  acrylic.position.y = ACR_Y; acrylic.renderOrder = 2; board.add(acrylic);
  const acrEdges = new THREE.Mesh(acrGeo, glassEdges(0.85, 0.25, 0.85));
  acrEdges.position.y = ACR_Y; acrEdges.renderOrder = 3; board.add(acrEdges);

  // the clear liquid-glass tray underneath it all: a thin floor and a soft, rounded raised rim
  const trayMat = new THREE.MeshPhysicalMaterial({ color: '#eef2ff', transparent: true, opacity: 0.1, roughness: 0.08,
    clearcoat: 0.4, clearcoatRoughness: 0.15, ior: 1.45, depthWrite: false, side: THREE.DoubleSide });
  const trayFloorGeo = new RoundedBoxGeometry(TRAY_W, TRAY_FLOOR, TRAY_D, 4, 0.06);
  const trayRimShape = roundRect(new THREE.Shape(), TRAY_W - 0.16, TRAY_D - 0.16, 0.55);
  trayRimShape.holes.push(roundRect(new THREE.Path(), TRAY_W - 0.5, TRAY_D - 0.5, 0.4));
  const trayRimGeo = new THREE.ExtrudeGeometry(trayRimShape, { depth: TRAY_RIM - 0.16, bevelEnabled: true, bevelThickness: 0.08, bevelSize: 0.08, bevelSegments: 5, curveSegments: 14 });
  trayRimGeo.rotateX(-Math.PI / 2);
  const trayEdge = glassEdges(0.45, 0.42, 0.45, 2.2);
  // see-through and two-sided: inside faces first, then outside, each body in turn (floor below, so it's always the farther).
  // That's the order three.js draws one double-sided transparent mesh in, but as two materials it doesn't have to flip the
  // material's side and rebuild its shader setup four times a frame
  const traySide = [THREE.BackSide, THREE.FrontSide].map(side => Object.assign(trayMat.clone(), { side }));
  [[trayFloorGeo, TRAY_Y - TRAY_FLOOR / 2], [trayRimGeo, TRAY_Y + 0.08]].forEach(([geo, y], i) => {
    traySide.forEach((mat, j) => { const body = new THREE.Mesh(geo, mat); body.position.y = y; body.renderOrder = 2 + (i * 2 + j) * .01; board.add(body); });
    const edge = new THREE.Mesh(geo, trayEdge); edge.position.y = y; edge.renderOrder = 3; board.add(edge);
  });
  const acrSize = new THREE.Vector2(OUT_W + ACR * 2, OUT_D + ACR * 2);
  const acrGlow = new THREE.Mesh(new THREE.PlaneGeometry(acrSize.x, acrSize.y), addLight(new THREE.ShaderMaterial({
    uniforms: { ...uRGB, uSize: { value: acrSize } },
    vertexShader: 'varying vec2 vUv; varying vec3 vW; void main(){ vUv = uv; vec4 w = modelMatrix * vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `${HUE_GLSL} uniform float uTime, uPower; uniform vec2 uSize; varying vec2 vUv; varying vec3 vW;
      void main(){ vec2 p = (vUv - 0.5) * uSize; vec2 q = abs(p) - (uSize*0.5 - vec2(0.24));
        float sd = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - 0.1;
        float edge = exp(-abs(sd) * 7.0), inner = smoothstep(0.0, -1.2, sd) * 0.18;
        vec3 c = hue(p.x*0.045 + p.y*0.025 - uTime*${SPEED});
        gl_FragColor = vec4(c * (edge*0.85 + inner) * uPower, 0.0); }`,
  })));
  acrGlow.rotation.x = -Math.PI / 2; acrGlow.position.y = ACR_Y + ACR_H * 0.2; acrGlow.renderOrder = 3; board.add(acrGlow);
  // the RGB halo the board casts onto the glass behind it
  const halo = new THREE.Mesh(new THREE.PlaneGeometry(TRAY_W + 4, TRAY_D + 4), addLight(new THREE.ShaderMaterial({
    uniforms: uRGB,
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: `${HUE_GLSL} uniform float uTime, uPower; varying vec2 vUv;
      void main(){ vec2 p = vUv*2.0-1.0; float d = length(p*vec2(1.0,1.15)); float m = smoothstep(1.0, 0.3, d) * smoothstep(0.1, 0.55, d);
        vec3 c = hue(vUv.x*0.75 + vUv.y*0.2 - uTime*${SPEED});
        gl_FragColor = vec4(c * m * uPower * 0.4, 0.0); }`,
  })));
  halo.rotation.x = -Math.PI / 2; halo.position.y = TRAY_Y - TRAY_FLOOR - 0.04; halo.renderOrder = 1; board.add(halo);

  // switches: dark housings with red cross stems, one per key (2 instanced meshes)
  const positions = [];
  ROWS.forEach((row, r) => { let x = -BOARD_W / 2; row.forEach(key => { positions.push([x + key.w / 2, r - (BOARD_D - 1) / 2]); x += key.w; }); });
  const housings = new THREE.InstancedMesh(new RoundedBoxGeometry(0.64, 0.18, 0.64, 2, 0.04),
    new THREE.MeshPhysicalMaterial({ color: '#2a2d37', roughness: 0.35, clearcoat: 0.3 }), positions.length);
  const stemGeo = mergeGeometries([new THREE.BoxGeometry(0.26, 0.1, 0.07), new THREE.BoxGeometry(0.07, 0.1, 0.26)]);
  const stems = new THREE.InstancedMesh(stemGeo, new THREE.MeshStandardMaterial({ color: '#ff3355', roughness: 0.4, emissive: '#5a0010' }), positions.length);
  const m4 = new THREE.Matrix4();
  positions.forEach(([x, z], i) => {
    housings.setMatrixAt(i, m4.makeTranslation(x, PLATE_TOP + 0.09, z));
    stems.setMatrixAt(i, m4.makeTranslation(x, PLATE_TOP + 0.18 + 0.05, z));
  });
  board.add(housings, stems);

  // keys
  const keys = [], pickables = [];
  const glowTex = radialTexture([[0, '#fff'], [0.7, 'rgba(255,255,255,.85)'], [1, 'rgba(255,255,255,.4)']], 128);   // bright out to the edges, where the gaps are
  // the selected key: light spilling round it at plate level, and a small lamp above it that tints its neighbours
  // drawn on a plate-sized plane, so the pool of light is cut off at the rim and never shows outside the case
  const PW = BOARD_W + 0.16, PD = BOARD_D + 0.16;
  const spillU = { uC: { value: new THREE.Vector2() }, uR: { value: new THREE.Vector2(1, 1) }, uCol: { value: new THREE.Color() } };
  const spill = new THREE.Mesh(new THREE.PlaneGeometry(PW, PD), addLight(new THREE.ShaderMaterial({
    uniforms: spillU,
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: `uniform vec2 uC, uR; uniform vec3 uCol; varying vec2 vUv;
      void main(){ vec2 p = vec2((vUv.x-0.5)*${PW.toFixed(2)}, -(vUv.y-0.5)*${PD.toFixed(2)});
        float d = length((p - uC) / uR), a = d < 0.35 ? mix(1.0, 0.5, d/0.35) : 0.5 * (1.0 - smoothstep(0.35, 1.0, d));
        gl_FragColor = vec4(uCol * a, 0.0); }`,
  })));
  spill.rotation.x = -Math.PI / 2; spill.position.y = PLATE_TOP + 0.008; spill.visible = false; board.add(spill);
  const keyLamp = new THREE.PointLight(0xffffff, 0, 3.4, 2); board.add(keyLamp);
  // instanced: one draw per cap shape and colour, and one for every underglow, instead of one (plus a shadow pass) per key;
  // phones run out of CPU on three.js draw calls long before the GPU is busy
  const kindOf = key => key.mod ? (key.accent ? 'a' : 'm') : 'n';
  const capMats = {   // matte PBT-like caps: rough, no clearcoat, so they don't mirror the room
    n: instEmissive(new THREE.MeshStandardMaterial({ color: '#17191f', roughness: 0.7 })),
    m: instEmissive(new THREE.MeshStandardMaterial({ color: '#e6e8ee', roughness: 0.72 })),
    a: instEmissive(new THREE.MeshStandardMaterial({ color: '#7c5cff', roughness: 0.72 })) };
  const capSets = new Map();
  for (const key of ROWS.flat()) { const id = kindOf(key) + key.w; capSets.set(id, (capSets.get(id) || 0) + 1); }
  // the caps' own shadow material: three.js gives every caster one shared depth material, which here would switch between
  // instanced (the caps) and plain meshes (the rim, the cord) and rebuild its shader setup twice a frame; this is the same one
  const capDepth = new THREE.MeshDepthMaterial();
  for (const [id, n] of capSets) {
    const g = capGeometry(Number(id.slice(1))).clone();
    g.setAttribute('iEm', new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3));
    const m = new THREE.InstancedMesh(g, capMats[id[0]], n);
    m.count = 0; m.castShadow = m.receiveShadow = true; m.customDepthMaterial = capDepth; m.frustumCulled = false; m.userData.ks = [];
    board.add(m); pickables.push(m); capSets.set(id, m);
  }
  // underglow: the RGB light leaking out from under each cap; the selected key's turns its category colour.
  // exactly the key's footprint, so it lights the gaps but never spills past the case. Off = a zero matrix (nothing drawn)
  const nKeys = ROWS.flat().length, lights = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1),
    addLight(new THREE.MeshBasicMaterial({ map: glowTex, toneMapped: false })), nKeys);
  lights.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(nKeys * 3), 3);
  lights.count = 0; lights.frustumCulled = false; board.add(lights);
  const OFF = new THREE.Matrix4().makeScale(0, 0, 0), flat = new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0));
  // unlit legends: the logos keep their full colour, like shine-through printing. One draw per key width: the legends of
  // that width are the layers of one texture array, instance n showing layer n
  const PH = 1 - GAP - 2 * TAPER - 0.06, ONE = new THREE.Vector3(1, 1, 1), lv = new THREE.Vector3();
  const legendAt = (k, y) => m4.compose(lv.set(k.cx, y + CAP_H / 2 + 0.003, k.cz), flat, ONE);
  const legendSets = new Map();
  for (const key of ROWS.flat()) legendSets.set(key.w, (legendSets.get(key.w) || 0) + 1);
  for (const [w, n] of legendSets) {
    const pw = w - GAP - 2 * TAPER - 0.06, TW = Math.round(pw * LEGEND_PX), TH = Math.round(PH * LEGEND_PX);
    const tex = Object.assign(new THREE.DataArrayTexture(new Uint8Array(TW * TH * 4 * n), TW, TH, n), {
      colorSpace: THREE.SRGBColorSpace, anisotropy: renderer.capabilities.getMaxAnisotropy(),
      magFilter: THREE.LinearFilter, minFilter: THREE.LinearMipmapLinearFilter, generateMipmaps: true });
    const mat = new THREE.MeshBasicMaterial({ transparent: true, toneMapped: false });
    mat.onBeforeCompile = sh => {
      sh.uniforms.uLegends = { value: tex };
      sh.vertexShader = 'varying vec3 vLeg;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n\tvLeg = vec3(uv.x, 1.0 - uv.y, float(gl_InstanceID));');
      sh.fragmentShader = 'uniform highp sampler2DArray uLegends;\nvarying vec3 vLeg;\n' + sh.fragmentShader.replace('#include <map_fragment>', 'diffuseColor *= texture(uLegends, vLeg);');
    };
    const m = new THREE.InstancedMesh(new THREE.PlaneGeometry(pw, PH), mat, n);
    m.count = 0; m.frustumCulled = false; m.userData = { ks: [], tex, size: TW * TH * 4 };
    board.add(m); pickables.push(m); legendSets.set(w, m);
  }
  async function buildKeys() {
    try { await Promise.all([document.fonts.load('650 40px "Inter Tight"'), document.fonts.load('800 40px "Inter Tight"'), document.fonts.load('600 40px "Inter Tight"')]); } catch (e) {}
    for (const [r, row] of ROWS.entries()) {
      if (r) await new Promise(res => setTimeout(res));   // a row per task: each cap paints its own legend texture
      let x = -BOARD_W / 2;
      row.forEach((key, i) => {
        const cx = x + key.w / 2, cz = r - (BOARD_D - 1) / 2; x += key.w;
        const cm = capSets.get(kindOf(key) + key.w), ci = cm.count++;
        cm.setMatrixAt(ci, m4.makeTranslation(cx, CAP_Y, cz)); cm.boundingBox = cm.boundingSphere = null;
        const lm = legendSets.get(key.w), lj = lm.count++, L = lm.userData;
        L.tex.image.data.set(capLegend(key, key.w - GAP - 2 * TAPER - 0.06, PH), lj * L.size); L.tex.needsUpdate = true;
        const node = new THREE.Group(); node.position.set(cx, CAP_Y, cz); board.add(node);   // where the leader line starts
        const cat = new THREE.Color(key.mod ? '#7c5cff' : CATEGORIES[key.cat].color);
        const li = lights.count++, lightM = new THREE.Matrix4().compose(new THREE.Vector3(cx, PLATE_TOP + 0.004, cz), flat, new THREE.Vector3(key.w, 1, 1));
        lights.setMatrixAt(li, lightM); lights.boundingBox = lights.boundingSphere = null;
        const k = { key, node, cm, ci, lm, lj, li, lightM, lightOn: true, y: CAP_Y, e: 0, cx, cz, cat, press: 0, target: 0, sel: 0, landed: true, tap: 0, hold: 0, lit: 0 };
        cm.userData.ks[ci] = L.ks[lj] = k;
        lm.setMatrixAt(lj, legendAt(k, CAP_Y)); lm.boundingBox = lm.boundingSphere = null;
        if (!key.mod) byName.set(key.name, k);
        keys.push(k);
        if (key === firstKey) current = k;
      });
    }
    wake();
  }

  // the coiled USB-C cable and its plug, as one piece that swings in and pushes into the port
  const cableRig = new THREE.Group(); cableRig.visible = false; board.add(cableRig);
  const white = new THREE.MeshPhysicalMaterial({ color: '#eef0f5', roughness: 0.55, sheen: 0.4, sheenColor: '#ffffff' });
  const plug = new THREE.Group();
  const housingMesh = new THREE.Mesh(new RoundedBoxGeometry(0.6, 0.28, PLUG_BODY, 3, 0.12), white);
  housingMesh.position.z = PLUG_BODY / 2;
  const shell = new THREE.Mesh(new RoundedBoxGeometry(0.42, 0.15, PLUG_TIP, 3, 0.07), new THREE.MeshStandardMaterial({ color: '#d4d7de', metalness: 1, roughness: 0.22 }));
  shell.position.z = PLUG_BODY + PLUG_TIP / 2;
  const boot = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.12, 0.3, 16).rotateX(Math.PI / 2), white);   // strain relief
  boot.position.z = -0.12;
  plug.add(housingMesh, shell, boot);
  const cord = new THREE.CatmullRomCurve3(CORD.map(p => new THREE.Vector3(...p)), false, 'centripetal');
  // telephone-cord coil: turns packed so the wire nearly touches itself, wrapped in a braided sleeve
  const coilLen = cord.getLength() * (COIL.to - COIL.from), turns = Math.round(coilLen / COIL.pitch);
  const coil = new Coil(cord, { turns, r: COIL.r, from: COIL.from, to: COIL.to, M: 1200 });
  const segs = turns * 16, braid = braidTexture();
  braid.repeat.set(segs / 3, 2);
  const cableMat = new THREE.MeshPhysicalMaterial({ color: '#f1f2f6', map: braid, bumpMap: braid, bumpScale: 1.2, roughness: 0.78, sheen: 0.6, sheenRoughness: 0.5, sheenColor: '#ffffff' });
  const cable = new THREE.Mesh(new THREE.TubeGeometry(coil, segs, COIL.tube, 10, false), cableMat);
  cable.castShadow = true;
  cableRig.add(plug, cable);
  cableRig.position.copy(PLUG_AT);

  /* ── sizing. In its own section the canvas covers the panel: the board sits on its right, the readout on its left.
     When the book (05) takes it, the canvas moves to a fixed full-screen layer and the board flies to the dock
     the book asks for. Either way, every frame the camera is fitted so the board lands on a target rectangle
     given in screen pixels. ── */
  const REST = new THREE.Euler(0.06, -0.16, 0), DOCK_ROT = new THREE.Euler(0.2, 0.26, 0), rot = new THREE.Euler();
  const box8 = [];
  for (const x of [-1, 1]) for (const y of [TRAY_Y - TRAY_FLOOR, CAP_Y + CAP_H / 2 + 0.1]) for (const z of [-1, 1])
    box8.push(new THREE.Vector3(x * TRAY_W / 2, y, z * TRAY_D / 2));
  const corners = box8.map(c => c.clone());
  const v = new THREE.Vector3(), v2 = new THREE.Vector3();
  let narrow = false, fill = { w: 0.69, h: 0.8, tx: 0.3, ty: -0.05 }, dist = 20;
  const narrowQ = matchMedia('(max-width: 767px), (orientation: portrait) and (max-width: 1100px)');
  let sized = '';
  function sizeRenderer() {
    if (fly) { crop.bw = 0; return; }   // the flying canvas: cropTo() remakes it on the next frame
    const w = canvas.clientWidth, h = canvas.clientHeight, dpr = pixelRatio(), key = `${w}x${h}@${dpr}`;
    if (!w || !h || key === sized) return;   // setSize reallocates the drawing buffer even when nothing changed
    sized = key;
    renderer.setPixelRatio(dpr); renderer.setSize(w, h, false);
  }
  // a new resolution off screen waits until it's back (sizeRenderer() is a no-op when nothing changed): re-allocating
  // every 3D canvas at once, seen or not, was a 100 ms+ hitch
  onQuality(() => { if (visible) { sizeRenderer(); wake(); } });
  function resize() {
    if (!stage.clientWidth || !stage.clientHeight) return;
    sizeRenderer(); sizeDots(); sizeLeader();
    // phones / portrait: the canvas sits below the readout and the board faces straight on.
    // desktop: readout on the left, the board on the right (centre at tx), as wide as fill.w of the panel
    narrow = narrowQ.matches;
    REST.y = narrow ? 0 : -0.16;
    DOCK_ROT.set(narrow ? 0.16 : 0.18, narrow ? 0 : 0.12, 0);   // by the book: nearly face-on, so the lit keys read
    fill = narrow ? { w: 0.98, h: 0.84, tx: 0, ty: -0.02 } : { w: 0.69, h: 0.8, tx: 0.3, ty: -0.05 };
    wake();
  }
  /* fit the camera so the board (at rotation r) fills rectangle R = { cx, cy, w, h } (screen px) */
  function fitTo(R, r, cr) {
    camera.aspect = cr.width / cr.height; camera.clearViewOffset();
    corners.forEach((c, i) => c.copy(box8[i]).applyEuler(r));
    let box;
    for (let i = 0; i < 4; i++) {
      camera.position.copy(camDir).multiplyScalar(dist); camera.lookAt(0, 0, 0); camera.updateMatrixWorld(); camera.updateProjectionMatrix();
      box = [1e9, -1e9, 1e9, -1e9];
      for (const c of corners) { v.copy(c).project(camera); box[0] = Math.min(box[0], v.x); box[1] = Math.max(box[1], v.x); box[2] = Math.min(box[2], v.y); box[3] = Math.max(box[3], v.y); }
      dist = clamp(dist * Math.max((box[1] - box[0]) / 2 / (R.w / cr.width), (box[3] - box[2]) / 2 / (R.h / cr.height)), 2, 400);
      camera.near = Math.max(0.1, dist - 40); camera.far = dist + 40;   // small on a big screen = far away: keep it inside the clip range
    }
    const nx = (R.cx - cr.left) / cr.width * 2 - 1, ny = 1 - (R.cy - cr.top) / cr.height * 2;
    camera.setViewOffset(cr.width, cr.height, ((box[0] + box[1]) / 2 - nx) * cr.width / 2, -(((box[2] + box[3]) / 2) - ny) * cr.height / 2, cr.width, cr.height);
    camera.updateProjectionMatrix();
  }

  /* ── the dock: the book supplies dockFn() → { travel, drop, hang, dock } (rects as { x, y, w } in screen px) ── */
  let dockFn = null, fly = false, travel = 0, spr = null;   // spr: the spring it follows the dock on
  function setFly(on) {
    if (on === fly) return false;
    fly = on;
    if (on) section.appendChild(canvas); else stage.appendChild(canvas);
    canvas.classList.toggle('fly', on);
    if (on) { drag = null; canvas.classList.remove('dragging'); }
    else { canvas.style.removeProperty('width'); canvas.style.removeProperty('height'); canvas.style.removeProperty('transform'); }
    crop.bw = 0; sized = '';   // the flying canvas is sized by cropTo(); back in the panel, sizeRenderer() again
    if (!on) sizeRenderer();
    return true;
  }
  // the screen, as the full-screen layer covers it (its rect, without the canvas: that one is cut down, below)
  const screenRect = () => { const w = document.documentElement.clientWidth, h = document.documentElement.clientHeight; return { left: 0, top: 0, right: w, bottom: h, width: w, height: h }; };

  /* ── on the full-screen layer the canvas is cut down to the box the board and its cord cover on screen: the clear,
        the MSAA resolve and the compositing run over that box instead of the whole screen (docked by the book the
        board is a small thing on a big layer). Same pixels: the camera renders that window of the full view
        (setViewOffset) on the same pixel grid, and everything outside it was empty. The buffer is kept a little
        bigger than the box and only remade when the box outgrows it or shrinks well inside it. ── */
  const crop = { bw: 0, bh: 0, r: 0 };   // buffer size (device px) and the pixel ratio it was made at
  const boardBox = new THREE.Box3(), part = new THREE.Box3(), toLocal = new THREE.Matrix4(), I4 = new THREE.Matrix4(), cv3 = new THREE.Vector3();
  let boxedKeys = -1;
  function contentBox(cr) {   // → [x0, y0, x1, y1] in screen px, under the full view fitTo() left the camera in
    if (boxedKeys !== keys.length) {   // the board without its cord, in its own space (once the keys are built)
      boxedKeys = keys.length; boardBox.makeEmpty();
      board.updateWorldMatrix(true, true); toLocal.copy(board.matrixWorld).invert();
      for (const c of board.children) if (c !== cableRig) boardBox.union(part.setFromObject(c).applyMatrix4(toLocal));
    }
    const b = [1e9, 1e9, -1e9, -1e9];
    const add = (x, y, z, M) => {
      cv3.set(x, y, z).applyMatrix4(M).project(camera);
      const sx = cr.left + (cv3.x + 1) / 2 * cr.width, sy = cr.top + (1 - cv3.y) / 2 * cr.height;
      b[0] = Math.min(b[0], sx); b[1] = Math.min(b[1], sy); b[2] = Math.max(b[2], sx); b[3] = Math.max(b[3], sy);
    };
    const corners = (bx, M) => { for (const x of [bx.min.x, bx.max.x]) for (const y of [bx.min.y, bx.max.y]) for (const z of [bx.min.z, bx.max.z]) add(x, y, z, M); };
    corners(boardBox, board.matrixWorld);
    if (cableRig.visible) {
      const M = cable.matrixWorld, g = cable.geometry;
      if (!g.boundingBox) g.computeBoundingBox();
      const u = stretchU;
      if (u.uStretch.value < 1) corners(g.boundingBox, M);   // coiled (stretching blends from this shape to the path)
      corners(part.setFromObject(plug), I4);
      if (u.uStretch.value > 0) {   // stretched: along the path the shader bends it to (sPath), finely enough that PAD covers the rest
        const A = u.uA.value, B = u.uB.value, N = u.uN.value, len = A.distanceTo(B), amp = u.uAmp.value, sag = u.uSag.value, ph = u.uPh.value;
        for (let i = 0; i <= 40; i++) {
          const t = i / 40, e = Math.min(1, t / 0.22), off = len * (amp * Math.sin(TAU * t + ph * t) * e * e * (3 - 2 * e) + sag * Math.sin(Math.PI * t));
          add(A.x + (B.x - A.x) * t + N.x * off, A.y + (B.y - A.y) * t + N.y * off, A.z + (B.z - A.z) * t + N.z * off, M);
        }
      }
    }
    return b;
  }
  // size and place the flying canvas for content box b within scissor s (both [x0, y0, x1, y1], screen px);
  // → its origin on screen, in device px
  function cropTo(b, s, cr) {
    const r = pixelRatio(), PAD = 16;   // PAD: the cord's thickness, and slack for its curve
    const x0 = Math.max(s[0], b[0] - PAD), y0 = Math.max(s[1], b[1] - PAD), x1 = Math.min(s[2], b[2] + PAD), y1 = Math.min(s[3], b[3] + PAD);
    const vw = Math.ceil(cr.width * r), vh = Math.ceil(cr.height * r);
    const nw = Math.min(vw, Math.max(1, Math.ceil((x1 - x0) * r) + 2)), nh = Math.min(vh, Math.max(1, Math.ceil((y1 - y0) * r) + 2));
    if (crop.r !== r || nw > crop.bw || nh > crop.bh || crop.bw * crop.bh > 1.8 * nw * nh) {
      crop.r = r;
      crop.bw = Math.min(vw, Math.ceil(nw * 1.2 / 16) * 16); crop.bh = Math.min(vh, Math.ceil(nh * 1.2 / 16) * 16);
      renderer.setPixelRatio(1); renderer.setSize(crop.bw, crop.bh, false);   // device px throughout (scissor too)
      canvas.style.width = `${crop.bw / r}px`; canvas.style.height = `${crop.bh / r}px`;
    }
    const ox = Math.max(0, Math.min(Math.floor(x0 * r), vw - crop.bw)), oy = Math.max(0, Math.min(Math.floor(y0 * r), vh - crop.bh));
    const tf = `translate(${ox / r}px, ${oy / r}px)`;
    if (canvas.style.transform !== tf) canvas.style.transform = tf;
    return [ox, oy];
  }
  // pressing a project's keys: one after another, then they stay half down and lit in their colour
  const byName = new Map();
  let pressTimers = [];
  function press(names = []) {
    pressTimers.forEach(clearTimeout); pressTimers = [];
    const want = new Set(names);
    if (spr && names.length && !reduced) { spr.vy -= 520; spr.vw += 60; }   // a little hop as a new chapter opens
    for (const k of keys) { k.tap = 0; if (!want.has(k.key.name)) k.hold = 0; }
    names.forEach((n, i) => {
      const k = byName.get(n); if (!k) return;
      if (reduced) { k.hold = 0.42; return; }
      k.hold = 0;
      pressTimers.push(setTimeout(() => {
        k.tap = 1; k.hold = 0.42; wake();
        pressTimers.push(setTimeout(() => { k.tap = 0; wake(); }, 150));
      }, 280 + i * 130));
    });
    wake();
  }
  // the cord uncoiling as it trails the keyboard: each vertex blends from the coil to a loose S of wire
  // (plug → anchor), lying in the screen plane. uAmp = the S, uSag = a bow to one side, uPh = sway along it
  const stretchU = { uStretch: { value: 0 }, uA: { value: new THREE.Vector3() }, uB: { value: new THREE.Vector3(0, 20, 0) },
    uN: { value: new THREE.Vector3(1, 0, 0) }, uBi: { value: new THREE.Vector3(0, 0, 1) }, uTube: { value: COIL.tube },
    uAmp: { value: 0.08 }, uSag: { value: -0.05 }, uPh: { value: 0 } };
  cableMat.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, stretchU);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>
        attribute float aS; attribute vec2 aRad; uniform float uStretch, uTube, uAmp, uSag, uPh; uniform vec3 uA, uB, uN, uBi;
        float sOff(float s) { return uAmp * sin(6.2831853 * s + uPh * s) * smoothstep(0.0, 0.22, s) + uSag * sin(3.14159265 * s); }
        vec3 sPath(float s) { vec3 d = uB - uA; return uA + d * s + uN * (length(d) * sOff(s)); }`)
      .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
        vec3 sP = sPath(aS), sT = normalize(sPath(aS + 0.002) - sPath(aS - 0.002));
        vec3 sRad = normalize(cross(uBi, sT)) * aRad.x + uBi * aRad.y;
        objectNormal = normalize(mix(objectNormal, sRad, uStretch));`)
      .replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed = mix(transformed, sP + sRad * uTube, uStretch);');
  };
  {
    const n = cable.geometry.attributes.position.count, R1 = 11, aS = new Float32Array(n), aRad = new Float32Array(n * 2);
    for (let i = 0; i < n; i++) { const j = Math.floor(i / R1), r = i % R1, a = (r / (R1 - 1)) * TAU; aS[i] = j / segs; aRad[i * 2] = Math.cos(a); aRad[i * 2 + 1] = Math.sin(a); }
    cable.geometry.setAttribute('aS', new THREE.BufferAttribute(aS, 1));
    cable.geometry.setAttribute('aRad', new THREE.BufferAttribute(aRad, 2));
    cable.frustumCulled = false;
  }
  const plane = new THREE.Plane(), hit = new THREE.Vector3(), ndcA = new THREE.Vector2(), sdir = new THREE.Vector3(), up = new THREE.Vector3(), inv = new THREE.Matrix4();
  function stretchTo(ax, ay, cr) {
    ndcA.set((ax - cr.left) / cr.width * 2 - 1, 1 - (ay - cr.top) / cr.height * 2);
    ray.setFromCamera(ndcA, camera);
    plane.setFromNormalAndCoplanarPoint(camera.getWorldDirection(v), board.getWorldPosition(v2));
    if (!ray.ray.intersectPlane(plane, hit)) return;
    const B = stretchU.uB.value.copy(hit); cableRig.worldToLocal(B);
    sdir.copy(B).sub(stretchU.uA.value).normalize();
    // the S lies across the screen: its side-to-side axis is square to both the cord and the view
    up.copy(camera.getWorldDirection(v)).transformDirection(inv.copy(cableRig.matrixWorld).invert());
    if (Math.abs(up.dot(sdir)) > 0.95) up.set(0, 0, 1);
    stretchU.uN.value.crossVectors(sdir, up).normalize(); stretchU.uBi.value.crossVectors(sdir, stretchU.uN.value).normalize();
  }

  /* ── readout: name (huge, glowing in its category colour), role pill, the line, divider, meta row ── */
  let current = null, shown = null;
  function show(key) {
    if (!key || key === shown) return; shown = key;
    const cat = CATEGORIES[key.cat];
    readout.style.setProperty('--c', cat.color);
    rName.dataset.size = nameSize(key.name);
    rNameText.textContent = key.name; rRole.textContent = key.role; rDesc.textContent = key.desc;
    rCat.textContent = cat.label; rUsed.textContent = key.used;
    readout.classList.remove('on'); void readout.offsetWidth; readout.classList.add('on');   // replay the entrance
  }
  function select(k) {
    if (!k || k.key.mod || k === current) return;
    current = k; show(k.key); leaderP = 0; wake();
  }

  /* ── pointer: hover selects a key; drag spins the board; the board leans toward the cursor ── */
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  let hovered = null, lastInput = -1e9, tiltX = 0, tiltY = 0, tx = 0, ty = 0;
  let drag = null, spin = 0, spinV = 0, pitch = 0, pitchV = 0, releasedAt = -1e9;
  const pick = (e, r = canvas.getBoundingClientRect()) => {
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) return null;
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const kOf = h => h.object.isInstancedMesh ? h.object.userData.ks[h.instanceId] : h.object.userData.k;
    const hit = ray.intersectObjects(pickables, false).find(h => kOf(h).landed);
    return hit ? kOf(hit) : null;
  };
  const setHover = k => {
    if (k === hovered) return;
    if (hovered) hovered.target = 0;
    hovered = k; if (k) { k.target = 1; select(k); }
    canvas.classList.toggle('on-key', !!k && !k.key.mod);
    wake();
  };
  canvas.addEventListener('pointerdown', e => {
    lastInput = performance.now();
    drag = { id: e.pointerId, sx: e.clientX, sy: e.clientY, lx: e.clientX, ly: e.clientY, lt: performance.now(), moved: false };
    spinV = pitchV = 0;
  });
  canvas.addEventListener('pointermove', e => {
    lastInput = performance.now();
    const r = canvas.getBoundingClientRect();
    tx = (e.clientX - r.left) / r.width - 0.5; ty = (e.clientY - r.top) / r.height - 0.5;
    if (drag && e.pointerId === drag.id) {
      const now = performance.now(), dts = Math.max(0.008, (now - drag.lt) / 1000);
      const dx = e.clientX - drag.lx, dy = e.clientY - drag.ly;
      if (!drag.moved && Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) > 5) {
        drag.moved = true; canvas.setPointerCapture?.(e.pointerId); canvas.classList.add('dragging'); setHover(null);
      }
      if (drag.moved) {
        spin += dx * 0.009; pitch = clamp(pitch + dy * 0.004, -0.3, 0.45);
        spinV = clamp(dx * 0.009 / dts, -9, 9); pitchV = clamp(dy * 0.004 / dts, -3, 3);
      }
      drag.lx = e.clientX; drag.ly = e.clientY; drag.lt = now;
    }
    wake();
  });
  /* hover follows the mouse wherever it is on the page, and re-checks as the scroll moves the board under a
     resting cursor: from the moment the board slides in until it settles by the book (the canvas there lets
     clicks through, so this listens on the window) */
  let mouse = null, needPick = false;
  addEventListener('pointermove', e => { if (e.pointerType === 'mouse') { mouse = { clientX: e.clientX, clientY: e.clientY }; needPick = true; if (visible) wake(); } }, { passive: true });
  document.addEventListener('pointerleave', () => { mouse = null; needPick = true; wake(); });
  const endDrag = e => {
    if (!drag || e.pointerId !== drag.id) return;
    if (!drag.moved && e.type === 'pointerup') {   // a tap / click, not a drag
      const k = pick(e);
      if (k) {
        select(k); k.target = 1;
        setTimeout(() => { if (hovered !== k) k.target = 0; wake(); }, 260);
      }
    }
    if (performance.now() - drag.lt > 90) spinV = pitchV = 0;   // held still before letting go: no fling
    releasedAt = performance.now(); drag = null; canvas.classList.remove('dragging'); wake();
  };
  canvas.addEventListener('pointerup', endDrag);
  canvas.addEventListener('pointercancel', endDrag);
  canvas.addEventListener('pointerleave', () => { if (!drag) { tx = ty = 0; wake(); } });

  /* ── typing by itself when left alone ── */
  let nextDemo = 0;
  function demo(now) {
    if (reduced || travel > 0.01 || hovered || drag || !plugged || now - plugT < 2000 || now - lastInput < KEYBOARD.demoAfter * 1000 || now < nextDemo) return;
    nextDemo = now + rand(...KEYBOARD.demoEvery) * 1000;
    const pool = keys.filter(k => !k.key.mod && k !== current), k = pool[(Math.random() * pool.length) | 0];
    select(k); k.target = 1;
    setTimeout(() => { if (hovered !== k) k.target = 0; wake(); }, 320);
  }

  /* ── leader: an orange dotted line that curls once round the key, then arcs over to its name ── */
  let leaderP = 0, leaderVis = 0, leaderOp = '';
  const P = new THREE.Vector2(), Tg = new THREE.Vector2();
  const LB = [0, 0, 0, 0];   // the hull of leaderPath()'s last points (a curve stays inside its control points)
  const hull = (x, y) => { LB[0] = Math.min(LB[0], x); LB[1] = Math.min(LB[1], y); LB[2] = Math.max(LB[2], x); LB[3] = Math.max(LB[3], y); };
  function leaderPath(px, py, tx2, ty2, r0, r1) {
    const toT = Math.atan2(ty2 - py, tx2 - px), phi = toT + 0.65, te = phi - Math.PI / 2, n = 30;
    let d = '';
    LB[0] = LB[2] = tx2; LB[1] = LB[3] = ty2;
    for (let i = 0; i <= n; i++) {
      const u = i / n, th = te - TAU * (1 - u), r = r0 + (r1 - r0) * u, x = px + Math.cos(th) * r, y = py + Math.sin(th) * r;
      d += `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`; hull(x, y);
    }
    const sx = px + Math.cos(te) * r1, sy = py + Math.sin(te) * r1, dist = Math.hypot(tx2 - sx, ty2 - sy);
    const c1x = sx + Math.cos(phi) * dist * 0.45, c1y = sy + Math.sin(phi) * dist * 0.45;
    // desktop: arrive at the name from the right · phones (key below the name): come up from the key's side
    const c2x = narrow ? tx2 + (sx - tx2) * 0.2 + dist * 0.12 : tx2 + Math.sign(sx - tx2 || 1) * dist * 0.28;
    const c2y = narrow ? ty2 + (sy - ty2) * 0.5 : ty2 - dist * 0.1;
    hull(c1x, c1y); hull(c2x, c2y);
    return `${d}C${c1x.toFixed(1)} ${c1y.toFixed(1)} ${c2x.toFixed(1)} ${c2y.toFixed(1)} ${tx2.toFixed(1)} ${ty2.toFixed(1)}`;
  }
  // drawn on a 2D canvas, every beat (the board floats, the crosshair spins): as an <svg>, any shape moving made the page
  // re-work its compositing layers (~4 ms a beat on a phone); a canvas just uploads its pixels. The glow is the svg's
  // drop-shadow on the whole group: the group is drawn on a scratch canvas, then copied over with the shadow.
  const lctx = leader.getContext('2d'), gCv = document.createElement('canvas'), gctx = gCv.getContext('2d');
  const lenPath = document.createElementNS('http://www.w3.org/2000/svg', 'path');   // the path's length, for drawing it in
  const ORANGE = '#ff8a3d';
  let lDpr = 1, lBox = null;
  function sizeLeader() {
    lDpr = devicePixelRatio || 1; lBox = null;
    leader.width = gCv.width = Math.round(leader.clientWidth * lDpr); leader.height = gCv.height = Math.round(leader.clientHeight * lDpr);
  }
  function drawLeader(d, e, cr2, deg, sc, endA) {
    // only the box round it is touched: the path's hull, the crosshair, the glow
    const R = (cr2 + 8) * sc, pad = 24, W = leader.width, H = leader.height;
    const x0 = Math.min(P.x - R, LB[0]), y0 = Math.min(P.y - R, LB[1]), x1 = Math.max(P.x + R, LB[2] + 5), y1 = Math.max(P.y + R, LB[3] + 5);
    const bx = Math.max(0, Math.floor((x0 - pad) * lDpr)), by = Math.max(0, Math.floor((y0 - pad) * lDpr));
    const box = [bx, by, Math.min(W, Math.ceil((x1 + pad) * lDpr)) - bx, Math.min(H, Math.ceil((y1 + pad) * lDpr)) - by];
    lctx.setTransform(1, 0, 0, 1, 0, 0);
    if (lBox) lctx.clearRect(...lBox);
    lBox = box;
    if (box[2] <= 0 || box[3] <= 0) return;
    // drawn in (the usual case): straight onto the canvas, the glow as each shape's shadow (all one orange, so a glow
    // laid over a dot it overlaps looks as the svg's one shadow under the group did). Drawing in, the mask needs the
    // dotted line on a layer of its own: the group goes on the scratch canvas, copied over with the shadow
    const g = e < 1 ? gctx : lctx;
    if (g === gctx) { g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(...box); }
    else { g.shadowColor = 'rgba(255, 138, 61, .75)'; g.shadowBlur = 4 * lDpr; }   // drop-shadow(0 0 4px): σ 2 css px; shadows ignore the transform
    g.save(); g.beginPath(); g.rect(...box); g.clip();
    g.setTransform(lDpr, 0, 0, lDpr, 0, 0);
    const path = new Path2D(d);
    let L = 0;
    if (e < 1) { lenPath.setAttribute('d', d); L = lenPath.getTotalLength(); }
    if (e >= 1 || L * e > 0.01) {
      g.strokeStyle = ORANGE; g.lineWidth = 3; g.lineCap = 'round'; g.lineJoin = 'miter'; g.setLineDash([0.1, 8]); g.lineDashOffset = 0;
      g.stroke(path);
      if (e < 1) {   // drawing in: the svg's mask, a wide stroke dashed the path's length and slid along it
        g.globalCompositeOperation = 'destination-in';
        g.strokeStyle = '#fff'; g.lineWidth = 12; g.lineJoin = 'round'; g.setLineDash([L, L]); g.lineDashOffset = L * (1 - e);
        g.stroke(path);
        g.globalCompositeOperation = 'source-over';
      }
    }
    g.setLineDash([]); g.strokeStyle = g.fillStyle = ORANGE;
    g.translate(P.x, P.y); g.rotate(deg * Math.PI / 180); g.scale(sc, sc);   // crosshair: ring and four ticks, a dot
    const cross = new Path2D(`M${-cr2 - 7} 0H${-cr2 + 4}M${cr2 - 4} 0H${cr2 + 7}M0 ${-cr2 - 7}V${-cr2 + 4}M0 ${cr2 - 4}V${cr2 + 7}`);
    cross.moveTo(cr2, 0); cross.arc(0, 0, cr2, 0, TAU);
    g.lineWidth = 1.5; g.lineCap = 'round'; g.stroke(cross);
    g.beginPath(); g.arc(0, 0, 2.2, 0, TAU); g.fill();
    g.setTransform(lDpr, 0, 0, lDpr, 0, 0);
    if (endA > 0) { g.globalAlpha = endA; g.beginPath(); g.arc(Tg.x, Tg.y, 4, 0, TAU); g.fill(); g.globalAlpha = 1; }   // the dot at the name
    g.restore();
    if (g === gctx) {
      lctx.shadowColor = 'rgba(255, 138, 61, .75)'; lctx.shadowBlur = 4 * lDpr;
      lctx.drawImage(gCv, ...box, ...box);
    }
    lctx.shadowBlur = 0;
  }
  function updateLeader(dt, t, m) {
    const k = current, want = k && (plugged || reduced) && travel < 0.02;
    leaderVis += ((want ? 1 : 0) - leaderVis) * Math.min(1, dt * 8);
    const op = leaderVis.toFixed(3); if (op !== leaderOp) leader.style.opacity = leaderOp = op;   // unchanged: no style work
    if (!want && leaderVis < 0.02) leaderP = 0;   // unplugged (scrolled back up): draw it in again next time
    if (!k || leaderVis < 0.01) return false;
    if (want) leaderP = Math.min(1, leaderP + dt / 1.0);
    const e = reduced ? 1 : easeInOut(leaderP);
    const { pr, cr } = m;
    const toPx = (vec, out) => { vec.project(camera); return out.set(cr.left - pr.left + (vec.x + 1) / 2 * cr.width, cr.top - pr.top + (1 - vec.y) / 2 * cr.height); };
    toPx(k.node.localToWorld(v.set(0, CAP_H / 2, 0)), P);
    const edge = toPx(k.node.localToWorld(v2.set(Math.min(k.key.w, 1.6) / 2, CAP_H / 2, 0)), new THREE.Vector2());
    const keyPx = Math.max(14, P.distanceTo(edge) * 2);
    const last = m.line;
    if (!last) return false;
    Tg.set(last.right - pr.left + 22, last.top - pr.top + last.height * 0.5);
    const d = leaderPath(P.x, P.y, Tg.x, Tg.y, keyPx * 0.22, keyPx * 0.95);
    drawLeader(d, e, keyPx * 0.42, (reduced ? 0 : t * 30) % 360, 0.6 + 0.4 * easeOut(leaderP * 3), smooth(0.92, 1, e));
    return leaderP < 1;
  }

  /* ── dot matrix: drawn on a 2D canvas under the board. Each dot's size comes from how close it is to the
     board (an ellipse round its on-screen footprint) plus a soft bump round the cursor. Dots are bucketed by
     brightness so a frame is ~10 fills, not thousands. ── */
  const dotsCv = $('.kb-dots'), dctx = dotsCv.getContext('2d'), D = KEYBOARD.dots;
  let dW = 0, dH = 0, dDpr = 1, mx = -1e4, my = -1e4, mouseIn = 0, mouseAmt = 0;
  const BUCKETS = 10, paths = Array.from({ length: BUCKETS }, () => []);
  function sizeDots() {
    dDpr = Math.min(devicePixelRatio || 1, 2); dW = stage.clientWidth; dH = stage.clientHeight;
    dotsCv.width = Math.round(dW * dDpr); dotsCv.height = Math.round(dH * dDpr);
  }
  panel.addEventListener('pointermove', e => {
    if (e.pointerType !== 'mouse') return;
    const r = stage.getBoundingClientRect(); mx = e.clientX - r.left; my = e.clientY - r.top; mouseIn = 1; wake();
  });
  panel.addEventListener('pointerleave', () => { mouseIn = 0; wake(); });
  const cA = new THREE.Vector3(), cB = new THREE.Vector3(), cC = new THREE.Vector3();
  function drawDots(dt, presence, m) {
    if (!dW) return;
    mouseAmt += (mouseIn - mouseAmt) * Math.min(1, dt * 6);
    // the board's footprint on screen: centre, and half-width / half-depth of the tray
    const { cr, sr } = m;
    const px = vec => { vec.project(camera); return [cr.left - sr.left + (vec.x + 1) / 2 * cr.width, cr.top - sr.top + (1 - vec.y) / 2 * cr.height]; };
    const [cx, cy] = px(board.localToWorld(cA.set(0, 0, 0)));
    const [ax, ay] = px(board.localToWorld(cB.set(TRAY_W / 2, 0, 0)));
    const [bx, by] = px(board.localToWorld(cC.set(0, 0, TRAY_D / 2)));
    const rx = Math.max(40, Math.hypot(ax - cx, ay - cy)), ry = Math.max(30, Math.hypot(bx - cx, by - cy));
    const g = D.gap, R2 = 2 * D.cursorR * D.cursorR;
    paths.forEach(p => (p.length = 0));
    for (let y = g / 2; y < dH; y += g) for (let x = g / 2; x < dW; x += g) {
      const nx = (x - cx) / rx, ny = (y - cy) / ry, d = Math.sqrt(nx * nx + ny * ny);
      const near = Math.exp(-Math.max(0, d - 0.85) * 1.5) * presence;   // full right round the board, fading with distance
      const dx = x - mx, dy = y - my, m = mouseAmt * Math.exp(-(dx * dx + dy * dy) / R2);
      const r = D.min + (D.max - D.min) * near + D.cursor * m;
      const a = Math.min(1, 0.1 + 0.42 * near + 0.5 * m);
      paths[Math.min(BUCKETS - 1, (a * BUCKETS) | 0)].push(x, y, r);
    }
    dctx.setTransform(dDpr, 0, 0, dDpr, 0, 0); dctx.clearRect(0, 0, dW, dH);
    paths.forEach((p, b) => {
      if (!p.length) return;
      dctx.fillStyle = `rgba(200,212,255,${((b + 0.5) / BUCKETS).toFixed(2)})`; dctx.beginPath();
      for (let i = 0; i < p.length; i += 3) { dctx.moveTo(p[i] + p[i + 2], p[i + 1]); dctx.arc(p[i], p[i + 1], p[i + 2], 0, TAU); }
      dctx.fill();
    });
    return Math.abs(mouseIn - mouseAmt) > 0.01;
  }

  /* ── loop: runs continuously while on screen (the RGB animates), stops when off screen ── */
  let raf = 0, last = performance.now(), visible = false, dirty = true, seqU = -1, drawnAt = -1e9, lastSig = [], still = false;
  let power = 0, onAt = -1, plugged = false, plugT = 0, t0 = performance.now();
  const col = new THREE.Color(), hot = new THREE.Color();
  // every rect the frame needs, measured in the shared read pass (before anything writes styles this frame)
  const job = {
    read(now) {
      if (waits(now)) return null;   // nothing to measure for a frame that waits for the beat (below)
      const lines = rNameText.getClientRects();
      return { dk: dockFn ? dockFn() : null, pr: panel.getBoundingClientRect(), cr: fly ? screenRect() : canvas.getBoundingClientRect(),
        sr: stage.getBoundingClientRect(), line: lines[lines.length - 1] };
    },
    write: (now, m) => frame(now, m),
  };
  const waits = now => still && !dirty && beat(now) === beat(drawnAt);
  function wake() { dirty = true; if (visible && !raf) { last = performance.now(); raf = 1; schedule(job); } }
  function frame(now, m) {
    raf = 0;
    if (!visible) return;   // a frame queued before it left the screen: don't re-enter fly mode and leave a stale board on top
    // idle (nothing moved last frame, no input or scroll since: those wake() it, dirty): only the slow drifts change, drawn
    // once a beat of the 30 Hz grid, so working them out waits for the beat too (dt then spans both frames)
    // (!m: the read pass skipped measuring, and something woke it since, in this same frame: the book pressing keys)
    if (waits(now) || !m) { raf = 1; schedule(job); return; }
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    const t = (now - t0) / 1000;
    let moving = false;   // anything really moving: drawn every frame. Otherwise only the slow drifts (rainbow, float, cord) change
    const dk = m.dk;   // the book, if it has taken the keyboard
    // the book's eased glide and the page's layout move the board too
    const { cr: c0, sr: s0 } = m, sig = [c0.width, c0.height, s0.left, s0.top, s0.width, s0.height];
    if (dk) sig.push(dk.travel, dk.drop, dk.hang.x, dk.hang.y, dk.hang.w, dk.dock.x, dk.dock.y, dk.dock.w);
    if (sig.length !== lastSig.length || sig.some((v, i) => v !== lastSig[i])) moving = true;
    lastSig = sig;
    travel = dk ? dk.travel : 0;
    if (setFly(travel > 0.0005)) m.cr = fly ? screenRect() : canvas.getBoundingClientRect();   // moved to / from the full-screen layer (rare)

    // where the scroll has got to (followed with a little easing, so scrubbing glides)
    const uT = reduced ? 1 : clamp((innerHeight - m.pr.top) / innerHeight, 0, 1.2);
    seqU = seqU < 0 ? uT : seqU + (uT - seqU) * (1 - Math.exp(-10 * dt));
    if (Math.abs(uT - seqU) < 0.0005) seqU = uT; else moving = true;
    const range = ([a, b]) => clamp((seqU - a) / (b - a), 0, 1);

    // 1 · the board slides in from the side
    const slide = easeOut(range(SEQ.slide));
    board.position.x = (1 - slide) * 16;
    board.visible = slide > 0.001;

    // 2 · the cable swings in, then pushes into the port → 3 · power on
    const sw = range(SEQ.swing), swing = easeOut(sw), push = easeInOut(range(SEQ.push));
    cableRig.visible = sw > 0;
    if (push < 1) {
      const wob = reduced ? 0 : (1 - swing) * Math.sin(t * 3) * 0.12;
      cableRig.position.copy(PLUG_AT).addScaledVector(SWING_FROM, 1 - swing);
      cableRig.position.z -= 0.8 * (1 - push);
      cableRig.rotation.set(wob, -0.55 * (1 - swing), 0.35 * (1 - swing) + wob);
    } else {   // plugged in: the cord sways a little, pivoting at the plug
      cableRig.position.copy(PLUG_AT);
      cableRig.rotation.set(0, reduced ? 0 : Math.sin(t * 0.5) * 0.018, reduced ? 0 : Math.sin(t * 0.37 + 1) * 0.012);
    }
    if (push >= 1 && !plugged) plugT = now;
    plugged = push >= 1;
    const lit = plugged && rgbOn;   // plugged in, and the RGB switch is on
    if (lit && onAt < 0) { onAt = t; stage.dataset.power = 'on'; } else if (!lit && onAt >= 0) { onAt = -1; stage.dataset.power = 'off'; }
    const since = onAt < 0 ? 0 : t - onAt;
    const flicker = onAt < 0 ? 1 : since < 0.45 && !reduced ? (Math.sin(since * 70) > -0.2 ? 1 : 0.15) : 1;   // a short flicker as it powers on
    power += ((lit ? 1 : 0) - power) * Math.min(1, dt * 5);
    if (reduced) power = lit ? 1 : 0;
    if (Math.abs((lit ? 1 : 0) - power) > 0.002) moving = true;
    const tv = smooth(0, 1, travel);           // how far it has flown toward the book
    uRGB.uTime.value = reduced ? 0 : t; uRGB.uPower.value = power * flicker * (1 - 0.4 * tv);   // the rainbow dims a little once docked
    const glow = power * flicker * (1 - 0.4 * tv);

    // 2 · keys: press, glow, and the selected key lights up in its colour; the book's chapter keys stay half down and lit
    if (keys.length) {
      for (const k of keys) {
        const want = Math.max(k.target, k.tap, k.hold);
        const sp = want > k.press ? 22 : 12;   // snappy down, softer up
        k.press += (want - k.press) * Math.min(1, dt * sp);
        if (Math.abs(want - k.press) > 0.002) moving = true; else k.press = want;
        const sel = k === current && plugged && travel < 0.3 ? flicker : 0;
        k.sel += (sel - k.sel) * Math.min(1, dt * 7);   // lit even with the RGB switched off
        if (Math.abs(sel - k.sel) > 0.002) moving = true;
        k.lit += ((k.hold > 0 ? 1 : 0) - k.lit) * Math.min(1, dt * 8);
        if (Math.abs((k.hold > 0 ? 1 : 0) - k.lit) > 0.002) moving = true;
        const y = CAP_Y - k.press * PRESS, e = k.press * 0.18 + k.sel * 0.42 + k.lit * 0.5;
        if (y !== k.y) { k.y = k.node.position.y = y; k.cm.setMatrixAt(k.ci, m4.makeTranslation(k.cx, y, k.cz)); k.cm.instanceMatrix.needsUpdate = true;
          k.lm.setMatrixAt(k.lj, legendAt(k, y)); k.lm.instanceMatrix.needsUpdate = true; }
        if (e !== k.e) { k.e = e; k.cm.geometry.attributes.iEm.setXYZ(k.ci, k.cat.r * e, k.cat.g * e, k.cat.b * e); k.cm.geometry.attributes.iEm.needsUpdate = true; }
        // underglow: rainbow at this spot (when powered), turning the category colour as it's pressed / selected / lit
        hueJS(rgbAt(k.cx, k.cz, reduced ? 0 : t), col).multiplyScalar(glow * 0.42);
        col.lerp(hot.copy(k.cat).multiplyScalar(1.5), Math.max(k.press, k.sel, k.lit));
        lights.setColorAt(k.li, col);
        const on = glow > 0.01 || k.press > 0.01 || k.sel > 0.01 || k.lit > 0.01;
        if (on !== k.lightOn) { k.lightOn = on; lights.setMatrixAt(k.li, on ? k.lightM : OFF); lights.instanceMatrix.needsUpdate = true; }
      }
      lights.instanceColor.needsUpdate = true;
      if (current) {
        spill.visible = current.sel > 0.01;
        spillU.uC.value.set(current.cx, current.cz); spillU.uR.value.set((current.key.w + 1.7) / 2, 1.35);
        spillU.uCol.value.copy(current.cat).multiplyScalar(current.sel * 0.9);
        keyLamp.position.set(current.cx, CAP_Y + 0.9, current.cz + 0.2); keyLamp.color.copy(current.cat); keyLamp.intensity = current.sel * 7;
      }
    }

    // drag spin with inertia, easing home after a moment; plus a lean toward the cursor
    if (!drag) {
      spin += spinV * dt; pitch = clamp(pitch + pitchV * dt, -0.3, 0.45);
      spinV *= Math.exp(-dt * 2.4); pitchV *= Math.exp(-dt * 4);
      if (now - releasedAt > 1600 && Math.abs(spinV) < 0.35) {
        spin = wrapPI(spin);
        spin += -spin * Math.min(1, dt * 2.2); pitch += -pitch * Math.min(1, dt * 2.2);
      }
    }
    if (Math.abs(spin) + Math.abs(pitch) + Math.abs(spinV) > 0.0005) moving = true;
    const bob = reduced ? 0 : Math.sin(t * 1.1) * 0.06 * (1 - tv);
    board.position.y = 0.1 + bob;
    const wantX = fly ? 0 : ty * 0.06, wantY = fly ? 0 : tx * 0.1;
    tiltX += (wantX - tiltX) * Math.min(1, dt * 5); tiltY += (wantY - tiltY) * Math.min(1, dt * 5);
    if (Math.abs(wantX - tiltX) + Math.abs(wantY - tiltY) > 0.0005) moving = true;
    // resting angle: its own (in the section) → turned toward the book (docked)
    rot.set(REST.x + (DOCK_ROT.x - REST.x) * tv, REST.y + (DOCK_ROT.y - REST.y) * tv, 0);
    // where the board goes on screen: its panel → waiting by the closed book → resting by the open book
    const { cr, sr } = m;
    const drop = dk ? dk.drop : 0;
    let R = { cx: sr.left + sr.width * (1 + fill.tx) / 2, cy: sr.top + sr.height * (1 - fill.ty) / 2, w: fill.w * sr.width, h: fill.h * sr.height };
    let floatX = 0, floatY = 0;
    if (dk && tv > 0) {
      const e = reduced ? drop : easeInOut(drop), h = dk.hang, d = dk.dock;
      const tx2 = h.x + (d.x - h.x) * e, ty2 = h.y + (d.y - h.y) * e, tw = h.w + (d.w - h.w) * e;
      R = { cx: R.cx + (tx2 - R.cx) * tv, cy: R.cy + (ty2 - R.cy) * tv, w: R.w + (tw - R.w) * tv, h: R.h + (tw - R.h) * tv };
      if (!reduced) {   // never quite still by the book: a slow float, like it's resting on water (added after the spring:
        const fl = tw * tv;   // it isn't something the board has to catch up with, so a board at rest by the book counts as idle)
        floatX = Math.sin(t * 0.63) * fl * 0.014; floatY = Math.sin(t * 0.9 + 1) * fl * 0.022;
      }
    }
    // once it has left its panel it isn't pinned to the scroll: it follows its target on a soft spring,
    // so it trails behind, overshoots a little and settles, swinging as it goes
    let swingX = 0, swingY = 0;
    if (fly && !reduced) {
      if (!spr) spr = { x: R.cx, y: R.cy, w: R.w, vx: 0, vy: 0, vw: 0 };
      const K = 60, C = 8.5;                        // stiffness, damping (underdamped: one soft bounce)
      for (let i = 0, n = Math.ceil(dt / 0.008), h = dt / n; i < n; i++) {
        spr.vx += ((R.cx - spr.x) * K - spr.vx * C) * h; spr.x += spr.vx * h;
        spr.vy += ((R.cy - spr.y) * K - spr.vy * C) * h; spr.y += spr.vy * h;
        spr.vw += ((R.w - spr.w) * K - spr.vw * C) * h; spr.w += spr.vw * h;
      }
      const f = smooth(0.04, 0.35, travel);       // still in its own panel: stay put; once out: free
      R = { cx: R.cx + (spr.x - R.cx) * f, cy: R.cy + (spr.y - R.cy) * f, w: R.w + (spr.w - R.w) * f, h: R.h + (spr.w - R.w) * f };
      swingX = clamp(spr.vx / 1800, -1, 1) * f; swingY = clamp(spr.vy / 1800, -1, 1) * f;
      if (Math.abs(spr.vx) + Math.abs(spr.vy) + Math.abs(spr.vw) > 2 || Math.abs(R.cx - spr.x) + Math.abs(R.cy - spr.y) > 0.5) moving = true;
    } else spr = null;
    R.cx += floatX; R.cy += floatY;
    // it leans into its own motion, idles with a slow drift, and squashes a touch as it lands by the open book
    const idle = reduced ? 0 : Math.sin(t * 1.2) * 0.03 * tv, drift = reduced ? 0 : Math.sin(t * 0.45) * 0.07 * tv;
    board.rotation.set(rot.x + tiltX + pitch + swingY * 0.35 + idle * 0.6, rot.y + tiltY + spin + (1 - slide) * 0.7 + drift, (1 - slide) * -0.12 - swingX * 0.45 + idle);
    const squash = reduced ? 0 : Math.sin(Math.PI * smooth(0.75, 1, drop)) * 0.06 * tv;
    board.scale.set(1 + squash * 0.6, 1 - squash, 1 + squash * 0.6);
    if (cr.width && cr.height) fitTo(R, rot, cr);

    board.updateMatrixWorld();
    if (mouse && (fly || slide < 1)) needPick = true;   // the board is moving under the cursor
    if (needPick && keys.length) { needPick = false; setHover(mouse && !drag && travel < 0.97 ? pick(mouse, cr) : null); }
    demo(now);
    // the cord trails off the top of the screen in a loose S: first toward the top of its own panel
    // (scrolling away), then up and out above the keyboard. The S breathes with its motion.
    const stretch = smooth(0.02, 0.5, travel);
    stretchU.uStretch.value = stretch; cable.castShadow = stretch < 0.02;
    if (stretch > 0 && dk) {
      const ax0 = sr.left + sr.width * 0.8, ay0 = sr.top - 40;
      // phones: out past the right edge beside the keyboard (not across the book) · desktop: up and off the top
      const ax1 = narrow ? cr.left + cr.width + 40 : R.cx + R.w * 0.3, ay1 = narrow ? R.cy - R.w * 0.32 : cr.top - 160;
      stretchTo(ax0 + (ax1 - ax0) * tv, ay0 + (ay1 - ay0) * tv, cr);
      stretchU.uAmp.value = (0.1 + 0.05 * (1 - drop)) * tv + swingX * 0.06;
      stretchU.uSag.value = -0.05 * tv - swingY * 0.04;
      stretchU.uPh.value = reduced ? 0 : Math.sin(t * 0.9) * 0.6 * tv - swingX * 1.5;
    }
    if (updateLeader(dt, t, m)) moving = true;
    if (drawDots(dt, slide * (1 - smooth(0, 0.3, travel)), m)) moving = true;
    // ...and those are drawn 30 times a second: a step is under half a pixel, and an idle board costs half as much (phones)
    if (moving || dirty || (!reduced && beat(now) !== beat(drawnAt))) {
      drawnAt = now;
      if (fly) {   // drawn on the full-screen layer: clip to the panel at first, opening up as it leaves
        const o = smooth(0, 0.25, travel), lerp = (a, b) => a + (b - a) * o;
        const x0 = Math.max(0, lerp(sr.left, 0)), y0 = Math.max(0, lerp(sr.top, 0));
        const x1 = Math.min(cr.width, lerp(sr.right, cr.width)), y1 = Math.min(cr.height, lerp(sr.bottom, cr.height));
        const [ox, oy] = cropTo(contentBox(cr), [x0, y0, x1, y1], cr), r = crop.r, V = camera.view;
        renderer.setScissorTest(false); renderer.clear();
        if (x1 > x0 && y1 > y0) {
          const sx = V.offsetX, sy = V.offsetY;   // the window of fitTo()'s full view that the cut-down canvas shows
          camera.setViewOffset(cr.width, cr.height, sx + ox / r, sy + oy / r, crop.bw / r, crop.bh / r); camera.updateProjectionMatrix();
          const X0 = Math.round(x0 * r) - ox, X1 = Math.round(x1 * r) - ox, Y0 = Math.round(y0 * r) - oy, Y1 = Math.round(y1 * r) - oy;
          renderer.setScissorTest(true); renderer.setScissor(X0, crop.bh - Y1, X1 - X0, Y1 - Y0);
          renderer.render(scene, camera); renderer.setScissorTest(false);
          camera.setViewOffset(cr.width, cr.height, sx, sy, cr.width, cr.height); camera.updateProjectionMatrix();
        }
      } else renderer.render(scene, camera);
      dirty = false;
    }
    still = !moving;
    if (visible && !raf && (moving || !reduced || fly)) { raf = 1; schedule(job); }   // (the drifts keep it going)   // !raf: a wake() during this frame already queued one
  }
  // on screen: its own panel, or anything the book asked to watch
  const seen = new Set();
  const io = new IntersectionObserver(entries => {
    entries.forEach(en => (en.isIntersecting ? seen.add(en.target) : seen.delete(en.target)));
    visible = seen.size > 0;
    if (visible) { sizeRenderer(); wake(); } else { raf = 0; setFly(false); }   // an already-queued frame sees !visible and stops
  }, { threshold: 0 });
  io.observe(panel);
  new ResizeObserver(resize).observe(stage);
  addEventListener('resize', () => { sizeRenderer(); wake(); });
  document.fonts?.ready.then(resize);   // the readout's height (and so the board's space) settles once fonts load
  addEventListener('scroll', () => { needPick = true; if (visible) wake(); }, { passive: true });

  resize();
  show(firstKey);
  // compile every shader now, in the background (KHR_parallel_shader_compile), rather than on the first frame it's seen:
  // that compile was a visible hitch on scrolling into Skills. Hidden parts (key glows too) are shown for it, then put back.
  // Then, while the loader still covers the page, one real draw: Chrome on Windows finishes each shader at its first
  // draw (~200 ms over a dozen of them, shadow passes included), and that too was a hitch on the way into Skills.
  // The canvas is cleared after it; the board's first visible frame draws itself as usual.
  const showAll = () => {
    const was = [board.visible, cableRig.visible, spill.visible];
    board.visible = cableRig.visible = spill.visible = true;
    return () => { [board.visible, cableRig.visible, spill.visible] = was; };
  };
  const warm = () => {
    let back = showAll();
    const compiled = renderer.compileAsync(scene, camera);
    back();
    compiled.then(() => {
      if (!document.body.classList.contains('is-loading')) return;
      // nothing culled (the camera isn't framed on the board yet): every part has to be drawn to count
      const culled = []; scene.traverse(o => { if (o.frustumCulled) { o.frustumCulled = false; culled.push(o); } });
      back = showAll(); renderer.render(scene, camera); back();
      culled.forEach(o => { o.frustumCulled = true; });
      renderer.clear(); dirty = true;
    }).catch(() => {});
  };
  buildKeys().then(() => { warm(); wake(); });
  return {
    renderer, scene,
    dock(fn) { dockFn = fn; wake(); },   // fn() → { travel, drop, hang, dock }
    press,                                 // press(['Python', …]): type these keys and keep them lit; press([]) releases
    watch(el) { io.observe(el); },        // keep running while el is on screen
  };
}
