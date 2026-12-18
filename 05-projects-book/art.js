/* ═════════════════════════════════════════════════════════════
   05 · PLACEHOLDER ART (your own files in art/<id>/ replace the static layers; see README).
   Flat, crisp, graphic shapes: faceted ridges, halftone dots, hard-edged forms. No soft blobs.
   Each spread's art runs across both pages (2:1) in three static layers, back to front, that drift
   and parallax against each other:  0 = sky / background (opaque) · 1 = middle · 2 = front
     drawArt(id, layer, ctx, w, h, theme)
   …plus a LIVE layer of moving parts, redrawn every frame for the spread that's open:
     drawLive(id, ctx, w, h, t, theme, extra)   (t in seconds; extra.sky = the butterfly sky canvas)
   Words sit on the art, so every spread keeps these quiet: chapters = top-left (name), bottom-left
   (built with) and the right half; the hero spot is the middle-left (the Polaroid sits there too).
   ═════════════════════════════════════════════════════════════ */
const TAU = Math.PI * 2;

/* ── helpers ── */
function rng(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
const hexA = (hex, a) => { const n = parseInt(hex.slice(1), 16); return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`; };
function sky(c, w, h, stops) {
  const g = c.createLinearGradient(0, 0, 0, h);
  stops.forEach(([o, col]) => g.addColorStop(o, col));
  c.fillStyle = g; c.fillRect(0, 0, w, h);
}
function glow(c, x, y, r, col, a = 1) {
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, hexA(col, a)); g.addColorStop(1, hexA(col, 0));
  c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2);
}
function sparkle(c, x, y, s, col) {
  c.fillStyle = col; c.beginPath();
  c.moveTo(x, y - s); c.quadraticCurveTo(x, y, x + s, y); c.quadraticCurveTo(x, y, x, y + s);
  c.quadraticCurveTo(x, y, x - s, y); c.quadraticCurveTo(x, y, x, y - s); c.fill();
}
function dots(c, w, h, n, seed, { y0 = 0, y1 = 1, x0 = 0, x1 = 1, col = '#fff', a = [0.3, 0.9], r = [0.6, 1.6] } = {}) {
  const R = rng(seed), k = w / 1024;
  for (let i = 0; i < n; i++) {
    c.fillStyle = hexA(col, a[0] + R() * (a[1] - a[0]));
    c.beginPath(); c.arc(w * (x0 + R() * (x1 - x0)), h * (y0 + R() * (y1 - y0)), (r[0] + R() * (r[1] - r[0])) * k, 0, TAU); c.fill();
  }
}
/* faceted mountains: straight slopes, each peak with a lit face on its left */
function ridges(c, w, h, { base, amp, n, seed, col, lit }) {
  const R = rng(seed), pts = [];
  let x = -w * 0.05, up = true;
  while (x < w * 1.05) {
    pts.push([x, up ? base - amp * (0.45 + R() * 0.55) : base - amp * (0.05 + R() * 0.2)]);
    x += (w / n) * (0.35 + R() * 0.4); up = !up;
  }
  c.fillStyle = col; c.beginPath(); c.moveTo(-w * 0.05, h);
  pts.forEach(([px, py]) => c.lineTo(px, py)); c.lineTo(w * 1.05, h); c.closePath(); c.fill();
  if (!lit) return pts;
  c.fillStyle = lit;
  for (let i = 1; i < pts.length - 1; i++) {
    const [px, py] = pts[i], [lx, ly] = pts[i - 1], [rx] = pts[i + 1];
    if (py > ly) continue;   // a valley
    c.beginPath(); c.moveTo(px, py); c.lineTo(lx, ly); c.lineTo(lx + (px - lx) * 0.4, h); c.lineTo(px + (rx - px) * 0.18, h); c.closePath(); c.fill();
  }
  return pts;
}
/* the height of a ridge at x (for standing trees on it) */
const ridgeY = (pts, x) => { for (let i = 1; i < pts.length; i++) if (pts[i][0] >= x) { const [ax, ay] = pts[i - 1], [bx, by] = pts[i]; return ay + (by - ay) * (x - ax) / (bx - ax); } return pts[pts.length - 1][1]; };
function pines(c, pts, x0, x1, n, size, col, seed) {
  const R = rng(seed); c.fillStyle = col;
  for (let i = 0; i < n; i++) {
    const x = x0 + R() * (x1 - x0), y = ridgeY(pts, x) + size * 0.3, s = size * (0.6 + R() * 0.6);
    for (let k = 0; k < 3; k++) { const ty = y - k * s * 0.5, tw = s * (0.55 - k * 0.12); c.beginPath(); c.moveTo(x, ty - s * 0.8); c.lineTo(x + tw, ty); c.lineTo(x - tw, ty); c.closePath(); c.fill(); }
  }
}
/* halftone: dots that grow toward a line (a band of light at the horizon, say) */
function halftone(c, w, h, { y0, y1, x0 = 0, x1 = 1, col, gap, max, dir = 1 }) {
  c.fillStyle = col; c.beginPath();
  for (let y = h * y0; y < h * y1; y += gap) for (let x = w * x0 + ((y / gap) % 2) * gap / 2; x < w * x1; x += gap) {
    const t = (y - h * y0) / (h * (y1 - y0)), r = max * (dir > 0 ? t : 1 - t);
    if (r < 0.3) continue;
    c.moveTo(x + r, y); c.arc(x, y, r, 0, TAU);
  }
  c.fill();
}
function crescent(c, x, y, r, col, cut = 0.42) {
  const t = document.createElement('canvas'); t.width = t.height = Math.ceil(r * 2 + 4);
  const k = t.getContext('2d'), o = r + 2;
  k.fillStyle = col; k.beginPath(); k.arc(o, o, r, 0, TAU); k.fill();
  k.globalCompositeOperation = 'destination-out'; k.beginPath(); k.arc(o + r * cut, o - r * cut * 0.5, r * 0.88, 0, TAU); k.fill();
  c.drawImage(t, x - o, y - o);
}
/* a flat cloud: circles on a flat base, hard edges */
function cloud(c, x, y, s, col) {
  c.fillStyle = col; c.beginPath();
  c.moveTo(x - s * 1.6, y); c.arc(x - s * 0.9, y, s * 0.55, Math.PI, Math.PI * 1.5); c.arc(x - s * 0.1, y - s * 0.35, s * 0.75, Math.PI * 1.1, Math.PI * 1.85);
  c.arc(x + s * 0.85, y - s * 0.05, s * 0.6, Math.PI * 1.25, TAU); c.lineTo(x + s * 1.6, y); c.closePath(); c.fill();
}

/* ── AgniView: a satellite's night over faceted hills; a new fire in the hero spot ── */
function agniview(layer, c, w, h, T) {
  if (layer === 0) {
    sky(c, w, h, [[0, '#0e0508'], [0.5, T.dark], [0.82, T.mid], [1, T.light]]);
    glow(c, w * 0.12, h * 0.8, h * 0.45, T.glow, 0.35);
    halftone(c, w, h, { y0: 0.5, y1: 0.8, col: hexA(T.light, 0.16), gap: w / 150, max: w / 520 });
    dots(c, w, h, 220, 7, { y1: 0.55, a: [0.25, 0.8] });
  } else if (layer === 1) {
    c.strokeStyle = hexA('#ffcfb0', 0.09); c.lineWidth = Math.max(1, w / 1400);   // the satellite's lat / long grid, bowed like a globe
    for (let i = -6; i <= 6; i++) { c.beginPath(); c.ellipse(w * 0.5, h * 1.6, Math.abs(i) * w * 0.09 + 1, h * 1.5, 0, Math.PI, TAU); c.stroke(); }
    for (let j = 1; j < 7; j++) { c.beginPath(); c.ellipse(w * 0.5, h * 1.6, w * 0.7, h * (0.65 + j * 0.13), 0, Math.PI, TAU); c.stroke(); }
    ridges(c, w, h, { base: h * 0.86, amp: h * 0.2, n: 9, seed: 3, col: T.mid, lit: hexA(T.light, 0.35) });
  } else {
    const front = ridges(c, w, h, { base: h * 0.95, amp: h * 0.12, n: 14, seed: 11, col: T.dark, lit: hexA(T.mid, 0.55) });
    pines(c, front, w * 0.5, w * 0.98, 34, h * 0.045, '#1a0806', 5);
    pines(c, front, w * 0.0, w * 0.06, 6, h * 0.04, '#1a0806', 9);
  }
}

/* ── Forex Hover Pro: green light, outlined currency signs, a rate chart, price tags ── */
function forex(layer, c, w, h, T) {
  if (layer === 0) {
    sky(c, w, h, [[0, T.dark], [0.6, T.mid], [1, T.light]]);
    c.save(); c.globalAlpha = 0.08; c.fillStyle = '#fff';
    for (let i = 0; i < 7; i++) { c.beginPath(); const x = w * (0.08 + i * 0.15); c.moveTo(x, 0); c.lineTo(x + w * 0.05, 0); c.lineTo(x - w * 0.13, h); c.lineTo(x - w * 0.18, h); c.fill(); }
    c.restore();
    halftone(c, w, h, { y0: 0.72, y1: 1, col: hexA('#d6ffe9', 0.14), gap: w / 160, max: w / 560 });
  } else if (layer === 1) {
    const R = rng(5), signs = ['$', '€', '₹', '¥', '£', '₩', '$', '€'];
    c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineWidth = Math.max(1.2, w / 700); c.strokeStyle = 'rgba(255,255,255,.16)';
    signs.forEach((s, i) => {
      c.save(); c.translate(w * (0.06 + i * 0.125), h * (0.2 + R() * 0.55)); c.rotate((R() - 0.5) * 0.5);
      c.font = `600 ${h * (0.16 + R() * 0.14)}px "Fraunces", Georgia, serif`; c.strokeText(s, 0, 0); c.restore();
    });
    // the exchange-rate chart along the bottom: grid, a stepped line, the area under it
    c.strokeStyle = 'rgba(255,255,255,.1)'; c.lineWidth = 1;
    for (let x = 0; x <= w; x += w / 32) { c.beginPath(); c.moveTo(x, h * 0.8); c.lineTo(x, h); c.stroke(); }
    const pts = forexChart(w, h);
    c.fillStyle = 'rgba(255,255,255,.08)'; c.beginPath(); c.moveTo(0, h); pts.forEach(([x, y]) => c.lineTo(x, y)); c.lineTo(w, h); c.fill();
    c.strokeStyle = 'rgba(220,255,236,.55)'; c.lineWidth = Math.max(1.5, w / 600); c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.stroke();
  }
}
function forexChart(w, h) {
  const R = rng(17), pts = []; let y = h * 0.9;
  for (let x = 0; x <= w; x += w / 32) { pts.push([x, y]); y = Math.min(h * 0.97, Math.max(h * 0.83, y + (R() - 0.52) * h * 0.04)); pts.push([x + w / 32, y]); }
  return pts;
}

/* ── AccessBridge AI: lilac dusk, rings of light, a dense document behind the Polaroid ── */
const DOC = (w, h) => ({ x: w * 0.3, y: h * 0.3, dw: w * 0.11, dh: h * 0.3 });
/* the network: nodes scattered on a jittered grid, each joined to its two nearest neighbours */
const netCache = new Map();
const NET = (w, h) => {
  const key = `${w}x${h}`; if (netCache.has(key)) return netCache.get(key);
  const R = rng(19), nodes = [], edges = [];
  netCache.set(key, { nodes, edges });
  for (let j = 0; j < 4; j++) for (let i = 0; i < 9; i++) nodes.push([w * (0.04 + i * 0.115 + R() * 0.06), h * (0.1 + j * 0.22 + R() * 0.1), R() < 0.25]);
  nodes.forEach((a, k) => nodes.map((b, m) => [m, Math.hypot(a[0] - b[0], a[1] - b[1])]).filter(([m]) => m !== k)
    .sort((p, q) => p[1] - q[1]).slice(0, 2).forEach(([m]) => { if (!edges.some(([x, y]) => (x === m && y === k))) edges.push([k, m]); }));
  return { nodes, edges };
};
function accessbridge(layer, c, w, h, T) {
  if (layer === 0) {
    sky(c, w, h, [[0, T.dark], [0.55, T.mid], [1, T.light]]);
    c.strokeStyle = 'rgba(255,255,255,.07)'; c.lineWidth = Math.max(1, w / 1200);
    for (let i = 1; i < 18; i++) { c.beginPath(); c.arc(w * 1.02, -h * 0.05, i * h * 0.09, 0, TAU); c.stroke(); }
    halftone(c, w, h, { y0: 0.78, y1: 1, x1: 0.5, col: hexA('#e6deff', 0.14), gap: w / 160, max: w / 560 });
  } else if (layer === 1) {
    // the model reading the page: a network of nodes joined by straight lines (pulses run along it, live)
    const { nodes, edges } = NET(w, h);
    c.strokeStyle = 'rgba(230,222,255,.13)'; c.lineWidth = Math.max(1, w / 1300); c.beginPath();
    edges.forEach(([a, b]) => { c.moveTo(nodes[a][0], nodes[a][1]); c.lineTo(nodes[b][0], nodes[b][1]); }); c.stroke();
    nodes.forEach(([x, y, big]) => {
      c.fillStyle = big ? 'rgba(255,255,255,.55)' : 'rgba(230,222,255,.35)'; c.beginPath(); c.arc(x, y, (big ? 4 : 2.2) * w / 1024, 0, TAU); c.fill();
      if (big) { c.strokeStyle = 'rgba(255,255,255,.25)'; c.beginPath(); c.arc(x, y, 9 * w / 1024, 0, TAU); c.stroke(); }
    });
    // layered sawtooth bands along the foot of the spread, light to dark
    [[0.9, '#4c3db8'], [0.935, '#3d2f9c'], [0.97, '#2e2380']].forEach(([y0, col], i) => {
      const R = rng(81 + i), step = w / (26 + i * 6);
      c.fillStyle = col; c.beginPath(); c.moveTo(0, h);
      for (let x = 0, up = 0; x <= w + step; x += step, up ^= 1) c.lineTo(x, h * y0 - (up ? h * (0.012 + R() * 0.02) : 0));
      c.lineTo(w, h); c.closePath(); c.fill();
    });
  } else if (layer === 2) {
    // a document with a folded corner, its lines too small to read (the lens in the live layer fixes that).
    // It sits right of the name's short second line and slips behind the Polaroid.
    const { x, y, dw, dh } = DOC(w, h), f = dw * 0.18;
    c.fillStyle = '#f7f4ff'; c.beginPath(); c.moveTo(x, y); c.lineTo(x + dw - f, y); c.lineTo(x + dw, y + f); c.lineTo(x + dw, y + dh); c.lineTo(x, y + dh); c.closePath(); c.fill();
    c.fillStyle = '#d9d0ff'; c.beginPath(); c.moveTo(x + dw - f, y); c.lineTo(x + dw - f, y + f); c.lineTo(x + dw, y + f); c.closePath(); c.fill();
    c.fillStyle = '#b8adf0';
    for (let i = 0; i < 11; i++) c.fillRect(x + dw * 0.1, y + dh * (0.14 + i * 0.075), dw * (0.8 - (i % 3) * 0.12), dh * 0.022);
  }
}

/* ── This Portfolio: the site's own night sky (the live layer runs the real butterflies over it) ── */
function portfolio(layer, c, w, h) {
  if (layer === 0) {
    sky(c, w, h, [[0, '#060918'], [1, '#0c1130']]);
    c.strokeStyle = 'rgba(120,140,220,.07)'; c.lineWidth = 1;
    for (let x = 0; x <= w; x += w / 64) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, h); c.stroke(); }
    for (let y = 0; y <= h; y += w / 64) { c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); }
  } else if (layer === 1) dots(c, w, h, 160, 71, { a: [0.2, 0.7] });
}

/* ── Epilogue: a new day: plum sky to peach, a rising sun, faceted ridges ── */
function epilogue(layer, c, w, h) {
  if (layer === 0) {
    sky(c, w, h, [[0, '#1e0f36'], [0.45, '#5a2463'], [0.78, '#c9567a'], [1, '#ffb27a']]);
    dots(c, w, h, 120, 31, { y1: 0.35, a: [0.2, 0.7] });
  } else if (layer === 1) {
    const sx = w * 0.76, sy = h * 0.84, r = h * 0.22;
    c.strokeStyle = 'rgba(255,214,170,.22)'; c.lineWidth = Math.max(1.5, w / 700);
    for (let i = 1; i <= 4; i++) { c.beginPath(); c.arc(sx, sy, r * (1 + i * 0.22), Math.PI, TAU); c.stroke(); }
    c.fillStyle = '#ffd59a'; c.beginPath(); c.arc(sx, sy, r, 0, TAU); c.fill();
    c.fillStyle = 'rgba(255,170,120,.6)'; for (let i = 0; i < 4; i++) c.fillRect(sx - r, sy - r * (0.15 + i * 0.16), r * 2, r * 0.05);
    ridges(c, w, h, { base: h * 0.9, amp: h * 0.18, n: 8, seed: 41, col: '#7a2f62', lit: 'rgba(255,170,150,.25)' });
  } else {
    ridges(c, w, h, { base: h * 0.98, amp: h * 0.1, n: 13, seed: 43, col: '#2a1236', lit: 'rgba(150,80,130,.35)' });
  }
}

/* ── Cover: deep indigo, faceted hills, a crescent moon ── */
function cover(layer, c, w, h) {
  if (layer === 0) {
    sky(c, w, h, [[0, '#121838'], [0.62, '#262f6e'], [1, '#463f8f']]);
    glow(c, w * 0.5, h * 1.05, h * 0.6, '#ff9d5c', 0.4);
    dots(c, w, h, 160, 51, { y1: 0.7, a: [0.25, 0.85] });
  } else if (layer === 1) {
    crescent(c, w * 0.8, h * 0.2, h * 0.06, '#ffe9c2');
    ridges(c, w, h, { base: h * 0.9, amp: h * 0.14, n: 6, seed: 53, col: '#2a2f78', lit: 'rgba(120,130,220,.3)' });
  } else {
    ridges(c, w, h, { base: h * 0.98, amp: h * 0.08, n: 9, seed: 57, col: '#161a4a', lit: 'rgba(80,90,180,.35)' });
  }
}

/* ── Contents: warm paper, a crisp composition of shapes in each chapter's colour ── */
function contents(layer, c, w, h) {
  if (layer === 0) {
    sky(c, w, h, [[0, '#fbf5ea'], [1, '#f2e5cf']]);
    halftone(c, w, h, { y0: 0.02, y1: 0.98, x0: 0.52, x1: 0.99, col: 'rgba(29,34,51,.05)', gap: w / 110, max: w / 1400, dir: 1 });
  } else if (layer === 1) {
    const u = h;   // one unit: the page height
    c.fillStyle = '#ff8a4c'; c.beginPath(); c.moveTo(0, h); c.arc(0, h, u * 0.42, -Math.PI / 2, 0); c.closePath(); c.fill();          // quarter circle
    c.fillStyle = '#3fbf8a'; c.beginPath(); c.arc(w * 0.26, h, u * 0.2, Math.PI, TAU); c.fill();                                           // half circle
    c.fillStyle = '#8d7bff'; c.beginPath(); c.arc(w * 0.37, h * 0.7, u * 0.08, 0, TAU); c.fill();                                          // circle
    c.fillStyle = '#ff6fb5'; c.beginPath(); c.moveTo(w * 0.42, h); c.lineTo(w * 0.5, h); c.lineTo(w * 0.5, h * 0.82); c.closePath(); c.fill();   // triangle
    c.fillStyle = '#1d2233'; for (let i = 0; i < 6; i++) c.fillRect(w * 0.165 + i * u * 0.022, h * 0.62, u * 0.008, u * 0.16);              // stripes
  } else {
    const R = rng(61);
    for (let i = 0; i < 7; i++) sparkle(c, w * (0.04 + R() * 0.42), h * (0.08 + R() * 0.4), (5 + R() * 9) * w / 1024, 'rgba(29,34,51,.3)');
  }
}

const ART = { agniview, forex, accessbridge, portfolio, epilogue, cover, contents };
export function drawArt(id, layer, c, w, h, theme = {}) { (ART[id] || cover)(layer, c, w, h, theme); }

/* ═════ the live layer: moving parts. (w × h is the whole spread; the cover's is drawn square, see book.js) ═════ */
function twinkle(c, w, h, n, seed, t, { y1 = 1, x0 = 0, x1 = 1, col = '255,255,255', s = 1 } = {}) {
  const R = rng(seed), k = w / 1024 * s;
  for (let i = 0; i < n; i++) {
    const x = w * (x0 + R() * (x1 - x0)), y = h * R() * y1, sp = 0.6 + R() * 1.8, ph = R() * TAU, size = (1.5 + R() * 3) * k;
    const a = Math.pow(0.5 + 0.5 * Math.sin(t * sp + ph), 3);
    if (a < 0.05) continue;
    sparkle(c, x, y, size * (0.6 + a), `rgba(${col},${(a * 0.9).toFixed(2)})`);
  }
}
function shootingStar(c, w, h, t, period, seed, y1 = 0.4) {
  const n = Math.floor(t / period), p = (t % period) / period;
  if (p > 0.1) return;
  const R = rng(seed + n * 7), x = w * (0.1 + R() * 0.7), y = h * R() * y1, len = w * 0.12, q = p / 0.1;
  const hx = x + len * q, hy = y + len * 0.35 * q, g = c.createLinearGradient(hx - len * 0.5, hy - len * 0.17, hx, hy);
  g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(1, `rgba(255,255,255,${(1 - q) * 0.9})`);
  c.strokeStyle = g; c.lineWidth = Math.max(1.2, w / 700); c.beginPath(); c.moveTo(hx - len * 0.5, hy - len * 0.17); c.lineTo(hx, hy); c.stroke();
}
/* a dollar bill (s = its height), turning end over end: flip = cos of its turn, −1…1 (the back is plainer) */
function bill(c, x, y, s, rot, flip) {
  const w = s * 2.3, f = Math.max(0.06, Math.abs(flip));
  c.save(); c.translate(x, y); c.rotate(rot); c.scale(1, f);
  c.fillStyle = flip > 0 ? '#c6e6b3' : '#a9d39a'; c.fillRect(-w / 2, -s / 2, w, s);
  c.strokeStyle = '#3f7d47'; c.lineWidth = Math.max(1, s * 0.05); c.strokeRect(-w / 2 + s * 0.09, -s / 2 + s * 0.09, w - s * 0.18, s - s * 0.18);
  if (flip > 0) {
    c.fillStyle = '#e6f5dc'; c.beginPath(); c.ellipse(0, 0, s * 0.3, s * 0.34, 0, 0, TAU); c.fill();
    c.strokeStyle = '#3f7d47'; c.lineWidth = Math.max(1, s * 0.03); c.stroke();
    c.fillStyle = '#2f6a38'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.font = `700 ${s * 0.44}px "Fraunces", Georgia, serif`; c.fillText('$', 0, s * 0.02);
    c.font = `800 ${s * 0.19}px "Inter Tight", sans-serif`; c.fillText('100', -w / 2 + s * 0.34, -s / 2 + s * 0.27); c.fillText('100', w / 2 - s * 0.34, s / 2 - s * 0.25);
  } else {
    c.fillStyle = '#3f7d47'; for (let k = -2; k <= 2; k++) c.fillRect(k * s * 0.32 - s * 0.05, -s * 0.22, s * 0.1, s * 0.44);
  }
  c.restore();
}
/* a coin (r = radius) spinning on its vertical axis: turn = cos of its spin */
function coin(c, x, y, r, turn, cur) {
  const f = Math.max(0.08, Math.abs(turn)), rx = r * f;
  c.fillStyle = '#a8761f'; c.beginPath(); c.ellipse(x + r * 0.1 * (1 - f), y, rx, r, 0, 0, TAU); c.fill();   // the edge, showing as it turns
  c.fillStyle = turn > 0 ? '#ffd76a' : '#e9b44c'; c.beginPath(); c.ellipse(x, y, rx, r, 0, 0, TAU); c.fill();
  c.strokeStyle = '#b8862c'; c.lineWidth = Math.max(1, r * 0.1); c.beginPath(); c.ellipse(x, y, rx * 0.74, r * 0.74, 0, 0, TAU); c.stroke();
  if (f > 0.45) {
    c.save(); c.translate(x, y); c.scale(f, 1); c.fillStyle = '#9a6a1a'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.font = `700 ${r * 0.95}px "Fraunces", Georgia, serif`; c.fillText(cur, 0, r * 0.05); c.restore();
  }
}
function ring(c, x, y, r, col, lw, dash) { c.strokeStyle = col; c.lineWidth = lw; c.setLineDash(dash || []); c.beginPath(); c.arc(x, y, r, 0, TAU); c.stroke(); c.setLineDash([]); }

const LIVE = {
  // the cover's live layer sits over its words, so it keeps to the strip above the title
  cover(c, w, h, t) { twinkle(c, w, h, 18, 3, t, { y1: 0.15 }); shootingStar(c, w, h, t, 7, 5, 0.1); },
  contents(c, w, h, t) {
    const cx = w * 0.2, cy = h * 0.86, k = h;
    c.save(); c.translate(cx, cy); c.rotate(t * 0.15); ring(c, 0, 0, k * 0.3, 'rgba(29,34,51,.3)', 1.5, [3, 7]); c.restore();
    c.save(); c.translate(cx, cy); c.rotate(-t * 0.1); ring(c, 0, 0, k * 0.38, 'rgba(29,34,51,.18)', 1, [10, 8]); c.restore();
    [['#ff8a4c', 0.3, 0.5], ['#3fbf8a', 0.38, -0.35], ['#8d7bff', 0.3, 0.8], ['#ff6fb5', 0.38, -0.6]].forEach(([col, r, sp], i) => {
      const a = t * sp + i * 1.7; c.fillStyle = col; c.beginPath(); c.arc(cx + Math.cos(a) * k * r, cy + Math.sin(a) * k * r, k * 0.012, 0, TAU); c.fill();
    });
    twinkle(c, w, h, 10, 9, t, { x1: 0.48, y1: 0.55, col: '29,34,51' });
  },
  agniview(c, w, h, t, T) {
    twinkle(c, w, h, 30, 11, t, { y1: 0.5 });
    // the satellite crossing on its orbit, its scan beam sweeping the ground
    const s = (t * 0.035) % 1, sx = w * (-0.05 + 1.1 * s), sy = h * (0.16 - 0.08 * Math.sin(Math.PI * s));   // its orbit keeps to the top margin, above the words
    const gx = sx + Math.sin(t * 0.9) * w * 0.04, gy = h * 0.86, bw = w * 0.035;
    const g = c.createLinearGradient(0, sy, 0, gy); g.addColorStop(0, 'rgba(255,210,170,.0)'); g.addColorStop(1, 'rgba(255,210,170,.16)');
    c.fillStyle = g; c.beginPath(); c.moveTo(sx, sy); c.lineTo(gx + bw, gy); c.lineTo(gx - bw, gy); c.closePath(); c.fill();
    c.strokeStyle = 'rgba(255,230,200,.7)'; c.lineWidth = 2; c.beginPath(); c.moveTo(gx - bw, gy); c.lineTo(gx + bw, gy); c.stroke();
    c.save(); c.translate(sx, sy); c.rotate(-0.4 + s * 0.8); const u = h * 0.012;
    c.fillStyle = '#f3e6dc'; c.fillRect(-u * 1.2, -u, u * 2.4, u * 2);
    c.fillStyle = '#7fa8e8'; c.fillRect(-u * 5.6, -u * 0.7, u * 4, u * 1.4); c.fillRect(u * 1.6, -u * 0.7, u * 4, u * 1.4);
    c.strokeStyle = 'rgba(20,30,60,.6)'; c.lineWidth = 1; for (let i = 1; i < 4; i++) { c.beginPath(); c.moveTo(-u * 5.6 + i * u, -u * 0.7); c.lineTo(-u * 5.6 + i * u, u * 0.7); c.moveTo(u * 1.6 + i * u, -u * 0.7); c.lineTo(u * 1.6 + i * u, u * 0.7); c.stroke(); }
    c.restore();
    // the new fire, low by the fold: layered flames, flickering, embers rising
    const fx = w * 0.47, fy = h * 0.86, fs = h * 0.055;
    [[1, T.glow], [0.68, '#ffc15a'], [0.36, '#fff3d0']].forEach(([k, col], i) => {
      const f = fs * k * (1 + 0.08 * Math.sin(t * 9 + i * 2) + 0.05 * Math.sin(t * 14.3 + i));
      const lean = Math.sin(t * 2.3 + i) * f * 0.18;
      c.fillStyle = col; c.beginPath(); c.moveTo(fx + lean, fy - f * 1.7);
      c.bezierCurveTo(fx + f * 0.9, fy - f * 0.7, fx + f * 0.75, fy, fx, fy); c.bezierCurveTo(fx - f * 0.75, fy, fx - f * 0.9, fy - f * 0.7, fx + lean, fy - f * 1.7); c.fill();
    });
    const R = rng(23);
    for (let i = 0; i < 14; i++) {
      const sp = 0.25 + R() * 0.3, p = (t * sp + R()) % 1, ex = fx + (R() - 0.5) * fs + Math.sin(t * 2 + i) * fs * 0.3 * p, ey = fy - fs - p * h * 0.32;
      c.fillStyle = `rgba(255,${180 + (R() * 60) | 0},90,${(1 - p) * 0.9})`; const e = h * 0.005; c.fillRect(ex, ey, e, e);
    }
    // heat rings: the new fire (solid, with a crosshair) and known sources (dashed)
    const pulse = (t * 0.6) % 1;
    ring(c, fx, fy - fs * 0.6, fs * (1.2 + pulse * 1.6), `rgba(255,120,60,${(1 - pulse) * 0.8})`, 2.5);
    c.strokeStyle = 'rgba(255,220,190,.8)'; c.lineWidth = 1.5; const cr = fs * 1.9;
    c.beginPath(); c.moveTo(fx - cr, fy - fs * 0.6); c.lineTo(fx - cr * 0.6, fy - fs * 0.6); c.moveTo(fx + cr * 0.6, fy - fs * 0.6); c.lineTo(fx + cr, fy - fs * 0.6); c.stroke();
    [[0.56, 0.9], [0.68, 0.93], [0.8, 0.91]].forEach(([x, y], i) => { const p = (t * 0.4 + i * 0.33) % 1; ring(c, w * x, h * y, h * (0.012 + p * 0.03), `rgba(255,214,170,${(1 - p) * 0.6})`, 1.5, [4, 5]); });
  },
  forex(c, w, h, t, T) {
    // money falling through the whole spread: dollar bills tumbling end over end, coins spinning.
    // Smaller = further away = slower and fainter, so the field has depth.
    const R = rng(29), items = [];
    for (let i = 0; i < 26; i++) {
      const z = 0.45 + R() * 0.55, bill = i % 2 === 0;
      items.push({ bill, z, x: R(), ph: R(), sp: (0.018 + R() * 0.02) * z, spin: 0.6 + R() * 1.4, sway: R() * TAU, cur: '$€₹¥£'[i % 5] });
    }
    items.sort((a, b) => a.z - b.z);
    for (const it of items) {
      const p = (t * it.sp + it.ph) % 1, y = h * (-0.12 + p * 1.24), x = w * it.x + Math.sin(t * 0.5 + it.sway) * w * 0.02 * it.z;
      const a = (0.35 + 0.6 * it.z) * Math.min(1, Math.min(p, 1 - p) * 8), turn = Math.cos(t * it.spin + it.sway);
      c.globalAlpha = a;
      if (it.bill) bill(c, x, y, h * 0.075 * it.z, Math.sin(t * 0.4 + it.sway) * 0.6, turn);
      else coin(c, x, y, h * 0.034 * it.z, turn, it.cur);
    }
    c.globalAlpha = 1;
    // a dot running along the rate chart, with its reading line
    const pts = forexChart(w, h), q = (t * 0.06) % 1, i = Math.min(pts.length - 2, Math.floor(q * (pts.length - 1))), f = q * (pts.length - 1) - i;
    const x = pts[i][0] + (pts[i + 1][0] - pts[i][0]) * f, y = pts[i][1] + (pts[i + 1][1] - pts[i][1]) * f;
    c.strokeStyle = 'rgba(255,255,255,.35)'; c.setLineDash([3, 4]); c.beginPath(); c.moveTo(x, h * 0.78); c.lineTo(x, h); c.stroke(); c.setLineDash([]);
    c.fillStyle = '#fff'; c.beginPath(); c.arc(x, y, h * 0.008, 0, TAU); c.fill();
    ring(c, x, y, h * (0.012 + 0.01 * Math.sin(t * 4)), hexA(T.light, 0.8), 1.5);
  },
  accessbridge(c, w, h, t) {
    twinkle(c, w, h, 16, 17, t, { y1: 0.45 });
    // pulses of light running along the network
    const { nodes, edges } = NET(w, h), R = rng(53);
    for (let i = 0; i < 14; i++) {
      const [a, b] = edges[(R() * edges.length) | 0], p = (t * (0.18 + R() * 0.2) + R()) % 1, A = nodes[a], B = nodes[b];
      const x = A[0] + (B[0] - A[0]) * p, y = A[1] + (B[1] - A[1]) * p, al = Math.sin(Math.PI * p);
      c.fillStyle = `rgba(255,255,255,${(0.9 * al).toFixed(2)})`; c.beginPath(); c.arc(x, y, 2.6 * w / 1024, 0, TAU); c.fill();
      c.fillStyle = `rgba(190,170,255,${(0.35 * al).toFixed(2)})`; c.beginPath(); c.arc(x, y, 7 * w / 1024, 0, TAU); c.fill();
    }
    // the lens roams the document; inside it the lines are big and clear
    const { x: x0, y: y0, dw, dh } = DOC(w, h);
    const lx =x0 + dw * (0.5 + 0.32 * Math.sin(t * 0.37)), ly = y0 + dh * (0.5 + 0.3 * Math.sin(t * 0.53 + 1)), lr = h * 0.075;
    c.save(); c.beginPath(); c.arc(lx, ly, lr, 0, TAU); c.clip();
    c.fillStyle = '#ffffff'; c.fillRect(lx - lr, ly - lr, lr * 2, lr * 2);
    c.fillStyle = '#4b3bc4'; const lh = lr * 0.36;
    for (let k = -3; k <= 3; k++) { const yy = Math.round((ly - y0) / lh) * lh + y0 + k * lh; c.fillRect(lx - lr, yy, lr * (1.2 + ((k + 7) % 3) * 0.3), lh * 0.3); }
    c.restore();
    ring(c, lx, ly, lr, '#ffffff', h * 0.009);
    c.strokeStyle = '#ffffff'; c.lineCap = 'round'; c.lineWidth = h * 0.016; c.beginPath(); c.moveTo(lx + lr * 0.72, ly + lr * 0.72); c.lineTo(lx + lr * 1.35, ly + lr * 1.35); c.stroke(); c.lineCap = 'butt';
  },
  portfolio(c, w, h, t, T, extra) {
    const s = extra?.sky;
    if (!s || !s.width) return;
    const k = Math.max(w / s.width, h / s.height), sw = w / k, sh = h / k;   // cover the spread with the real sky
    c.imageSmoothingEnabled = false;
    c.drawImage(s, (s.width - sw) / 2, (s.height - sh) / 2, sw, sh, 0, 0, w, h);
    c.imageSmoothingEnabled = true;
  },
  epilogue(c, w, h, t) {
    twinkle(c, w, h, 18, 41, t, { y1: 0.3 });
    shootingStar(c, w, h, t, 9, 13, 0.25);
    // clouds drifting across the morning, and birds
    [[0.08, 0.3, 0.05, 0.012], [0.5, 0.42, 0.035, 0.018], [0.8, 0.22, 0.04, 0.009]].forEach(([x, y, s, sp], i) => {
      const xx = (((x + t * sp) % 1.3) - 0.15) * w; cloud(c, xx, h * y, h * s * 1.6, i === 1 ? 'rgba(255,214,200,.55)' : 'rgba(255,190,190,.4)');
    });
    c.strokeStyle = 'rgba(40,16,50,.75)'; c.lineWidth = Math.max(1.5, w / 700);
    for (let i = 0; i < 5; i++) {
      const p = ((t * 0.025 + i * 0.07) % 1.2) - 0.1, bx = w * (0.55 + p * 0.5), by = h * (0.45 + Math.sin(p * 9 + i) * 0.03 + i * 0.02), f = Math.sin(t * 8 + i * 1.3) * 0.5 + 0.5, s = h * 0.012;
      c.beginPath(); c.moveTo(bx - s, by - s * f); c.quadraticCurveTo(bx - s * 0.4, by - s * 0.2, bx, by); c.quadraticCurveTo(bx + s * 0.4, by - s * 0.2, bx + s, by - s * f); c.stroke();
    }
  },
};
export function drawLive(id, c, w, h, t, theme = {}, extra) {
  c.clearRect(0, 0, w, h);
  LIVE[id]?.(c, w, h, t, theme, extra);
}
