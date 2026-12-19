/* ═════════════════════════════════════════════════════════════
   08 · Off the clock, v2: the living scene on each card (canvas, redrawn every frame while its card is on top).
   Every card shares one finish, borrowed from the carousel cards: a tinted base with a breathing light,
   a dot matrix rippling out behind the art, and a liquid-glass case over the top (bezel, dome, sheen, rim glints).
     pencil  his drawings, one at a time, on a manga page: halftone, focus lines, paint swept on behind, taped-up frame
     book    the real covers of the books he's read (books/), face-out on a shelf gliding past; the middle one slides up
     gears   real footage: a developer coding late at night (media/dev.mp4)
     mic     a real photo: a mic on stage under the lights (media/mic.jpg)
     flag    3am at a hackathon: a real night outside (media/night.jpg), the countdown; the 3D laptop floats over it (deck.js)
   makeScene(art, accent) → { canvas, draw(t, light?), size(k) }   (t in seconds; light = { u, v, on } from the cursor)
   ═════════════════════════════════════════════════════════════ */
export const SW = 380, SH = 520;   // drawing units (the card's own size in CSS px)
const RAD = 28;                    // the card's corner
const TAU = Math.PI * 2;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const ease = x => x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
const outC = x => 1 - Math.pow(1 - x, 3);
const mix = (a, b, k) => a + (b - a) * k;
const mod = (v, m) => ((v % m) + m) % m;
const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const rgba = (h, a) => `rgba(${hex(h).join(',')},${a})`;
const tint = (h, k, base = [10, 12, 19]) => `rgb(${hex(h).map((v, i) => Math.round(base[i] + (v - base[i]) * k)).join(',')})`;
const rnd = s => () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
const MONO = '"Geist Mono", ui-monospace, monospace', SERIF = 'Fraunces, Georgia, serif';
const PAINT = ['#ffd166', '#5b82ff', '#2ec4a6', '#b06cff', '#ff5d8f', '#ff7a59'];
import { DRAWINGS, BOOKS } from './hobbies.js';

/* ── the shared finish ── */
function glow(c, x, y, r, col, a) {
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, rgba(col, a)); g.addColorStop(1, rgba(col, 0));
  c.fillStyle = g; c.fillRect(x - r, y - r, 2 * r, 2 * r);
}
function glint(c, x, y, r, a = 1) {   // a four-point star of light
  if (a <= .01) return;
  c.save(); c.globalAlpha = a; c.fillStyle = '#fff';
  c.beginPath(); c.moveTo(x, y - r); c.quadraticCurveTo(x, y, x + r * .22, y); c.quadraticCurveTo(x, y, x, y + r); c.quadraticCurveTo(x, y, x - r * .22, y); c.quadraticCurveTo(x, y, x, y - r); c.fill();
  c.beginPath(); c.moveTo(x - r * .7, y); c.quadraticCurveTo(x, y, x, y + r * .16); c.quadraticCurveTo(x, y, x + r * .7, y); c.quadraticCurveTo(x, y, x, y - r * .16); c.quadraticCurveTo(x, y, x - r * .7, y); c.fill();
  c.restore(); glow(c, x, y, r * 1.6, '#ffffff', .5 * a);
}
function base(c, t, a, gx = .5, gy = .32) {   // near-black tinted by the card's colour, a light breathing behind the art
  const g = c.createLinearGradient(0, 0, 0, SH);
  g.addColorStop(0, tint(a, .36)); g.addColorStop(.55, tint(a, .12)); g.addColorStop(1, '#07080d');
  c.fillStyle = g; c.fillRect(0, 0, SW, SH);
  glow(c, SW * gx, SH * gy, 250 + Math.sin(t * .9) * 24, a, .32);
}
// the dot matrix: a field of dots, each swelling as a ring wave rolls out from (cx, cy); the crest burns white
function dots(c, t, a, { gap = 13, cx = SW / 2, cy = 170, y0 = 0, y1 = SH, k = .1, sp = 2.2, size = 1, alpha = .4, reach = 330 } = {}) {
  const dim = new Path2D(), hot = new Path2D();
  for (let y = y0 + gap / 2; y < y1; y += gap) {
    const fy = clamp((y1 - y) / 140);
    for (let x = gap / 2; x < SW; x += gap) {
      const d = Math.hypot(x - cx, y - cy), f = clamp(1 - d / reach) * fy;
      if (f <= .02) continue;
      const w = .5 + .5 * Math.sin(d * k - t * sp), r = (.35 + 1.35 * w * w) * size * (.3 + .7 * f), p = w > .93 && f > .35 ? hot : dim;
      p.moveTo(x + r, y); p.arc(x, y, r, 0, TAU);
    }
  }
  c.fillStyle = rgba(a, alpha); c.fill(dim);
  c.fillStyle = `rgba(255,255,255,${Math.min(.8, alpha * 1.4)})`; c.fill(hot);
}
function motes(c, t, seed, n, top = 0, bot = 360, col = '#ffffff') {   // dust drifting up through the light
  const R = rnd(seed);
  for (let i = 0; i < n; i++) {
    const x = R() * SW, sp = 6 + R() * 14, y = top + mod(R() * (bot - top) - t * sp, bot - top), tw = .5 + .5 * Math.sin(t * (1 + R() * 2) + R() * 9);
    c.fillStyle = rgba(col, .36 * tw * clamp((y - top) / 40)); c.beginPath(); c.arc(x + Math.sin(t * .6 + i) * 4, y, .5 + R() * 1.4, 0, TAU); c.fill();
  }
}
// the liquid-glass case over everything: a bezel with its own light, a domed gloss, an iridescent sheen, glints riding the rim
function glass(c, t, a, L) {
  const on = L ? L.on : 0, lx = mix(.5 + Math.sin(t * .45) * .38, L ? L.u : .5, on), ly = mix(.3 + Math.cos(t * .33) * .22, L ? L.v : .3, on);
  const B = 11, IR = RAD - B;
  c.save();
  c.beginPath(); c.roundRect(0, 0, SW, SH, RAD); c.roundRect(B, B, SW - B * 2, SH - B * 2, IR); c.clip('evenodd');   // just the rim
  c.fillStyle = 'rgba(12,14,22,.5)'; c.fillRect(0, 0, SW, SH);
  const bz = c.createLinearGradient(SW * lx - 260, SH * ly - 260, SW * lx + 260, SH * ly + 260);
  bz.addColorStop(0, 'rgba(255,255,255,.4)'); bz.addColorStop(.35, rgba(a, .24)); bz.addColorStop(.7, 'rgba(255,255,255,.07)'); bz.addColorStop(1, 'rgba(255,255,255,.2)');
  c.fillStyle = bz; c.fillRect(0, 0, SW, SH);
  glow(c, SW * lx, SH * ly, 220, '#ffffff', .4);
  c.restore();
  const rim = c.createLinearGradient(0, 0, SW, SH); rim.addColorStop(0, 'rgba(255,255,255,.9)'); rim.addColorStop(.5, 'rgba(255,255,255,.22)'); rim.addColorStop(1, 'rgba(255,255,255,.6)');
  c.lineWidth = 1.4; c.strokeStyle = rim; c.beginPath(); c.roundRect(.7, .7, SW - 1.4, SH - 1.4, RAD); c.stroke();
  c.strokeStyle = 'rgba(0,0,0,.45)'; c.lineWidth = 2; c.beginPath(); c.roundRect(B, B, SW - B * 2, SH - B * 2, IR); c.stroke();
  c.strokeStyle = 'rgba(255,255,255,.26)'; c.lineWidth = 1; c.beginPath(); c.roundRect(B + 1.5, B + 1.5, SW - B * 2 - 3, SH - B * 2 - 3, IR - 1); c.stroke();
  c.save(); c.beginPath(); c.roundRect(B, B, SW - B * 2, SH - B * 2, IR); c.clip();
  const dome = c.createLinearGradient(0, B, 0, SH * .42); dome.addColorStop(0, 'rgba(255,255,255,.15)'); dome.addColorStop(1, 'rgba(255,255,255,0)');
  c.fillStyle = dome; c.beginPath(); c.ellipse(SW * .38, -SH * .12, SW * .95, SH * .5, -.12, 0, TAU); c.fill();
  c.globalCompositeOperation = 'screen';
  const p = ((t * .22 + (lx - .5) * .6 * on) % 1.7) - .35, sx = p * (SW + SH);
  const sg = c.createLinearGradient(sx - 150, sx * .3 - 260, sx + 150, sx * .3 + 260);
  sg.addColorStop(0, 'rgba(0,0,0,0)'); sg.addColorStop(.42, 'rgba(120,200,255,.06)'); sg.addColorStop(.48, 'rgba(255,255,255,.2)');
  sg.addColorStop(.53, 'rgba(255,170,230,.11)'); sg.addColorStop(.58, 'rgba(255,230,140,.07)'); sg.addColorStop(1, 'rgba(0,0,0,0)');
  c.fillStyle = sg; c.fillRect(0, 0, SW, SH);
  glow(c, SW * lx, SH * ly, 200, '#ffffff', .1 + .1 * on);
  c.restore();
  for (let g = 0; g < 2; g++) {   // caustics riding the rim
    const d = ((t * .12 + g * .5) % 1) * 2 * (SW + SH);
    let gx, gy;
    if (d < SW) { gx = d; gy = B / 2; } else if (d < SW + SH) { gx = SW - B / 2; gy = d - SW; } else if (d < 2 * SW + SH) { gx = SW - (d - SW - SH); gy = SH - B / 2; } else { gx = B / 2; gy = SH - (d - 2 * SW - SH); }
    glint(c, clamp(gx, B, SW - B), clamp(gy, B, SH - B), 8, .8);
  }
}

/* ── Drawing: his drawings, one after another, on a manga page. Halftone dots ripple out from the frame,
   focus lines flicker round it, two strokes of paint get swept on behind and splats pop; the drawing itself
   is sketched in graphite with the pencil riding the edge, then the colour washes in ── */
const IMG = {};
// in scenes.worker.js there's no Image: the file comes in as an ImageBitmap that stands in for it once it's decoded
const bitmap = src => {
  fetch(src).then(r => r.blob()).then(createImageBitmap)
    .then(b => { IMG[src] = Object.assign(b, { complete: true, naturalWidth: b.width, naturalHeight: b.height }); }, () => {});
  return { complete: false, naturalWidth: 0, naturalHeight: 0 };
};
const img = src => IMG[src] ||= typeof Image === 'undefined' ? bitmap(src) : Object.assign(new Image(), { src, decoding: 'async' });
function pencil(c, x, y, a, t) {
  c.save(); c.translate(x + Math.sin(t * 40) * .6, y + Math.cos(t * 33) * .5); c.rotate(-.75);
  c.shadowColor = 'rgba(0,0,0,.4)'; c.shadowBlur = 12; c.shadowOffsetY = 10;
  c.fillStyle = a; c.fillRect(16, -6, 70, 12);
  c.shadowColor = 'transparent';
  c.fillStyle = 'rgba(255,255,255,.28)'; c.fillRect(16, -6, 70, 4);
  c.fillStyle = '#e9cfa3'; c.beginPath(); c.moveTo(0, 0); c.lineTo(16, -6); c.lineTo(16, 6); c.closePath(); c.fill();
  c.fillStyle = '#2b2d36'; c.beginPath(); c.moveTo(0, 0); c.lineTo(5, -2); c.lineTo(5, 2); c.closePath(); c.fill();
  c.fillStyle = '#c8ccd6'; c.fillRect(86, -6.5, 9, 13);
  c.fillStyle = '#ff9aa8'; c.beginPath(); c.roundRect(95, -6, 10, 12, [0, 4, 4, 0]); c.fill();
  c.restore();
}
function focus(c, t, cx, cy) {   // manga focus lines: thin wedges aimed at the frame, re-inked eight times a second
  const R = rnd(41), F = rnd(Math.floor(t * 8) * 13 + 1);
  c.fillStyle = 'rgba(255,255,255,.08)'; c.beginPath();
  for (let i = 0; i < 70; i++) {
    const q = R() * TAU + t * .03, w = .004 + R() * .011, r0 = 168 + F() * 70;
    c.moveTo(cx + Math.cos(q) * r0, cy + Math.sin(q) * r0 * .8);
    c.lineTo(cx + Math.cos(q - w) * 460, cy + Math.sin(q - w) * 460);
    c.lineTo(cx + Math.cos(q + w) * 460, cy + Math.sin(q + w) * 460); c.closePath();
  }
  c.fill();
}
function brush(c, P, w, col, rev) {   // a stroke of paint swept on along a curve, bristles showing
  if (rev <= 0) return;
  c.save(); c.lineCap = 'round'; c.setLineDash([640 * outC(rev), 2000]);
  const path = () => { c.beginPath(); c.moveTo(...P[0]); c.bezierCurveTo(...P[1], ...P[2], ...P[3]); };
  c.lineWidth = w; c.strokeStyle = rgba(col, .5); path(); c.stroke();
  [[-.3, .35], [0, .2], [.32, .3]].forEach(([o, al]) => { c.save(); c.translate(0, o * w); c.lineWidth = w * .22; c.strokeStyle = rgba(col, al); path(); c.stroke(); c.restore(); });
  c.translate(0, -w * .38); c.lineWidth = 1.5; c.strokeStyle = 'rgba(255,255,255,.35)'; path(); c.stroke();
  c.restore();
}
function tape(c, x, y, rot, col) {   // a strip of washi tape, torn ends
  c.save(); c.translate(x, y); c.rotate(rot);
  c.fillStyle = rgba(col, .62); c.beginPath(); c.moveTo(-27, -8);
  for (let i = 0; i <= 4; i++) c.lineTo(27 + (i % 2 ? 2.5 : 0), -8 + i * 4);
  for (let i = 0; i <= 4; i++) c.lineTo(-27 - (i % 2 ? 2.5 : 0), 8 - i * 4);
  c.fill();
  c.fillStyle = 'rgba(255,255,255,.22)'; for (let i = -20; i < 24; i += 8) c.fillRect(i, -8, 3, 16);
  c.restore();
}
export const GALLERY_T = 6.5;   // seconds per drawing
function drawing(c, t, a) {
  base(c, t, a, .5, .3);
  const n = DRAWINGS.length, i = Math.floor(t / GALLERY_T) % n, p = t % GALLERY_T, d = DRAWINGS[i], im = img(d.src);
  img(DRAWINGS[(i + 1) % n].src);   // the next one loads while this one shows
  const inn = ease(clamp(p / .6)), out = ease(clamp((p - (GALLERY_T - .6)) / .6)), vis = Math.min(inn, 1 - out), col2 = PAINT[i % PAINT.length];
  dots(c, t, a, { gap: 11, cy: 168, alpha: .36, k: .09 });   // screentone
  focus(c, t, 190, 168);
  // behind the frame: two sweeps of paint and the splats, new for every drawing
  c.globalAlpha = 1 - out;
  brush(c, [[-30, 318], [90, 250], [250, 30], [410, 70]], 30, a, clamp((p - .1) / 1.1));
  brush(c, [[-20, 72], [120, 140], [260, 300], [400, 246]], 20, col2, clamp((p - .5) / 1.2));
  const R = rnd(i * 97 + 5);
  for (let k = 0; k < 8; k++) {
    const x = 26 + R() * 328, y = 50 + R() * 250, r = 3 + R() * 8, pop = outC(clamp((p - .3 - k * .14) / .3)), cc = k % 2 ? a : PAINT[(i + k) % PAINT.length];
    if (pop <= 0) continue;
    c.fillStyle = rgba(cc, .85); c.beginPath(); c.arc(x, y, r * pop, 0, TAU); c.fill();
    c.beginPath(); c.arc(x + r * 1.7 * pop, y - r * .9 * pop, r * .3 * pop, 0, TAU); c.arc(x - r * 1.3 * pop, y + r * 1.2 * pop, r * .22 * pop, 0, TAU); c.fill();
  }
  c.globalAlpha = 1;
  // three sparkles orbiting the frame: the far side of the orbit passes behind it
  const orbit = front => { for (let k = 0; k < 3; k++) { const q = t * .5 + k * TAU / 3; if ((Math.sin(q) > 0) === front) glint(c, 190 + Math.cos(q) * 172, 168 + Math.sin(q) * 132, 6 + 2 * Math.sin(t * 3 + k), .45 + .45 * Math.abs(Math.sin(q))); } };
  orbit(false);
  // the frame: fit in the space above the words, a little crooked, sliding in and out
  const box = { w: 290, h: 236 }, r = im.naturalWidth ? im.naturalWidth / im.naturalHeight : 1;
  const w = r > box.w / box.h ? box.w : box.h * r, h = w / r;
  c.save();
  c.translate(190 + (1 - inn) * 120 - out * 140, 168 + (1 - inn) * 10); c.rotate((i % 2 ? 2.2 : -2.2) * Math.PI / 180 * (1 - out) + (1 - inn) * .12 - out * .1);
  c.globalAlpha = vis;
  const zoom = 1 + .035 * clamp((p - 3) / 3);   // a slow push-in while it rests
  c.shadowColor = 'rgba(0,0,0,.55)'; c.shadowBlur = 34; c.shadowOffsetY = 16;
  c.fillStyle = '#f7f3ea'; c.beginPath(); c.roundRect(-w / 2 - 10, -h / 2 - 10, w + 20, h + 20, 4); c.fill();
  c.shadowColor = 'transparent';
  if (im.complete && im.naturalWidth) {
    c.save(); c.beginPath(); c.rect(-w / 2, -h / 2, w, h); c.clip();
    const sk = clamp((p - .45) / 2.1), col = ease(clamp((p - 2.55) / 1.1)), dw = w * zoom, dh = h * zoom;
    if (col < 1) {   // graphite first, wiped on from the left…
      c.save(); c.beginPath(); c.rect(-w / 2, -h / 2, w * sk, h); c.clip();
      c.filter = 'grayscale(1) contrast(1.35) brightness(1.08)'; c.drawImage(im, -dw / 2, -dh / 2, dw, dh); c.filter = 'none';
      c.restore();
    }
    if (col > 0) { c.globalAlpha = vis * col; c.drawImage(im, -dw / 2, -dh / 2, dw, dh); c.globalAlpha = vis; }   // …then the colour washes in
    c.restore();
    if (sk > 0 && sk < 1) pencil(c, -w / 2 + w * sk, Math.sin(t * 9) * h * .36, a, t);
  }
  tape(c, -w / 2 - 4, -h / 2 - 4, -.72, col2);
  tape(c, w / 2 + 4, h / 2 + 4, -.72, a);
  c.restore();
  orbit(true);
}

/* ── real pictures, filling the card (cover-fit), with a slow push-in so they're never quite still ── */
const VID = {};
const video = src => VID[src] ||= Object.assign(document.createElement('video'), { src, muted: true, loop: true, playsInline: true, preload: 'auto' });
export const pauseMedia = () => { for (const v of Object.values(VID)) v.pause(); };   // deck.js: when the deck leaves the screen or the top card changes
function fill(c, el, ew, eh, { zoom = 1, fx = .5, fy = .5, h = SH } = {}) {
  if (!ew || !eh) return;
  const k = Math.max(SW / ew, h / eh) * zoom, w = ew * k, hh = eh * k;
  c.drawImage(el, (SW - w) * fx, (h - hh) * fy, w, hh);
}
const photo = (c, src, o) => { const im = img(src); if (im.complete && im.naturalWidth) fill(c, im, im.naturalWidth, im.naturalHeight, o); };

/* ── Reading: the books he's read, their real covers (books/, from Open Library) standing face-out on a shelf,
   gliding past; the one in the middle slides up out of the row ── */
const COVER_W = 82, COVER_GAP = 12, SHELF_W = BOOKS.length * (COVER_W + COVER_GAP);
function cover(c, b, x, base, lift, a) {
  const im = img(b.cover), w = COVER_W, h = Math.min(150, w * (im.naturalWidth ? im.naturalHeight / im.naturalWidth : 1.5)), y = base - h - lift;
  if (lift > 1) glow(c, x + w / 2, y + h * .45, h * .8, a, .55 * lift / 26);
  c.save();
  c.shadowColor = 'rgba(0,0,0,.5)'; c.shadowBlur = 14; c.shadowOffsetY = 6;
  c.fillStyle = '#1b1d26'; c.fillRect(x, y, w, h); c.shadowColor = 'transparent';
  if (im.complete && im.naturalWidth) c.drawImage(im, x, y, w, h);
  const g = c.createLinearGradient(x, y, x + w, y + h);   // the lamp's light across it
  g.addColorStop(0, 'rgba(255,255,255,.16)'); g.addColorStop(.4, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(0,0,0,.25)');
  c.fillStyle = g; c.fillRect(x, y, w, h);
  c.fillStyle = 'rgba(0,0,0,.35)'; c.fillRect(x, y, 3, h);   // the hinge of the cover
  c.restore();
  return h;
}
function reading(c, t, a) {
  base(c, t, a, .5, .22);
  dots(c, t, a, { gap: 12, cy: 150, y1: 262, alpha: .3, reach: 300 });   // the wallpaper
  const cone = c.createRadialGradient(190, -40, 10, 190, -40, 380);   // a reading lamp somewhere above
  cone.addColorStop(0, 'rgba(255,214,150,.34)'); cone.addColorStop(1, 'rgba(255,214,150,0)');
  c.fillStyle = cone; c.fillRect(0, 0, SW, SH);
  motes(c, t, 9, 26, 0, 300, '#ffe2b0');
  const base_ = 262, off = t * 16, step = COVER_W + COVER_GAP;
  c.fillStyle = 'rgba(0,0,0,.3)'; c.fillRect(0, base_ - 186, SW, 186);   // the shelf's back, in shadow
  let pick = null, best = 1e9, pickH = 120;
  const placed = BOOKS.map((b, i) => { const x = mod(i * step - off, SHELF_W) - (SHELF_W - SW) / 2, d = Math.abs(x + COVER_W / 2 - SW / 2); if (d < best) { best = d; pick = b; } return { b, x, d }; });
  for (const { b, x, d } of placed) {
    if (x > SW + 10 || x + COVER_W < -10) continue;
    const h = cover(c, b, x, base_, 26 * ease(clamp(1 - d / 40)), a);
    if (b === pick) pickH = h;
  }
  // the plank: wood, its grain sliding with the books
  const plank = c.createLinearGradient(0, base_, 0, base_ + 16); plank.addColorStop(0, '#7a5539'); plank.addColorStop(1, '#3b271a');
  c.fillStyle = plank; c.fillRect(0, base_, SW, 14);
  c.strokeStyle = 'rgba(0,0,0,.2)'; c.lineWidth = .8; c.beginPath();
  for (let i = 0; i < 4; i++) for (let x = 0; x <= SW; x += 6) { const yy = base_ + 3 + i * 3 + Math.sin((x + off) * .035 + i * 1.7) * .9; x ? c.lineTo(x, yy) : c.moveTo(x, yy); }
  c.stroke();
  c.fillStyle = 'rgba(255,255,255,.22)'; c.fillRect(0, base_, SW, 1.5);
  c.fillStyle = 'rgba(0,0,0,.38)'; c.fillRect(0, base_ + 14, SW, 6);
  // the book that's out: sparkles at its corners, its full title and who wrote it
  const k = ease(clamp(1 - best / 30)), px = SW / 2 - COVER_W / 2, py = base_ - pickH - 26;
  glint(c, px - 4, py + 10, 6 + 2 * Math.sin(t * 4), k * (.55 + .4 * Math.sin(t * 3)));
  glint(c, px + COVER_W + 5, py + 34, 4.5, k * (.55 + .4 * Math.sin(t * 3 + 2)));
  c.globalAlpha = k; c.textAlign = 'center';
  c.fillStyle = '#fff'; c.font = `600 16px ${SERIF}`; c.fillText(pick.title, 190, 306);
  c.fillStyle = rgba(a, .95); c.font = `600 9.5px ${MONO}`; c.letterSpacing = '1.5px'; c.fillText(pick.by.toUpperCase(), 190, 324); c.letterSpacing = '0px';
  c.textAlign = 'left'; c.globalAlpha = 1;
}

/* ── Making things: a developer grinding at a desk late at night, building something (media/dev.mp4, Pexels, portrait) ── */
const DEV = new URL('./media/dev.mp4', import.meta.url).href;
// the clip (3.3 MB) starts loading once the deck is a few screens away (deck.js), not with the page. The still drawn
// at mount never had a frame of it anyway (nothing has loaded that early); by the time its card comes up, it has.
let warm = false;
export const warmMedia = () => { if (!warm) { warm = true; video(DEV); } };
function making(c, t, a) {
  base(c, t, a, .5, .3);
  if (warm) {
    const v = video(DEV);
    if (v.paused) v.play().catch(() => {});
    if (v.readyState >= 2) fill(c, v, v.videoWidth, v.videoHeight, { zoom: 1.04 + .02 * Math.sin(t * .2) });
  }
  c.save(); c.globalCompositeOperation = 'soft-light'; c.fillStyle = rgba(a, .22); c.fillRect(0, 0, SW, SH); c.restore();   // a breath of the card's teal
}

/* ── Public speaking: a real stage mic under the lights (media/mic.jpg, Pexels), the spot breathing ── */
const MIC = new URL('./media/mic.jpg', import.meta.url).href;
function speaking(c, t, a) {
  base(c, t, a, .5, .3);
  photo(c, MIC, { zoom: 1.13 + .025 * Math.sin(t * .4), fy: .95 });   // mic head sits ~63% down the photo: keep it above the title
  c.save(); c.globalCompositeOperation = 'screen';
  glow(c, 220, 40, 190, '#ffd9a8', .22 + .1 * Math.sin(t * 1.3) + .05 * Math.sin(t * 7.1));   // the spot
  c.restore();
  motes(c, t, 21, 22, 0, 330, '#ffe9c9');
}

/* ── Leading hackathon teams: 3am. A real night outside (media/night.jpg, Pexels), the countdown on a dot-matrix display ── */
const G5 = {   // a 5×7 dot font, just the digits and the colon
  0: ['01110', '10001', '10011', '10101', '11001', '10001', '01110'], 1: ['00100', '01100', '00100', '00100', '00100', '00100', '01110'],
  2: ['01110', '10001', '00001', '00010', '00100', '01000', '11111'], 3: ['11111', '00010', '00100', '00010', '00001', '10001', '01110'],
  4: ['00010', '00110', '01010', '10010', '11111', '00010', '00010'], 5: ['11111', '10000', '11110', '00001', '00001', '10001', '01110'],
  6: ['00110', '01000', '10000', '11110', '10001', '10001', '01110'], 7: ['11111', '00001', '00010', '00100', '01000', '01000', '01000'],
  8: ['01110', '10001', '10001', '01110', '10001', '10001', '01110'], 9: ['01110', '10001', '10001', '01111', '00001', '00010', '01100'],
  ':': ['0', '0', '1', '0', '1', '0', '0'], ' ': ['0', '0', '0', '0', '0', '0', '0'],
};
function ledText(c, s, x, y, p, a) {
  const lit = new Path2D(), dim = new Path2D();
  for (const ch of s) {
    const g = G5[ch];
    for (let r = 0; r < 7; r++) for (let q = 0; q < g[r].length; q++) {
      const on = g[r][q] === '1', P = on ? lit : dim, rr = p * (on ? .36 : .2), X = x + q * p, Y = y + r * p;
      P.moveTo(X + rr, Y); P.arc(X, Y, rr, 0, TAU);
    }
    x += (g[0].length + 1) * p;
  }
  c.fillStyle = 'rgba(255,255,255,.09)'; c.fill(dim);
  c.lineWidth = p * .5; c.strokeStyle = rgba(a, .45); c.stroke(lit);
  c.fillStyle = '#fff'; c.fill(lit);
}
// the 3D laptop floats over this (deck.js puts the floating laptop from 09-resume/laptop.js in a layer of the card)
const NIGHT = new URL('./media/night.jpg', import.meta.url).href;
function hacking(c, t, a) {
  base(c, t, a, .5, .4);
  photo(c, NIGHT, { zoom: 1.08, fx: .5 + .04 * Math.sin(t * .05), fy: .7 });
  c.fillStyle = 'rgba(6,8,14,.35)'; c.fillRect(0, 0, SW, SH);   // night down a little, so the screen's light reads
  // the countdown, on a dot-matrix display
  const left = 8049 - Math.floor(t % 8049), p2 = v => String(v).padStart(2, '0'), col = t % 1 < .5 ? ':' : ' ';
  glow(c, 120, 96, 120, a, .22);
  ledText(c, `${p2(Math.floor(left / 3600))}${col}${p2(Math.floor(left / 60) % 60)}${col}${p2(left % 60)}`, 32, 82, 4.6, a);
  c.fillStyle = rgba(a, .95); c.font = `600 10px ${MONO}`; c.letterSpacing = '2px'; c.fillText('LEFT TO SUBMIT', 30, 130); c.letterSpacing = '0px';
  glow(c, 190, 235, 170, a, .3);   // the laptop's glow on the table
}


const SCENES = { pencil: drawing, book: reading, gears: making, mic: speaking, flag: hacking };

// one frame of a card: its scene, the glass over it (s: canvas px per drawing unit). Here or in scenes.worker.js.
export const FONTS = [`600 16px "Fraunces"`, `600 10px "Geist Mono"`];
export function paint(c, s, art, accent, t, light) {
  c.setTransform(s, 0, 0, s, 0, 0); c.clearRect(0, 0, SW, SH);
  c.save(); c.beginPath(); c.roundRect(0, 0, SW, SH, RAD); c.clip();
  c.save(); SCENES[art](c, t, accent); c.restore();
  glass(c, t, accent, light);
  c.restore();
}

// The scenes are drawn by a worker, onto canvases handed over to it (transferControlToOffscreen): on a phone they were
// the biggest piece of main-thread work left on the page. The video card stays here (a worker has no <video>), and so
// does everything where the worker can't: no OffscreenCanvas, or the fonts won't load there (it says ready: false).
let W, ids = 0;
const SWAP = new Set();   // each remote scene's way back to drawing here, onto a fresh canvas
function worker() {
  if (W !== undefined) return W;
  const href = document.querySelector('link[href*="fonts.googleapis.com/css2"]')?.href;
  // not on Apple's WebKit (Safari, and every browser on an iPhone): handing page canvases to a worker there took the whole
  // page down on an iPhone as the About cards came near
  if (!href || !HTMLCanvasElement.prototype.transferControlToOffscreen || navigator.vendor === 'Apple Computer, Inc.') return W = null;
  W = new Worker(new URL('./scenes.worker.js', import.meta.url), { type: 'module' });
  const fail = () => { W?.terminate(); W = null; SWAP.forEach(f => f()); SWAP.clear(); };
  W.onmessage = ({ data }) => { if (!data.ready) fail(); };
  W.onerror = fail;
  W.postMessage({ init: { href } });
  return W;
}

// k: how many CSS px one drawing unit takes on screen (the card's width / SW), so a big card stays sharp
export function makeScene(art, accent, k = 1) {
  const id = ++ids, scene = { canvas: document.createElement('canvas') };
  let s = 1, K = k, lastT = 3.6, lastL = null, c = null, w = art !== 'gears' && worker();
  const draw = (t, light = null) => {
    lastT = t; lastL = light;
    if (c) paint(c, s, art, accent, t, light);
    else w.postMessage({ draw: { id, t, light: light && { u: light.u, v: light.v, on: light.on } } });
  };
  const size = k => {
    K = k; s = Math.min(2, devicePixelRatio || 1) * k;
    const width = Math.round(SW * s), height = Math.round(SH * s);
    if (c) { scene.canvas.width = width; scene.canvas.height = height; } else w.postMessage({ size: { id, s, width, height } });
    draw(lastT, lastL);
  };
  if (w) {
    const off = scene.canvas.transferControlToOffscreen();
    w.postMessage({ add: { id, canvas: off, art, accent } }, [off]);
    SWAP.add(() => {
      const fresh = document.createElement('canvas');
      scene.canvas.replaceWith(fresh); scene.canvas = fresh; c = fresh.getContext('2d'); size(K);
    });
  } else c = scene.canvas.getContext('2d');
  size(k);
  return Object.assign(scene, { draw, size });
}
