/* ═════════════════════════════════════════════════════════════
   06 · Achievement cards (v3): heavy living art, sealed in a liquid-glass case.
   Every card is a canvas redrawn each frame, in four layers:
     art     several moving systems per card (orbits, particles, sweeps, counters)
     words   the organisation's official logo on a glass pill · the figure (Fraunces) · title and line (Geist)
     glass   the case over everything: a lit bezel, a glossy dome, an iridescent sheen that sweeps across,
             corner glints, and a highlight that follows the light (the cursor, or a slow drift on its own)
   CARDS · makeCard(card, i) → { canvas, draw(t, light?) } · loadLogos() · FONTS
   light = { x, y } in 0…1 over the card, or null (it drifts)
   ═════════════════════════════════════════════════════════════ */

export const CW = 512, CH = 724, SCALE = 1.5, RAD = 34;

export const CARDS = [
  { id: 'icpc', big: 'ICPC', title: '2026 Regionalist', line: 'International Collegiate Programming Contest',
    c: '#5b82ff', logo: { src: '_src/icpc-logo-199x64.png', ink: '#1b2340' }, art: balloons },   // icpc.global's mark is white (for its dark header): printed navy on the light pill
  { id: 'hackerrank', big: '6★', title: 'Problem Solving', line: 'Gold badge, the highest tier',
    c: '#35c47f', logo: { src: '_src/HackerRank_Icon-1000px.png', tile: true, text: 'HackerRank' }, art: badge },
  { id: 'codeforces', big: '1427', title: 'Specialist', line: 'Peak rating on Codeforces',
    c: '#2fcfb4', logo: { src: '_src/codeforces-icon-180.png', text: 'Codeforces', bars: true }, art: chart },
  { id: 'problems', big: '1,000+', title: 'Problems solved', line: 'And counting',
    c: '#7d70ff', logo: { text: 'Practice', code: true }, art: wall },
  { id: 'cgpa', big: '9.28', title: 'CGPA', line: 'B.E. Information Technology',
    c: '#ff8a4c', logo: { src: '_src/ait-pune-logo.gif', crop: .8, text: 'Army Institute of Technology', crest: true }, art: gauge },
  { id: 'codechef', big: '3★', title: 'CodeChef', line: '3-star rated coder',
    c: '#d8a35c', logo: { src: '_src/codechef-cc-logo-mobile-1.svg', text: 'CodeChef' }, art: stars },
  { id: 'flipkart', big: 'GRiD', title: 'Semi-finalist', line: 'Flipkart GRiD 8.0',
    c: '#f2c94c', logo: { src: '_src/Flipkart_logo__2026_.svg', text: 'GRiD 8.0' }, art: tiles },
  { id: 'barclays', big: 'Finalist', title: 'Barclays Hack-O-Hire', line: 'National finals',
    c: '#1fb6ef', logo: { src: '_src/Barclays-Logo.svg', text: 'Hack-O-Hire' }, art: skyline },
];

/* ── helpers ── */
const TAU = Math.PI * 2;
// a canvas here, an OffscreenCanvas in the worker that draws the ring's cards (cards.worker.js)
const canvasOf = (w, h) => typeof document === 'undefined' ? new OffscreenCanvas(w, h) : Object.assign(document.createElement('canvas'), { width: w, height: h });
const rnd = s => () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
const rr = (c, x, y, w, h, r) => { c.beginPath(); c.roundRect(x, y, w, h, r); };
const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const rgba = (h, a) => `rgba(${hex(h).join(',')},${a})`;
const tint = (h, k, base = [10, 12, 18]) => { const A = hex(h); return `rgb(${A.map((v, i) => Math.round(base[i] + (v - base[i]) * k)).join(',')})`; };
const glow = (c, x, y, r, col, a = 1) => {
  const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, col); g.addColorStop(1, 'rgba(0,0,0,0)');
  c.globalAlpha = a; c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2); c.globalAlpha = 1;
};
const star = (c, x, y, r, k = .46, rot = -Math.PI / 2) => {
  c.beginPath(); for (let i = 0; i < 10; i++) { const a = rot + i * Math.PI / 5, q = i % 2 ? r * k : r; c.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } c.closePath();
};
// a four-point glint
const glint = (c, x, y, r, a = 1) => {
  if (a <= .01) return;
  c.save(); c.globalAlpha = a; c.fillStyle = '#fff';
  c.beginPath(); c.moveTo(x, y - r); c.quadraticCurveTo(x, y, x + r * .22, y); c.quadraticCurveTo(x, y, x, y + r); c.quadraticCurveTo(x, y, x - r * .22, y); c.quadraticCurveTo(x, y, x, y - r); c.fill();
  c.beginPath(); c.moveTo(x - r * .7, y); c.quadraticCurveTo(x, y, x, y + r * .16); c.quadraticCurveTo(x, y, x + r * .7, y); c.quadraticCurveTo(x, y, x, y - r * .16); c.quadraticCurveTo(x, y, x - r * .7, y); c.fill();
  c.restore(); glow(c, x, y, r * 1.4, 'rgba(255,255,255,.6)', a * .6);
};
const ease = x => x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
const outC = x => 1 - Math.pow(1 - x, 3);
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
// drifting motes: a field of points rising (or falling) and wrapping, each twinkling
function motes(c, t, seed, n, col, { sp = 18, y0 = 60, y1 = 470, size = 1.8, up = true } = {}) {
  const R = rnd(seed);
  for (let i = 0; i < n; i++) {
    const x = R() * CW, v = sp * (.5 + R()), ph = R() * 1000, h = y1 - y0;
    const y = up ? y1 - ((t * v + ph) % h) : y0 + ((t * v + ph) % h);
    const tw = .35 + .65 * Math.abs(Math.sin(t * (1 + R() * 2) + ph));
    c.globalAlpha = tw * Math.min(1, (y - y0) / 50, (y1 - y) / 50); c.fillStyle = col;
    c.beginPath(); c.arc(x + Math.sin(t + ph) * 6, y, size * (.6 + R() * .8), 0, TAU); c.fill();
  }
  c.globalAlpha = 1;
}
/* the base every card shares: near-black, tinted by its colour, a breathing light behind the art */
function base(c, t, k, gx = .5, gy = .34) {
  const g = c.createLinearGradient(0, 0, 0, CH);
  g.addColorStop(0, tint(k.c, .22)); g.addColorStop(.55, tint(k.c, .08)); g.addColorStop(1, tint(k.c, .03, [6, 7, 10]));
  c.fillStyle = g; c.fillRect(0, 0, CW, CH);
  glow(c, CW * gx, CH * gy, 300 + Math.sin(t * .9) * 26, rgba(k.c, .24));
}

/* ══ the art (t in seconds) ══ */

// ICPC: balloons (one per solved problem) riding a turning orbit, more drifting up from below,
// a starfield, a shooting star, slowly lit planets
function balloons(c, t, k) {
  base(c, t, k);
  const R0 = rnd(9);
  for (let i = 0; i < 70; i++) { const x = R0() * CW, y = 70 + R0() * 420, ph = R0() * 9; c.globalAlpha = .15 + .6 * Math.abs(Math.sin(t * (.6 + R0()) + ph)); c.fillStyle = '#d6e0ff'; c.fillRect(x, y, 1.6, 1.6); }
  c.globalAlpha = 1;
  const sp = (t % 6) / 1.1;
  if (sp < 1) { const x = 60 + sp * 420, y = 90 + sp * 150; const g = c.createLinearGradient(x - 90, y - 32, x, y); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(255,255,255,.9)'); c.strokeStyle = g; c.lineWidth = 1.8; c.beginPath(); c.moveTo(x - 90, y - 32); c.lineTo(x, y); c.stroke(); glint(c, x, y, 7, 1 - sp); }
  for (const [x, y, r, s] of [[-40, 250, 150, 1], [CW + 30, 560, 190, -1]]) {
    const g = c.createRadialGradient(x - r * .3, y - r * .3, r * .2, x, y, r); g.addColorStop(0, rgba(k.c, .2)); g.addColorStop(1, rgba(k.c, .04));
    c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill();
    const a = t * .25 * s; c.strokeStyle = rgba(k.c, .55); c.lineWidth = 2; c.beginPath(); c.arc(x, y, r, a - .9, a + .7); c.stroke();
  }
  // balloons rising behind
  const COL = ['#e6a046', '#4cbf86', '#d65a98', '#df5a57', '#8f7bff', '#45b8e8'];
  const ball = (x, y, s, col, a = 1, wob = 0) => {
    c.globalAlpha = a;
    c.strokeStyle = 'rgba(230,236,255,.5)'; c.lineWidth = 1;
    c.beginPath(); c.moveTo(x, y + s * 1.12); c.bezierCurveTo(x + 8 + wob * 6, y + s * 1.6, x - 6 - wob * 6, y + s * 2.1, x + 2, y + s * 2.7); c.stroke();
    c.save(); c.translate(x, y); c.rotate(wob * .12); c.scale(1 + wob * .03, 1 - wob * .03);
    const g = c.createRadialGradient(-s * .3, -s * .42, s * .05, 0, 0, s * 1.15);
    g.addColorStop(0, '#fff'); g.addColorStop(.16, col); g.addColorStop(1, tint(col, .4, [8, 8, 14]));
    c.fillStyle = g; c.beginPath(); c.ellipse(0, 0, s * .84, s * 1.04, 0, 0, TAU); c.fill();
    c.fillStyle = 'rgba(255,255,255,.55)'; c.beginPath(); c.ellipse(-s * .32, -s * .5, s * .12, s * .22, -.5, 0, TAU); c.fill();
    c.fillStyle = col; c.beginPath(); c.moveTo(-4, s * 1.12); c.lineTo(4, s * 1.12); c.lineTo(0, s * 1.0); c.fill();
    c.restore(); c.globalAlpha = 1;
  };
  for (let i = 0; i < 6; i++) { const R = rnd(40 + i), x = 40 + R() * (CW - 80), v = 26 + R() * 22, y = 560 - ((t * v + R() * 600) % 620); ball(x + Math.sin(t * 1.2 + i) * 10, y, 13 + R() * 6, COL[i], .45, Math.sin(t * 2 + i)); }
  // the orbit and its riders
  const cx = CW / 2, cy = 300, ax = 205, ay = 58, tilt = -.32 + Math.sin(t * .45) * .08;
  c.save(); c.translate(cx, cy); c.rotate(tilt);
  c.strokeStyle = 'rgba(190,205,255,.4)'; c.lineWidth = 1.2; c.setLineDash([2, 7]); c.lineDashOffset = -t * 30; c.beginPath(); c.ellipse(0, 0, ax, ay, 0, 0, TAU); c.stroke(); c.setLineDash([]);
  for (let i = 0; i < 3; i++) { const a = t * .9 + i * 2.1; glint(c, Math.cos(a) * ax, Math.sin(a) * ay, 5, .9); }
  c.restore();
  const B = COL.slice(0, 5).map((col, i) => { const a = t * .55 + i / 5 * TAU; return { col, a, x: Math.cos(a) * ax, y: Math.sin(a) * ay, z: Math.sin(a) }; }).sort((p, q) => p.z - q.z);
  for (const b of B) {
    const x = cx + b.x * Math.cos(tilt) - b.y * Math.sin(tilt), y0 = cy + b.x * Math.sin(tilt) + b.y * Math.cos(tilt);
    const s = 29 + b.z * 8;
    ball(x, y0 - s * 1.6 + Math.sin(t * 1.6 + b.a) * 5, s, b.col, .6 + b.z * .4, Math.sin(t * 2.2 + b.a));
  }
}

// HackerRank: a glass hexagon badge swinging in 3D under turning rays, six stars orbiting it, sparks rising
function badge(c, t, k) {
  base(c, t, k, .5, .36);
  const cx = CW / 2, cy = 262 + Math.sin(t * 1.1) * 6;
  c.save(); c.translate(cx, cy); c.rotate(t * .12);
  for (let i = 0; i < 14; i++) { c.rotate(TAU / 14); const g = c.createLinearGradient(0, 0, 0, -330); g.addColorStop(0, rgba(k.c, .14)); g.addColorStop(1, rgba(k.c, 0)); c.fillStyle = g; c.beginPath(); c.moveTo(-14, 0); c.lineTo(14, 0); c.lineTo(46, -330); c.lineTo(-46, -330); c.fill(); }
  c.restore();
  motes(c, t, 21, 34, 'rgba(190,255,220,.9)', { sp: 22 });
  // stars on a tilted orbit: the far half behind the badge, the near half in front
  const orbit = front => { for (let i = 0; i < 6; i++) { const a = t * .5 + i * TAU / 6, z = Math.sin(a); if ((z > 0) !== front) continue; const x = cx + Math.cos(a) * 168, y = cy + z * 46 - 8, s = 11 + z * 4; const lit = .5 + .5 * Math.sin(t * 3 + i); glow(c, x, y, 26 + lit * 14, 'rgba(200,255,220,.7)', .3 + lit * .5); star(c, x, y, s, .46, t * 1.5 + i); c.fillStyle = front ? '#ffffff' : '#bfe9d1'; c.fill(); } };
  orbit(false);
  const sw = Math.sin(t * .8) * .55, sx = Math.cos(sw);
  c.save(); c.translate(cx, cy); c.scale(sx, 1);
  const hexP = (r, rot = Math.PI / 6) => { c.beginPath(); for (let i = 0; i < 6; i++) { const a = rot + i * TAU / 6; c.lineTo(Math.cos(a) * r, Math.sin(a) * r); } c.closePath(); };
  glow(c, 0, 0, 190, rgba(k.c, .4));
  hexP(132); const g = c.createLinearGradient(-130, -132, 130, 132); g.addColorStop(0, rgba(k.c, .42)); g.addColorStop(.5, rgba(k.c, .14)); g.addColorStop(1, rgba(k.c, .3));
  c.fillStyle = g; c.fill(); c.strokeStyle = rgba(k.c, .95); c.lineWidth = 2.2; c.stroke();
  // the light sliding across its face as it swings
  c.save(); hexP(132); c.clip(); const hl = sw * 160; const hg = c.createLinearGradient(hl - 60, -140, hl + 60, 140); hg.addColorStop(0, 'rgba(255,255,255,0)'); hg.addColorStop(.5, 'rgba(255,255,255,.28)'); hg.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = hg; c.fillRect(-140, -140, 280, 280); c.restore();
  hexP(112); c.strokeStyle = 'rgba(220,255,235,.3)'; c.lineWidth = 1; c.stroke();
  hexP(52); c.fillStyle = rgba(k.c, .26); c.fill(); c.strokeStyle = rgba(k.c, .9); c.lineWidth = 1.6; c.stroke();
  c.strokeStyle = '#e6fff1'; c.lineWidth = 3.4; c.lineCap = 'round'; c.lineJoin = 'round';
  c.beginPath(); c.moveTo(-12, -13); c.lineTo(-25, 0); c.lineTo(-12, 13); c.moveTo(12, -13); c.lineTo(25, 0); c.lineTo(12, 13); c.moveTo(5, -17); c.lineTo(-5, 17); c.stroke();
  for (const side of [-1, 1]) for (let i = 0; i < 6; i++) {
    const q = .45 + i * .2, lx = -side * Math.sin(q) * 80, ly = Math.cos(q) * 80;
    c.save(); c.translate(lx, ly); c.rotate(side * (-.4 - i * .22)); c.fillStyle = rgba(k.c, .75 + .25 * Math.sin(t * 2 + i)); c.beginPath(); c.ellipse(0, 0, 4, 10, 0, 0, TAU); c.fill(); c.restore();
  }
  const lit = (t * 1.8) % 7.5;
  for (let i = 0; i < 6; i++) { const a = -Math.PI / 2 + i * TAU / 6, x = Math.cos(a) * 88, y = Math.sin(a) * 88, on = Math.max(0, 1 - Math.abs(lit - i - .5) * 1.1); glow(c, x, y, 24 + on * 20, 'rgba(210,255,225,.8)', .2 + on * .8); star(c, x, y, 10 + on * 4); c.fillStyle = on > .3 ? '#fff' : '#c9f3da'; c.fill(); }
  c.restore();
  orbit(true);
}

// Codeforces: a scrolling grid, rank bands, the rating line drawing to the 1427 peak, a burst and rings on arrival
function chart(c, t, k) {
  base(c, t, k, .7, .3);
  const x0 = 46, x1 = CW - 56, y0 = 140, y1 = 420, yR = r => y1 - (r - 950) / (1450 - 950) * (y1 - y0);
  // grid drifting left
  c.strokeStyle = rgba(k.c, .07); c.lineWidth = 1;
  for (let x = -((t * 14) % 34); x < CW; x += 34) { c.beginPath(); c.moveTo(x, 110); c.lineTo(x, 460); c.stroke(); }
  for (let y = 110; y < 460; y += 34) { c.beginPath(); c.moveTo(0, y); c.lineTo(CW, y); c.stroke(); }
  for (const [a, b, col, name] of [[1200, 1400, '#2fbf5a', 'PUPIL'], [1400, 1600, '#2fcfb4', 'SPECIALIST']]) {
    const ya = yR(Math.min(b, 1450)), yb = yR(a); c.fillStyle = rgba(col, .07 + .03 * Math.sin(t * 2)); c.fillRect(0, ya, CW, yb - ya);
    c.fillStyle = rgba(col, .5); c.font = '600 10px "Geist Mono"'; c.save(); c.letterSpacing = '2px'; c.fillText(name, x1 - 70, ya + 14); c.restore();
  }
  const R = [1000, 1095, 1060, 1130, 1190, 1165, 1260, 1245, 1330, 1310, 1427];
  const P = R.map((r, i) => [x0 + i / (R.length - 1) * (x1 - x0), yR(r)]);
  const T = t % 7, p = ease(clamp(T / 3.2)), n = (R.length - 1) * p, j = Math.floor(n), f = n - j, fade = 1 - clamp((T - 6.4) / .6);
  const head = j < R.length - 1 ? [P[j][0] + (P[j + 1][0] - P[j][0]) * f, P[j][1] + (P[j + 1][1] - P[j][1]) * f] : P[j];
  c.globalAlpha = fade;
  for (let i = 0; i <= j; i++) { c.strokeStyle = rgba(k.c, .14); c.beginPath(); c.moveTo(P[i][0], P[i][1]); c.lineTo(P[i][0], y1 + 40); c.stroke(); }
  c.beginPath(); c.moveTo(P[0][0], y1 + 40); for (let i = 0; i <= j; i++) c.lineTo(...P[i]); c.lineTo(...head); c.lineTo(head[0], y1 + 40); c.closePath();
  const g = c.createLinearGradient(0, y0, 0, y1 + 40); g.addColorStop(0, rgba(k.c, .32)); g.addColorStop(1, rgba(k.c, 0)); c.fillStyle = g; c.fill();
  c.shadowColor = rgba(k.c, .9); c.shadowBlur = 14;
  c.beginPath(); for (let i = 0; i <= j; i++) c.lineTo(...P[i]); c.lineTo(...head); c.strokeStyle = rgba(k.c, 1); c.lineWidth = 2.8; c.lineJoin = 'round'; c.stroke();
  c.shadowBlur = 0;
  for (let i = 0; i <= j; i++) { c.fillStyle = '#eafffb'; c.beginPath(); c.arc(...P[i], 3.4, 0, TAU); c.fill(); }
  glow(c, head[0], head[1], 50, rgba(k.c, .8));
  c.fillStyle = '#fff'; c.beginPath(); c.arc(...head, 6, 0, TAU); c.fill();
  // arrival: a burst, rings, the rating ticking up beside the peak
  const at = T - 3.2;
  if (at > 0) {
    for (let r = 0; r < 3; r++) { const q = ((at * .8 + r / 3) % 1); c.strokeStyle = rgba(k.c, .7 * (1 - q)); c.lineWidth = 1.5; c.beginPath(); c.arc(...head, 8 + q * 46, 0, TAU); c.stroke(); }
    const B = clamp(at / 1.2), Rb = rnd(77);
    for (let i = 0; i < 18; i++) { const a = Rb() * TAU, d = outC(B) * (30 + Rb() * 60); glint(c, head[0] + Math.cos(a) * d, head[1] + Math.sin(a) * d, 4 + Rb() * 3, (1 - B) * .9); }
    c.fillStyle = '#eafffb'; c.font = '600 15px "Geist Mono"'; c.textAlign = 'right';
    c.fillText(String(Math.round(1310 + 117 * outC(clamp(at / .8)))), head[0] - 14, head[1] - 14); c.textAlign = 'left';
  }
  c.globalAlpha = 1;
  // the scanline
  const sx = (t * 120) % (CW + 200) - 100; const sg = c.createLinearGradient(sx - 40, 0, sx, 0); sg.addColorStop(0, 'rgba(0,0,0,0)'); sg.addColorStop(1, rgba(k.c, .12)); c.fillStyle = sg; c.fillRect(sx - 40, 110, 40, 350);
}

// 1,000+: submissions dropping into a rising wall, verdicts flipping to Accepted in a wave, a live counter
function wall(c, t, k) {
  base(c, t, k, .62, .36);
  const cols = 18, s = 24, ox = (CW - cols * s) / 2, by = 470, R0 = rnd(4), T = t % 9;
  let done = 0;
  for (let x = 0; x < cols; x++) {
    const h = Math.round(4 + (x / (cols - 1)) * 12 + Math.sin(x * 1.7) * 1.2);
    for (let y = 0; y < h; y++) {
      const n = R0(), arrive = (x * .11 + y * .16) + n * .4, dt = T - arrive;
      if (dt < 0) continue;
      done++;
      const fall = outC(clamp(dt / .45)), yy = by - (y + 1) * s + 3 - (1 - fall) * 260;
      const wave = Math.max(0, Math.sin((x + y) * .35 - T * 3.2)) ** 6;
      const acc = n > .55 || T > 6.2, rare = n > .96 && T < 6.2;
      const tw = Math.sin(t * 2 + n * 30) * .5 + .5;
      let col = acc ? `rgba(${Math.round(60 + tw * 60 + wave * 120)},${Math.round(200 + wave * 55)},${Math.round(180 + wave * 75)},${.45 + tw * .3 + wave * .25})` : `rgba(${80 + n * 30},${90 + n * 40},${180 + n * 50},${.3 + n * .25})`;
      if (rare) col = 'rgba(220,110,225,.8)';
      c.globalAlpha = fall * (1 - clamp((T - 8.4) / .6)); c.fillStyle = col; rr(c, ox + x * s + 3, yy, s - 6, s - 6, 4); c.fill();
      if (wave > .7) glow(c, ox + x * s + s / 2, yy + s / 2 - 3, 18, 'rgba(160,255,230,.5)', wave);
    }
  }
  c.globalAlpha = 1;
  motes(c, t, 31, 24, 'rgba(200,190,255,.8)', { sp: 14 });
  // the counter, ticking
  c.fillStyle = 'rgba(255,255,255,.08)'; rr(c, CW - 196, 92, 160, 30, 15); c.fill();
  c.fillStyle = '#c9fff0'; c.font = '600 13px "Geist Mono"'; c.save(); c.letterSpacing = '1px';
  c.fillText(`AC ${(1000 + Math.min(done, 240) + Math.floor(t * 1.5) % 50).toLocaleString('en-US')}`, CW - 182, 112); c.restore();
  c.fillStyle = '#5cf2c2'; c.beginPath(); c.arc(CW - 50, 107, 4 + Math.sin(t * 6) * 1.2, 0, TAU); c.fill();
}

// CGPA: rings turning, a gauge sweeping to 9.28 with a comet head and sparks, the cap floating, tassel swinging
function gauge(c, t, k) {
  base(c, t, k, .5, .36);
  const cx = CW / 2, cy = 272, R = 150, a0 = Math.PI * .72, span = Math.PI * 1.56, T = t % 7;
  c.lineCap = 'round';
  c.strokeStyle = rgba(k.c, .3); c.lineWidth = 1.2; c.setLineDash([3, 10]); c.lineDashOffset = -t * 24; c.beginPath(); c.arc(cx, cy, R + 34, 0, TAU); c.stroke();
  c.lineDashOffset = t * 16; c.setLineDash([1, 5]); c.beginPath(); c.arc(cx, cy, R - 30, 0, TAU); c.stroke(); c.setLineDash([]);
  c.strokeStyle = 'rgba(255,255,255,.07)'; c.lineWidth = 12; c.beginPath(); c.arc(cx, cy, R, a0, a0 + span); c.stroke();
  const v = .928 * ease(clamp(T / 2.6)) * (1 - clamp((T - 6.5) / .5));
  for (let i = 0; i <= 20; i++) { const q = i / 20, a = a0 + span * q, on = q <= v; c.strokeStyle = on ? rgba(k.c, .9) : 'rgba(255,255,255,.15)'; c.lineWidth = i % 5 ? 1.5 : 2.5; const r1 = R + 16, r2 = R + (i % 5 ? 22 : 28); c.beginPath(); c.moveTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1); c.lineTo(cx + Math.cos(a) * r2, cy + Math.sin(a) * r2); c.stroke(); }
  c.lineWidth = 12;
  for (let i = 0; i < 8; i++) { const q = v - i * .012; if (q <= 0) break; c.strokeStyle = rgba(k.c, .95 - i * .1); c.beginPath(); c.arc(cx, cy, R, a0, a0 + span * q); c.stroke(); }
  const ha = a0 + span * v, hx = cx + Math.cos(ha) * R, hy = cy + Math.sin(ha) * R;
  glow(c, hx, hy, 50, rgba(k.c, 1)); c.fillStyle = '#fff1e4'; c.beginPath(); c.arc(hx, hy, 6, 0, TAU); c.fill();
  const Rs = rnd(19);
  for (let i = 0; i < 14; i++) { const q = (t * 1.3 + Rs()) % 1, a = ha + (Rs() - .5) * .6, d = q * 60; c.globalAlpha = (1 - q) * (v > .02 ? 1 : 0); c.fillStyle = '#ffd3a8'; c.beginPath(); c.arc(hx + Math.cos(a) * d * .4, hy - d, 1.8, 0, TAU); c.fill(); }
  c.globalAlpha = 1;
  // the mortarboard
  c.save(); c.translate(cx, cy - 6 + Math.sin(t * 1.3) * 6); c.rotate(Math.sin(t * .9) * .06);
  glow(c, 0, 0, 120, rgba(k.c, .3));
  c.lineJoin = 'round'; c.lineWidth = 1.8; c.strokeStyle = rgba(k.c, 1); c.fillStyle = 'rgba(20,10,6,.94)';
  c.beginPath(); c.moveTo(-82, 0); c.lineTo(0, -34); c.lineTo(82, 0); c.lineTo(0, 34); c.closePath(); c.fill(); c.stroke();
  c.save(); c.clip(); const sl = ((t * .5) % 1.6 - .3) * 220 - 110; const sg = c.createLinearGradient(sl - 30, 0, sl + 30, 0); sg.addColorStop(0, 'rgba(255,255,255,0)'); sg.addColorStop(.5, 'rgba(255,220,190,.25)'); sg.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = sg; c.fillRect(-90, -40, 180, 80); c.restore();
  c.beginPath(); c.moveTo(-48, 18); c.lineTo(-48, 50); c.quadraticCurveTo(0, 72, 48, 50); c.lineTo(48, 18); c.fill(); c.stroke();
  const sw = Math.sin(t * 2.2) * .22;
  c.lineWidth = 2.4; c.beginPath(); c.moveTo(0, 0); c.lineTo(58, 10); c.stroke();
  c.save(); c.translate(58, 10); c.rotate(sw); c.beginPath(); c.moveTo(0, 0); c.lineTo(0, 44); c.stroke();
  c.fillStyle = rgba(k.c, 1); rr(c, -5, 40, 10, 24, 3); c.fill(); c.restore();
  c.fillStyle = rgba(k.c, 1); c.beginPath(); c.arc(0, 0, 4, 0, TAU); c.fill();
  c.restore();
}

// CodeChef 3★: three stars turning round one another, comets running two orbits, warm wisps rising
function stars(c, t, k) {
  base(c, t, k, .5, .38);
  const cx = CW / 2, cy = 285;
  for (let i = 0; i < 5; i++) {
    c.beginPath();
    for (let y = 470; y > 90; y -= 6) { const q = (470 - y) / 380, x = CW * (.15 + i * .18) + Math.sin(y * .018 + t * 1.4 + i * 1.7) * (8 + q * 30); y === 470 ? c.moveTo(x, y) : c.lineTo(x, y); }
    const g = c.createLinearGradient(0, 470, 0, 90); g.addColorStop(0, 'rgba(255,225,190,0)'); g.addColorStop(.45, 'rgba(255,225,190,.12)'); g.addColorStop(1, 'rgba(255,225,190,0)');
    c.strokeStyle = g; c.lineWidth = 12 - i; c.lineCap = 'round'; c.stroke();
  }
  for (const [ax, ay, rot, sp] of [[220, 70, -.28, .7], [190, 92, .18, -.55]]) {
    c.save(); c.translate(cx, cy); c.rotate(rot + Math.sin(t * .4) * .05);
    c.strokeStyle = rgba(k.c, .4); c.lineWidth = 1.2; c.beginPath(); c.ellipse(0, 0, ax, ay, 0, 0, TAU); c.stroke();
    for (let i = 0; i < 2; i++) {
      const a = t * sp + i * Math.PI;
      for (let j = 0; j < 14; j++) { const b = a - Math.sign(sp) * j * .035; c.globalAlpha = (1 - j / 14) * .8; c.fillStyle = '#ffe3b8'; c.beginPath(); c.arc(Math.cos(b) * ax, Math.sin(b) * ay, 2.6 - j * .15, 0, TAU); c.fill(); }
      c.globalAlpha = 1; glint(c, Math.cos(a) * ax, Math.sin(a) * ay, 6, 1);
    }
    c.restore();
  }
  const S = [0, 1, 2].map(i => { const a = t * .5 + i * TAU / 3 - Math.PI / 2; return { i, x: cx + Math.cos(a) * 92, y: cy + Math.sin(a) * 40, z: Math.sin(a) }; }).sort((p, q) => p.z - q.z);
  for (const s of S) {
    const r = 40 + s.z * 9, tw = .5 + .5 * Math.sin(t * 2.4 + s.i * 2.1), y = s.y - 20 + Math.sin(t * 1.4 + s.i) * 5;
    glow(c, s.x, y, r * 2.6, 'rgba(255,190,90,.55)', .4 + tw * .45);
    c.save(); c.translate(s.x, y); c.scale(Math.cos(Math.sin(t * .9 + s.i) * .6), 1);
    star(c, 0, 0, r, .46, -Math.PI / 2 + Math.sin(t * .7 + s.i) * .15);
    const g = c.createLinearGradient(-r, -r, r, r); g.addColorStop(0, '#fff0c4'); g.addColorStop(.55, '#f0b35a'); g.addColorStop(1, '#a86a26');
    c.fillStyle = g; c.fill(); c.strokeStyle = 'rgba(255,248,225,.7)'; c.lineWidth = 1.3; c.stroke();
    c.restore();
    glint(c, s.x - r * .2, y - r * .5, 8, tw);
  }
  motes(c, t, 61, 30, 'rgba(255,215,160,.9)', { sp: 16 });
}

// Flipkart GRiD 8.0: a tiled floor flowing toward you, a yellow path rising through it in waves, sparks off the lit tiles
function tiles(c, t, k) {
  const g0 = c.createLinearGradient(0, 0, 0, CH); g0.addColorStop(0, '#102656'); g0.addColorStop(.6, '#0a1630'); g0.addColorStop(1, '#070b16');
  c.fillStyle = g0; c.fillRect(0, 0, CW, CH);
  const hz = 118, vx = CW * .56, rows = 15, cols = 15, off = (t * .9) % 1;
  const e = z => hz + Math.pow(clamp(z), 1.7) * (470 - hz);
  const lit = [];
  for (let j = -1; j < rows; j++) {
    const z0 = (j + off) / rows, z1 = (j + 1 + off) / rows, ya = e(z0), yb = e(z1), jj = j - Math.floor(t * .9);
    if (z1 <= 0) continue;
    for (let i = 0; i < cols; i++) {
      const w = z => .25 + clamp(z) * 1.9, xs = z => vx + (i / cols - .5) * CW * w(z), xe = z => vx + ((i + 1) / cols - .5) * CW * w(z);
      const path = Math.abs((i - cols / 2) - Math.sin(jj * .45) * 3.2) < 1.1;
      const wave = Math.max(0, Math.sin(jj * .7 - t * 3)) ** 3;
      const on = path ? .4 + wave * .6 : Math.max(0, Math.sin(i * 1.3 + jj * .9 + t * 1.6)) ** 14 * .6;
      const lift = path ? (yb - ya) * .55 * wave : 0;
      c.beginPath(); c.moveTo(xs(z0) + 1.5, ya + 1.5 - lift); c.lineTo(xe(z0) - 1.5, ya + 1.5 - lift); c.lineTo(xe(z1) - 1.5, yb - 1.5 - lift); c.lineTo(xs(z1) + 1.5, yb - 1.5 - lift); c.closePath();
      c.fillStyle = on > .02 ? `rgba(242,201,76,${(.12 + on * .75) * (.35 + z1 * .65)})` : `rgba(70,110,200,${.07 + z1 * .13})`;
      c.fill();
      if (lift > .5) { c.fillStyle = 'rgba(150,110,20,.55)'; c.fillRect(xs(z1) + 1.5, yb - 1.5 - lift, xe(z1) - xs(z1) - 3, lift); lit.push([(xs(z0) + xe(z1)) / 2, ya - lift, wave]); }
    }
  }
  for (const [x, y, w] of lit) glint(c, x, y - 6 - w * 10, 4 + w * 4, w * .8);
  motes(c, t, 71, 26, 'rgba(255,220,120,.9)', { sp: 30, y0: 120, y1: 470 });
  glow(c, vx, hz + 20, 260 + Math.sin(t * 2) * 30, 'rgba(242,201,76,.18)');
  const f = c.createLinearGradient(0, hz - 20, 0, hz + 60); f.addColorStop(0, '#102656'); f.addColorStop(1, 'rgba(16,38,86,0)');
  c.fillStyle = f; c.fillRect(0, 0, CW, hz + 60);
  // a light sweeping across the floor
  const sx = ((t * .35) % 1.4 - .2) * CW; const sg = c.createLinearGradient(sx - 80, 0, sx + 80, 0); sg.addColorStop(0, 'rgba(255,230,150,0)'); sg.addColorStop(.5, 'rgba(255,230,150,.1)'); sg.addColorStop(1, 'rgba(255,230,150,0)'); c.fillStyle = sg; c.fillRect(0, hz, CW, 360);
}

// Barclays Hack-O-Hire: a night city — searchlights sweeping, traffic streaming below, windows flickering,
// a 24-hour ring ticking over one tower, all of it rippling in the water
function skyline(c, t, k) {
  base(c, t, k, .65, .3);
  const ground = 430, R0 = rnd(5); let x = -10; const B = [];
  while (x < CW + 10) { const w = 26 + R0() * 40, h = 70 + R0() * 210; B.push([x, w, h, R0()]); x += w + 3; }
  const tall = B.reduce((m, b, i) => (b[2] > B[m][2] && b[0] > CW * .45 ? i : m), 0);
  // searchlights
  for (const [bx, sp, ph] of [[CW * .22, .55, 0], [CW * .8, -.4, 2]]) {
    const a = -Math.PI / 2 + Math.sin(t * sp + ph) * .55; c.save(); c.translate(bx, ground - 60); c.rotate(a + Math.PI / 2);
    const g = c.createLinearGradient(0, 0, 0, -460); g.addColorStop(0, rgba(k.c, .28)); g.addColorStop(1, rgba(k.c, 0)); c.fillStyle = g;
    c.beginPath(); c.moveTo(-4, 0); c.lineTo(4, 0); c.lineTo(60, -460); c.lineTo(-60, -460); c.fill(); c.restore();
  }
  // the city goes on its own canvas, so the water can copy it without redrawing it
  const S = c.getTransform().a, Q = ((k._city ||= {})[S] ||= { cv: canvasOf(CW * S, ground * S) }), C = Q.cv;
  const main = c, tick = Math.floor(t * 8), fresh = Q.tick !== tick;   // windows flicker slowly: redraw the city 8× a second, not every frame
  Q.tick = tick; c = C.getContext('2d'); c.setTransform(S, 0, 0, S, 0, 0); if (fresh) c.clearRect(0, 0, CW, ground);
  const city = () => {
    for (const [bx, w, h, n] of B) {
      const g = c.createLinearGradient(0, ground - h, 0, ground); g.addColorStop(0, '#0e2436'); g.addColorStop(1, '#06111c');
      c.fillStyle = g; c.fillRect(bx, ground - h, w, h);
      c.strokeStyle = rgba(k.c, .3); c.lineWidth = 1; c.beginPath(); c.moveTo(bx + .5, ground - h); c.lineTo(bx + .5, ground); c.stroke();
      const R1 = rnd(Math.floor(n * 1e6) + 3);
      for (let wy = ground - h + 10; wy < ground - 8; wy += 13) for (let wx = bx + 5; wx < bx + w - 6; wx += 9) {
        const m = R1(); if (m < .5) continue;
        const on = Math.sin(t * 1.4 + m * 50) > -.3;
        c.fillStyle = on ? rgba(k.c, .5 + (m - .5) * .9) : rgba(k.c, .07); c.fillRect(wx, wy, 3.5, 6);
      }
      if (n > .6) { const bl = Math.sin(t * 4 + n * 20) > .6; c.fillStyle = bl ? '#ff5a5a' : 'rgba(255,90,90,.2)'; c.beginPath(); c.arc(bx + w / 2, ground - h - 4, 2, 0, TAU); c.fill(); }
    }
  };
  if (fresh) city();
  c = main; c.drawImage(C, 0, 0, CW, ground);
  // traffic
  for (let i = 0; i < 9; i++) { const R = rnd(90 + i), dir = i % 2 ? 1 : -1, v = 60 + R() * 70, len = 30 + R() * 40, xx = ((t * v * dir + R() * 900) % 700 + 700) % 700 - 100, y = ground + 6 + (i % 3) * 4; const g = c.createLinearGradient(xx, 0, xx - dir * len, 0); g.addColorStop(0, dir > 0 ? 'rgba(255,240,220,.95)' : 'rgba(255,80,80,.9)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.strokeStyle = g; c.lineWidth = 2; c.beginPath(); c.moveTo(xx, y); c.lineTo(xx - dir * len, y); c.stroke(); }
  // the water: the city, flipped, in rippling slices
  const wl = ground + 18;
  for (let y = 0; y < 150; y += 6) {
    const sy = ground - y - 6; if (sy < 0) break;
    c.save(); c.globalAlpha = .3 * (1 - y / 150);
    c.translate(Math.sin(y * .25 + t * 3) * (1 + y * .03), wl + y + 6); c.scale(1, -1);
    c.drawImage(C, 0, sy * S, CW * S, 6 * S, 0, 0, CW, 6);
    c.restore();
  }
  const wg = c.createLinearGradient(0, ground, 0, ground + 40); wg.addColorStop(0, rgba(k.c, .22)); wg.addColorStop(1, 'rgba(0,0,0,0)');
  c.fillStyle = wg; c.fillRect(0, ground, CW, 40);
  // the ring
  const [bx, bw, bh] = B[tall], rx = bx + bw / 2, ry = 150 + Math.sin(t * 1.2) * 5, r = 60;
  c.strokeStyle = rgba(k.c, .5); c.lineWidth = 1.5; c.setLineDash([3, 5]); c.lineDashOffset = -t * 20; c.beginPath(); c.moveTo(rx, ry + r); c.lineTo(rx, ground - bh); c.stroke(); c.setLineDash([]);
  glow(c, rx, ry, 130, rgba(k.c, .35));
  for (let q = 0; q < 2; q++) { const p = (t * .7 + q / 2) % 1; c.strokeStyle = rgba(k.c, .5 * (1 - p)); c.lineWidth = 1.2; c.beginPath(); c.arc(rx, ry, r + p * 40, 0, TAU); c.stroke(); }
  c.fillStyle = 'rgba(4,20,34,.85)'; c.beginPath(); c.arc(rx, ry, r, 0, TAU); c.fill();
  c.strokeStyle = rgba(k.c, .22); c.lineWidth = 6; c.beginPath(); c.arc(rx, ry, r - 9, 0, TAU); c.stroke();
  const a = (t / 8) % 1;
  c.shadowColor = rgba(k.c, 1); c.shadowBlur = 10; c.strokeStyle = rgba(k.c, 1); c.lineCap = 'round'; c.beginPath(); c.arc(rx, ry, r - 9, -Math.PI / 2, -Math.PI / 2 + a * TAU); c.stroke(); c.shadowBlur = 0;
  c.strokeStyle = rgba(k.c, .9); c.lineWidth = 1.5; c.beginPath(); c.arc(rx, ry, r, 0, TAU); c.stroke();
  c.fillStyle = '#e8f8ff'; c.font = '600 26px "Geist Mono"'; c.textAlign = 'center'; c.textBaseline = 'middle';
  c.fillText(`${String(Math.floor(a * 24)).padStart(2, '0')}h`, rx, ry + 1); c.textAlign = 'left'; c.textBaseline = 'alphabetic';
}

/* ══ logos: official files in logos/ (trimmed to their ink), on a glass pill; stand-ins if a file is missing ══ */
export const LOGO = {};
// every file in logos/_src, as the URL the build serves it from (kept as files, never inlined, so canvases can read them)
const FILES = import.meta.glob('./logos/_src/*', { eager: true, query: '?no-inline', import: 'default' });
// crop: keep the top fraction (drops a motto line) · ink: recolour a one-colour mark
function trim(img, { crop = 1, ink, src = img.src } = {}) {
  const w = img.naturalWidth || 600, h = (img.naturalHeight || 600) * crop, s = Math.min(1, 1200 / w);
  const cv = Object.assign(document.createElement('canvas'), { width: Math.round(w * s), height: Math.round(h * s) });
  // bitmaps: a CPU canvas gives the very same pixels without a GPU readback stall (~35 ms each);
  // SVGs stay on the GPU canvas, whose anti-aliased edges the CPU path doesn't match exactly
  const x = cv.getContext('2d', { willReadFrequently: !/\.svg$/i.test(src) }); x.drawImage(img, 0, 0, w, h, 0, 0, cv.width, cv.height);
  if (ink) { x.globalCompositeOperation = 'source-in'; x.fillStyle = ink; x.fillRect(0, 0, cv.width, cv.height); }
  const d = x.getImageData(0, 0, cv.width, cv.height).data; let x0 = cv.width, y0 = cv.height, x1 = 0, y1 = 0;
  for (let y = 0; y < cv.height; y++) for (let i = 0; i < cv.width; i++) if (d[(y * cv.width + i) * 4 + 3] > 12) { if (i < x0) x0 = i; if (i > x1) x1 = i; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  if (x1 <= x0) return cv;
  const out = Object.assign(document.createElement('canvas'), { width: x1 - x0 + 1, height: y1 - y0 + 1 });
  out.getContext('2d').drawImage(cv, -x0, -y0); return out;
}
export function loadLogos() {
  return Promise.all(CARDS.filter(k => k.logo.src).map(k => new Promise(res => {
    const img = new Image(); img.decoding = 'async';
    img.onload = () => { LOGO[k.id] = k.logo.tile ? img : trim(img, k.logo); res(); };
    img.onerror = () => res();
    const url = FILES['./logos/' + k.logo.src];
    if (!url) return res();   // file missing: the stand-in draws instead
    img.src = url;
  })));
}
function standIn(c, k, x, y, s) {
  const L = k.logo;
  c.save(); c.translate(x, y);
  if (L.code) { c.strokeStyle = '#5b4bd6'; c.lineWidth = s * .12; c.lineCap = 'round'; c.lineJoin = 'round'; c.beginPath(); c.moveTo(s * .32, s * .18); c.lineTo(s * .06, s * .5); c.lineTo(s * .32, s * .82); c.moveTo(s * .68, s * .18); c.lineTo(s * .94, s * .5); c.lineTo(s * .68, s * .82); c.stroke(); }
  else { c.fillStyle = '#8a90a3'; c.beginPath(); c.arc(s / 2, s / 2, s * .4, 0, TAU); c.fill(); }
  c.restore();
}
function chip(c, k, t) {
  const x = 30, y = 30, h = 50, pad = 14, img = LOGO[k.id], L = k.logo;
  c.font = '600 14.5px "Geist"';
  let iw = 0, ih = 0;
  const txt = L.text || '';
  if (img && !L.tile) { ih = img.height / img.width > .5 ? 32 : 28; iw = Math.min(250, img.width * ih / img.height); } else iw = 30;
  c.save(); c.letterSpacing = '1.6px'; const tw = txt ? c.measureText(txt.toUpperCase()).width : 0; c.restore();
  const w = pad * 2 + iw + (txt ? 12 + tw : 0);
  // a glass pill: milky body, bright top lip, a glint running along it
  c.save();
  c.shadowColor = 'rgba(0,0,0,.35)'; c.shadowBlur = 16; c.shadowOffsetY = 6;
  c.fillStyle = 'rgba(246,248,252,.9)'; rr(c, x, y, w, h, h / 2); c.fill();
  c.restore();
  c.save(); rr(c, x, y, w, h, h / 2); c.clip();
  const lip = c.createLinearGradient(0, y, 0, y + h); lip.addColorStop(0, 'rgba(255,255,255,.95)'); lip.addColorStop(.45, 'rgba(255,255,255,0)'); lip.addColorStop(1, 'rgba(200,210,230,.35)');
  c.fillStyle = lip; c.fillRect(x, y, w, h);
  const gx = x + ((t * .25) % 1.6 - .3) * w; const gg = c.createLinearGradient(gx - 30, 0, gx + 30, 0); gg.addColorStop(0, 'rgba(255,255,255,0)'); gg.addColorStop(.5, 'rgba(255,255,255,.75)'); gg.addColorStop(1, 'rgba(255,255,255,0)');
  c.fillStyle = gg; c.fillRect(x, y, w, h);
  c.restore();
  c.strokeStyle = 'rgba(255,255,255,.9)'; c.lineWidth = 1; rr(c, x + .5, y + .5, w - 1, h - 1, h / 2); c.stroke();
  const ix = x + pad, cy = y + h / 2;
  if (img && L.tile) { c.save(); rr(c, ix, cy - 15, 30, 30, 8); c.clip(); c.drawImage(img, ix, cy - 15, 30, 30); c.restore(); }
  else if (img) c.drawImage(img, ix, cy - ih / 2, iw, ih);
  else standIn(c, k, ix, cy - 13, 26);
  if (txt) { c.fillStyle = '#141824'; c.save(); c.letterSpacing = '1.6px'; c.textBaseline = 'middle'; c.fillText(txt.toUpperCase(), ix + iw + 12, cy + 1); c.restore(); }
}

/* the words: the figure in Fraunces with light running through it, Geist for the rest */
function words(c, k, i, n, t) {
  const g = c.createLinearGradient(0, 400, 0, CH); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(.4, 'rgba(4,5,8,.58)'); g.addColorStop(1, 'rgba(4,5,8,.86)');
  c.fillStyle = g; c.fillRect(0, 400, CW, CH - 400);
  chip(c, k, t);
  const big = k.big.length > 6 ? 104 : k.big.length > 4 ? 118 : 138;
  c.font = `600 ${big}px "Fraunces"`;
  c.save(); c.letterSpacing = '-2px';
  const bw = c.measureText(k.big).width, sh = 34 + ((t * .32 + i * .13) % 1.5) * (bw + 120) - 60;
  const bg = c.createLinearGradient(34, 0, 34 + bw, 0);
  const st = (p, col) => bg.addColorStop(clamp((p - 34) / bw), col);
  bg.addColorStop(0, '#ffffff'); st(sh - 50, tint(k.c, .18, [240, 242, 248])); st(sh, '#ffffff'); st(sh + 14, k.c); st(sh + 60, tint(k.c, .18, [240, 242, 248])); bg.addColorStop(1, tint(k.c, .3, [232, 236, 244]));
  c.shadowColor = rgba(k.c, .45); c.shadowBlur = 24;
  c.fillStyle = bg; c.fillText(k.big, 32, 568); c.restore();
  c.fillStyle = '#f4f6fb'; c.font = '600 32px "Geist"'; c.save(); c.letterSpacing = '-.6px'; c.fillText(k.title, 36, 614, CW - 72); c.restore();
  c.fillStyle = 'rgba(232,236,246,.62)'; c.font = '400 17.5px "Geist"'; c.fillText(k.line, 37, 645, CW - 74);
  const lg = c.createLinearGradient(36, 0, CW - 36, 0); lg.addColorStop(0, rgba(k.c, .55)); lg.addColorStop(1, 'rgba(255,255,255,.05)');
  c.strokeStyle = lg; c.lineWidth = 1; c.beginPath(); c.moveTo(36, 668); c.lineTo(CW - 36, 668); c.stroke();
  c.fillStyle = 'rgba(232,236,246,.45)'; c.font = '500 11px "Geist Mono"'; c.save(); c.letterSpacing = '2.6px';
  c.fillText('ACHIEVEMENTS · 06', 37, 694); c.textAlign = 'right'; c.fillText(`${String(i + 1).padStart(2, '0')} / ${String(n).padStart(2, '0')}`, CW - 34, 694); c.restore();
}

/* the liquid-glass case, over everything */
function glass(c, t, k, L) {
  const lx = L ? L.x : .5 + Math.sin(t * .45) * .38, ly = L ? L.y : .3 + Math.cos(t * .33) * .22;
  const B = 13;   // the bezel
  // the bezel: a clear rim with its own light, darker on the inside edge
  c.save();
  rr(c, 0, 0, CW, CH, RAD); c.roundRect(B, B, CW - B * 2, CH - B * 2, RAD - B); c.clip('evenodd');   // one path, two rings: just the rim
  const bz = c.createLinearGradient(CW * lx - 300, CH * ly - 300, CW * lx + 300, CH * ly + 300);
  bz.addColorStop(0, 'rgba(255,255,255,.42)'); bz.addColorStop(.35, rgba(k.c, .2)); bz.addColorStop(.7, 'rgba(255,255,255,.08)'); bz.addColorStop(1, 'rgba(255,255,255,.22)');
  c.fillStyle = 'rgba(14,16,24,.55)'; c.fillRect(0, 0, CW, CH);
  c.fillStyle = bz; c.fillRect(0, 0, CW, CH);
  glow(c, CW * lx, CH * ly, 260, 'rgba(255,255,255,.35)');
  c.restore();
  c.lineWidth = 1.4;
  const rim = c.createLinearGradient(0, 0, CW, CH); rim.addColorStop(0, 'rgba(255,255,255,.9)'); rim.addColorStop(.5, 'rgba(255,255,255,.25)'); rim.addColorStop(1, 'rgba(255,255,255,.6)');
  c.strokeStyle = rim; rr(c, .7, .7, CW - 1.4, CH - 1.4, RAD); c.stroke();
  c.strokeStyle = 'rgba(0,0,0,.45)'; c.lineWidth = 2; rr(c, B, B, CW - B * 2, CH - B * 2, RAD - B); c.stroke();
  c.strokeStyle = 'rgba(255,255,255,.28)'; c.lineWidth = 1; rr(c, B + 1.5, B + 1.5, CW - B * 2 - 3, CH - B * 2 - 3, RAD - B - 1); c.stroke();
  // inside the glass: a domed gloss, an iridescent sheen sweeping across, the light's own highlight
  c.save(); rr(c, B, B, CW - B * 2, CH - B * 2, RAD - B); c.clip();
  const dome = c.createLinearGradient(0, B, 0, CH * .42);
  dome.addColorStop(0, 'rgba(255,255,255,.16)'); dome.addColorStop(1, 'rgba(255,255,255,0)');
  c.fillStyle = dome; c.beginPath(); c.ellipse(CW * .38, -CH * .12, CW * .95, CH * .5, -.12, 0, TAU); c.fill();
  c.globalCompositeOperation = 'screen';
  const p = ((t * .22 + (L ? (lx - .5) * .6 : 0)) % 1.7) - .35, sx = p * (CW + CH);
  const sg = c.createLinearGradient(sx - 170, sx * .3 - 300, sx + 170, sx * .3 + 300);
  sg.addColorStop(0, 'rgba(0,0,0,0)'); sg.addColorStop(.42, 'rgba(120,200,255,.06)'); sg.addColorStop(.48, 'rgba(255,255,255,.22)');
  sg.addColorStop(.53, 'rgba(255,170,230,.12)'); sg.addColorStop(.58, 'rgba(255,230,140,.08)'); sg.addColorStop(1, 'rgba(0,0,0,0)');
  c.fillStyle = sg; c.fillRect(0, 0, CW, CH);
  glow(c, CW * lx, CH * ly, 240, 'rgba(255,255,255,.13)');
  c.restore();
  // edge caustics: little glints riding the rim
  for (let g = 0; g < 2; g++) {
    const q = (t * .12 + g * .5) % 1, per = 2 * (CW + CH), d = q * per;
    let gx, gy; if (d < CW) { gx = d; gy = B / 2; } else if (d < CW + CH) { gx = CW - B / 2; gy = d - CW; } else if (d < 2 * CW + CH) { gx = CW - (d - CW - CH); gy = CH - B / 2; } else { gx = B / 2; gy = CH - (d - 2 * CW - CH); }
    glint(c, clamp(gx, B, CW - B), clamp(gy, B, CH - B), 9, .85);
  }
  glint(c, CW * .14, CH * .05, 7, .5 + .5 * Math.sin(t * 2.3));
}

// scale: pixels per card unit (the ring uses a smaller copy; the card you open uses the full one)
export function makeCard(k, i, n = CARDS.length, scale = SCALE) {
  const canvas = canvasOf(Math.round(CW * scale), Math.round(CH * scale));
  const c = canvas.getContext('2d');
  return { canvas, k, draw(t, light = null) {
    c.setTransform(scale, 0, 0, scale, 0, 0); c.clearRect(0, 0, CW, CH);
    c.save(); rr(c, 0, 0, CW, CH, RAD); c.clip();
    c.save(); k.art(c, t, k); c.restore();
    words(c, k, i, n, t);
    glass(c, t, k, light);
    c.restore();
  } };
}

export const FONTS = ['600 120px "Fraunces"', '600 32px "Geist"', '400 17.5px "Geist"', '600 14.5px "Geist"', '500 11px "Geist Mono"', '600 26px "Geist Mono"'];
