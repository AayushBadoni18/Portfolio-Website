/* ═════════════════════════════════════════════════════════════
   05 · Every page of the book, drawn into canvases (they become the textures of the 3D boards).
   It's a board book: square pages. Once open, a spread is ONE canvas (2:1), drawn as a whole and cut
   down the middle into its left face (the back of one board) and right face (the front of the next).
   Each spread has a content layer (words; transparent where the art shows) and three art layers
   (back → front) that the page shader composites with a little parallax.
   Your own art: drop files into 05-projects-book/art/<spread id>/ and they replace the placeholders
   (art.js) on the next load:  bg.png (opaque) · mid.png · fg.png (transparent), all 2:1 for spreads;
   the cover takes art/cover/bg.png etc., square. .webp / .jpg work too.
   Links (GitHub, contents entries) are recorded as boxes in face pixels, so book.js can lay real
   <a> / <button> elements over them.
   ═════════════════════════════════════════════════════════════ */
import { ROWS } from '../04-keyboard/skills.js';
import { BOOK, CHAPTERS, GITHUB } from './projects.js';
import { drawArt } from './art.js';

const SMALL = matchMedia('(max-width: 767px), (pointer: coarse)').matches;
// face size (px), art layer size per face, live layer size per face, art bleed (room for the layers to drift)
export const PAGE = { s: 1024, art: SMALL ? 512 : 768, live: SMALL ? 384 : 640, bleed: 0.06 };
const S = PAGE.s;
// phones show one page at ~1/3 scale, so body copy gets its own (bigger) sizes there: z(desktop, phone)
const z = (d, p) => SMALL ? p : d;
const DISPLAY = '"Fraunces", Georgia, serif', SANS = '"Inter Tight", system-ui, sans-serif', NUM = '"Bricolage Grotesque", "Inter Tight", system-ui, sans-serif';
const INK = '#1d2233', GOLD = '#f2cf86';
const KEY = new Map(ROWS.flat().filter(k => !k.mod).map(k => [k.name, k]));
const GH_PATH = 'M12 .3a12 12 0 0 0-3.8 23.4c.6.1.8-.3.8-.6v-2c-3.3.7-4-1.6-4-1.6-.6-1.4-1.4-1.8-1.4-1.8-1-.7.1-.7.1-.7 1.2.1 1.8 1.2 1.8 1.2 1 1.8 2.8 1.3 3.5 1 0-.8.4-1.3.7-1.6-2.7-.3-5.5-1.3-5.5-6 0-1.2.5-2.3 1.3-3.1-.2-.4-.6-1.6 0-3.2 0 0 1-.3 3.4 1.2a11.5 11.5 0 0 1 6 0c2.3-1.5 3.3-1.2 3.3-1.2.6 1.6.2 2.8 0 3.2.9.8 1.3 1.9 1.3 3.2 0 4.6-2.8 5.6-5.5 5.9.5.4.9 1.2.9 2.4v3.5c0 .3.1.7.8.6A12 12 0 0 0 12 .3';

/* your art, if any: { 'agniview/bg': url, … } */
const USER_ART = Object.fromEntries(Object.entries(import.meta.glob('./art/*/*.{png,webp,jpg,jpeg}', { eager: true, query: '?url', import: 'default' }))
  .map(([path, url]) => [path.replace(/^\.\/art\//, '').replace(/\.\w+$/, ''), url]));
const LAYER_NAMES = ['bg', 'mid', 'fg'];
const loadImg = url => new Promise(res => { const im = new Image(); im.onload = () => res(im); im.onerror = () => res(null); im.src = url; });

export async function loadFonts() {
  const want = [`600 80px ${DISPLAY}`, `700 80px ${DISPLAY}`, `400 40px ${DISPLAY}`,
    `400 22px ${SANS}`, `500 22px ${SANS}`, `600 22px ${SANS}`, `700 22px ${SANS}`, `800 80px ${NUM}`];
  try { await Promise.all(want.map(f => document.fonts.load(f))); } catch (e) { /* fall back to system fonts */ }
}

/* ── helpers ── */
function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
const hexA = (hex, a) => { const n = parseInt(hex.slice(1), 16); return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`; };
function lines(c, text, maxW) {
  const out = []; let line = '';
  for (const word of text.split(' ')) {
    const t = line ? `${line} ${word}` : word;
    if (c.measureText(t).width > maxW && line) { out.push(line); line = word; } else line = t;
  }
  if (line) out.push(line);
  return out;
}
function para(c, text, x, y, maxW, lh) {   // draws, returns the y after the paragraph
  const ls = lines(c, text, maxW);
  ls.forEach((l, i) => c.fillText(l, x, y + i * lh));
  return y + (ls.length - 1) * lh;
}
function label(c, text, x, y, color, size = 19, align = 'left', track = 0.22) {
  c.font = `700 ${size}px ${SANS}`; c.fillStyle = color; c.textAlign = align; c.textBaseline = 'alphabetic';
  c.letterSpacing = `${(size * track).toFixed(1)}px`; c.fillText(text.toUpperCase(), x, y); c.letterSpacing = '0px';
}
function icon(c, path, x, y, size, color) {   // a 24×24 Simple Icons path
  const s = size / 24; c.save(); c.translate(x, y); c.scale(s, s); c.fillStyle = color; c.fill(new Path2D(path)); c.restore();
}
/* a soft shade under the words, so they read on any art: no edges, no box */
function scrim(c, x, y, rx, ry, col, a) {
  c.save(); c.translate(x, y); c.scale(1, ry / rx);
  const g = c.createRadialGradient(0, 0, 0, 0, 0, rx);
  g.addColorStop(0, hexA(col, a)); g.addColorStop(0.55, hexA(col, a * 0.6)); g.addColorStop(1, hexA(col, 0));
  c.fillStyle = g; c.fillRect(-rx, -rx, rx * 2, rx * 2); c.restore();
}
/* a link drawn on the page (an outlined or filled pill with the GitHub mark, or a play button that opens
   the project's showreel); its box is recorded. Returns its width. */
function pill(c, links, { x, y, text, href, aria, ink, fill = null, size = 24, reel = null, accent = ink }) {
  c.font = `700 ${size}px ${SANS}`;
  const h = Math.round(size * 2.7), iw = size * 1.2, tw = c.measureText(text).width, aw = reel ? 0 : size * 1.3, w = 34 + iw + 14 + tw + (reel ? 0 : 16 + aw) + 30;
  c.save();
  if (fill) { c.shadowColor = 'rgba(0,0,0,.25)'; c.shadowBlur = 24; c.shadowOffsetY = 8; c.fillStyle = fill; c.beginPath(); c.roundRect(x, y, w, h, h / 2); c.fill(); }
  else { c.strokeStyle = ink; c.lineWidth = 2.5; c.beginPath(); c.roundRect(x + 1.25, y + 1.25, w - 2.5, h - 2.5, h / 2); c.stroke(); }
  c.restore();
  if (reel) {   // a play button: a disc in the chapter's colour with a white triangle
    const r = iw * 0.62, cx = x + 34 + iw / 2, cy = y + h / 2;
    c.fillStyle = accent; c.beginPath(); c.arc(cx, cy, r, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#fff'; c.beginPath(); c.moveTo(cx - r * 0.32, cy - r * 0.48); c.lineTo(cx + r * 0.52, cy); c.lineTo(cx - r * 0.32, cy + r * 0.48); c.closePath(); c.fill();
  } else icon(c, GH_PATH, x + 34, y + (h - iw) / 2, iw, ink);
  c.fillStyle = ink; c.textAlign = 'left'; c.textBaseline = 'middle'; c.fillText(text, x + 34 + iw + 14, y + h / 2 + 1);
  if (!reel) c.fillText('→', x + 34 + iw + 14 + tw + 16, y + h / 2 + 1);
  c.textBaseline = 'alphabetic';
  links.push({ x, y, w, h, href, reel, aria: aria || text, r: h / 2 });
  return w;
}

/* a big title that fills the width: one line, or two balanced lines when that lets it be bigger.
   top = where the cap height starts; returns { size, bottom } (bottom = the last baseline) */
function bigTitle(c, text, x, top, maxW, { max = 230, weight = 600, color = '#fff', shadow = null, align = 'left', lh = 0.9 } = {}) {
  const fit = (t, s = max) => { c.font = `${weight} ${s}px ${DISPLAY}`; return Math.min(s, Math.floor(s * maxW / c.measureText(t).width)); };
  let rows = [text], size = fit(text);
  const words = text.split(' ');
  for (let k = 1; k < words.length; k++) {   // the best two-line break
    const a = words.slice(0, k).join(' '), b = words.slice(k).join(' '), s = Math.min(fit(a), fit(b));
    if (s > size * 1.1) { size = s; rows = [a, b]; }
  }
  c.save(); c.font = `${weight} ${size}px ${DISPLAY}`; c.fillStyle = color; c.textAlign = align; c.textBaseline = 'alphabetic';
  if (shadow) { c.shadowColor = shadow; c.shadowBlur = size * 0.2; }
  rows.forEach((r, i) => c.fillText(r, x, top + size * 0.74 + i * size * lh));
  c.restore();
  return { size, bottom: top + size * 0.74 + (rows.length - 1) * size * lh };
}

/* Polaroids: the project's screenshots (art/<id>/photo1…3, pulled from its README) in white frames, taped on
   and fanned out, the front one captioned. Together they link to the project on GitHub. With no photos,
   one square print shows a crop of the chapter's art. Returns the prints' bounding box. */
const PHOTO_KEYS = ['photo', 'photo1', 'photo2', 'photo3'];
function print(c, { x, y, w, rot, img, art, caption }) {
  const m = w * 0.06, pw = w - m * 2, ph = img ? pw * 0.7 : pw, h = m + ph + w * 0.2;   // screenshots get a landscape window
  const photo = canvas(Math.round(pw), Math.round(ph)), p = photo.getContext('2d');
  if (img) {   // cover-crop, keeping the top (where screenshots put what matters)
    const k = Math.max(pw / img.width, ph / img.height), iw = img.width * k, ih = img.height * k;
    p.drawImage(img, (pw - iw) / 2, 0, iw, ih);
  } else {
    p.drawImage(art, art.width * 0.56, art.height * 0.04, art.height * 0.92, art.height * 0.92, 0, 0, pw, ph);
    p.fillStyle = 'rgba(255,255,255,.08)'; p.fillRect(0, 0, pw, ph);
  }
  c.save(); c.translate(x, y); c.rotate(rot);
  c.save(); c.shadowColor = 'rgba(0,0,0,.42)'; c.shadowBlur = 30; c.shadowOffsetY = 12; c.fillStyle = '#fbfaf6'; c.fillRect(-w / 2, -h / 2, w, h); c.restore();
  c.drawImage(photo, -w / 2 + m, -h / 2 + m, pw, ph);
  c.strokeStyle = 'rgba(0,0,0,.12)'; c.lineWidth = 2; c.strokeRect(-w / 2 + m, -h / 2 + m, pw, ph);
  if (caption) {
    const capY = h / 2 - w * 0.075;
    c.font = `500 ${Math.round(w * 0.085)}px ${DISPLAY}`; c.fillStyle = '#2a2f45'; c.textAlign = 'left'; c.textBaseline = 'alphabetic';
    c.fillText(caption, -w / 2 + m + 4, capY, pw - w * 0.14);
    icon(c, GH_PATH, w / 2 - m - w * 0.08, capY - w * 0.07, w * 0.08, '#2a2f45');
  }
  c.save(); c.rotate(-rot * 1.6 - 0.04); c.fillStyle = 'rgba(255,246,214,.62)'; c.fillRect(-w * 0.17, -h / 2 - w * 0.05, w * 0.34, w * 0.1); c.restore();   // tape
  c.restore();
  const cs = Math.abs(Math.cos(rot)), sn = Math.abs(Math.sin(rot)), bw = w * cs + h * sn, bh = w * sn + h * cs;
  return [x - bw / 2, y - bh / 2, x + bw / 2, y + bh / 2];
}
async function polaroids(c, links, ch, cx, cy, i) {
  const imgs = (await Promise.all(PHOTO_KEYS.map(k => USER_ART[`${ch.id}/${k}`]).filter(Boolean).slice(0, 3).map(loadImg))).filter(Boolean);
  let spots;   // back to front; the last one is the captioned front print
  if (imgs.length >= 3) spots = [[-92, -62, 285, -0.12], [96, -40, 285, 0.1], [4, 58, 300, -0.03]];
  else if (imgs.length === 2) spots = [[-66, -40, 300, -0.09], [62, 46, 300, 0.06]];
  else spots = [[0, 0, imgs.length ? 300 : 270, [0.07, -0.06, 0.05, -0.08][i % 4]]];
  let art = null;
  if (!imgs.length) { art = canvas(560, 280); const a = art.getContext('2d'); for (let l = 0; l < 3; l++) drawArt(ch.id, l, a, 560, 280, ch.theme); }
  const box = [1e9, 1e9, -1e9, -1e9];
  spots.forEach(([dx, dy, w, rot], k) => {
    const b = print(c, { x: cx + dx, y: cy + dy, w, rot, img: imgs[k] || null, art, caption: k === spots.length - 1 ? ch.name : '' });
    box[0] = Math.min(box[0], b[0]); box[1] = Math.min(box[1], b[1]); box[2] = Math.max(box[2], b[2]); box[3] = Math.max(box[3], b[3]);
  });
  links.push({ x: box[0], y: box[1], w: box[2] - box[0], h: box[3] - box[1], href: ch.repo || GITHUB, aria: `${ch.name}: screenshots, and the code on GitHub`, r: 8 });
}

/* a spread (2S × S) cut into its two faces; links go to the face they sit on */
function split(sp, links) {
  const faces = [0, 1].map(k => { const cv = canvas(S, S); cv.getContext('2d').drawImage(sp, k * S, 0, S, S, 0, 0, S, S); return { content: cv, links: [] }; });
  for (const l of links) { const k = l.x + l.w / 2 < S ? 0 : 1; faces[k].links.push({ ...l, x: l.x - k * S }); }
  return { left: faces[0], right: faces[1] };
}
/* a spread's art layers (yours, or the placeholder), each cut into left and right faces with bleed */
async function spreadArt(id, theme) {
  const P = PAGE.art, b = Math.round(P * PAGE.bleed), SW = P * 2 + b * 2, SH = P + b * 2;
  const left = [], right = [];
  for (let layer = 0; layer < 3; layer++) {
    const sp = canvas(SW, SH), c = sp.getContext('2d'), url = USER_ART[`${id}/${LAYER_NAMES[layer]}`];
    const img = url ? await loadImg(url) : null;
    if (img) c.drawImage(img, 0, 0, SW, SH); else drawArt(id, layer, c, SW, SH, theme);
    for (const [arr, sx] of [[left, 0], [right, P]]) {
      const cv = canvas(P + b * 2, SH); cv.getContext('2d').drawImage(sp, sx, 0, P + b * 2, SH, 0, 0, P + b * 2, SH); arr.push(cv);
    }
  }
  return { left, right };
}
/* a single square face's art, flattened (the cover, the back) */
async function faceArt(id, c) {
  for (let layer = 0; layer < 3; layer++) {
    const url = USER_ART[`${id}/${LAYER_NAMES[layer]}`], img = url ? await loadImg(url) : null;
    if (img) c.drawImage(img, 0, 0, S, S); else drawArt(id, layer, c, S, S, {});
  }
}

/* ── the cover (and a white-on-black copy of its gold, for the foil glint) ── */
async function drawCover() {
  const col = canvas(S, S), foil = canvas(S, S), a = col.getContext('2d'), f = foil.getContext('2d');
  await faceArt('cover', a); f.fillStyle = '#000'; f.fillRect(0, 0, S, S);
  const C = BOOK.cover;
  const gold = a.createLinearGradient(0, 260, 0, 640);
  gold.addColorStop(0, '#fbe6b0'); gold.addColorStop(0.5, '#e7b964'); gold.addColorStop(1, '#f7d993');
  for (const [c, fill] of [[a, gold], [f, '#fff']]) {
    c.fillStyle = fill; c.textAlign = 'center'; c.textBaseline = 'alphabetic';
    c.font = `700 22px ${SANS}`; c.letterSpacing = '7px'; c.fillText(C.vol.toUpperCase(), S / 2, 190); c.letterSpacing = '0px';
    const t = bigTitle(c, 'Things I’ve built', S / 2, 250, 880, { max: 250, color: fill, align: 'center' });
    c.fillStyle = fill; c.textAlign = 'center'; c.font = `400 48px ${DISPLAY}`; c.fillText('a book of projects', S / 2, t.bottom + 100);
  }
  a.fillStyle = 'rgba(255,240,215,.85)'; a.textAlign = 'center';
  a.font = `700 22px ${SANS}`; a.letterSpacing = '8px'; a.fillText(C.author.toUpperCase(), S / 2, 890); a.letterSpacing = '0px';
  return { content: col, foil, links: [] };
}
async function drawBack() {
  const cv = canvas(S, S), c = cv.getContext('2d');
  await faceArt('cover', c);
  c.fillStyle = 'rgba(255,240,215,.9)'; c.textAlign = 'center'; c.font = `400 72px ${DISPLAY}`; c.fillText('The end, for now.', S / 2, S / 2 + 20);
  return { content: cv, links: [] };
}

/* ── contents: the title on the left, the chapters as a list on the right (each one a link) ── */
function drawContents() {
  const sp = canvas(S * 2, S), c = sp.getContext('2d'), links = [];
  label(c, BOOK.cover.vol, 110, 150, hexA(INK, 0.55));
  const t = bigTitle(c, 'Contents', 92, 196, 860, { max: 260, color: INK });
  c.font = `400 48px ${DISPLAY}`; c.fillStyle = hexA(INK, 0.72); c.textAlign = 'left';
  para(c, 'Things I’ve built, one chapter each.', 104, t.bottom + 100, 860, 60);
  const entries = [...CHAPTERS.map((ch, i) => ({ n: String(i + 1).padStart(2, '0'), name: ch.name, pitch: ch.pitch, color: ch.theme.accent, to: i + 2 })),
    { n: '—', name: 'Next chapter', pitch: 'Being written. Follow along on GitHub.', color: '#4a5aa8', to: CHAPTERS.length + 2 }];
  const x0 = S + 96, x1 = S * 2 - 120;
  const step = Math.min(186, 800 / entries.length);
  let y = 512 - (step * entries.length) / 2 + 30;
  for (const e of entries) {
    label(c, e.n, x0, y + 28, e.color, 20);
    c.font = `600 64px ${DISPLAY}`; c.fillStyle = INK; c.textAlign = 'left'; c.fillText(e.name, x0 + 70, y + 44, x1 - x0 - 150);
    c.font = `500 ${z(24, 32)}px ${SANS}`; c.fillStyle = hexA(INK, 0.62); c.fillText(e.pitch, x0 + 72, y + z(88, 94), x1 - x0 - 140);
    c.font = `400 44px ${DISPLAY}`; c.fillStyle = e.color; c.textAlign = 'right'; c.fillText('→', x1, y + 40);
    c.fillStyle = hexA(INK, 0.12); c.fillRect(x0, y + step - 34, x1 - x0, 2);
    links.push({ x: x0 - 20, y: y - 22, w: x1 - x0 + 40, h: step - 6, jump: e.to, aria: `Go to ${e.name}`, r: 22 });
    y += step;
  }
  return split(sp, links);
}

/* ── a chapter. Left: its name, the one-line pitch, what it's built with. Right: what I built,
      three numbers, the GitHub link. Words sit straight on the art. ── */
async function drawChapter(ch, i) {
  const sp = canvas(S * 2, S), c = sp.getContext('2d'), links = [], T = ch.theme;
  scrim(c, 360, 320, 620, 360, T.dark, 0.5);
  scrim(c, S + 500, 500, 700, 600, T.dark, 0.55);
  scrim(c, 340, 920, 560, 160, T.dark, 0.45);
  // left: label, the name as big as the page allows, pitch
  label(c, `Chapter ${String(i + 1).padStart(2, '0')}  ·  ${ch.date}`, 100, 124, 'rgba(255,255,255,.82)', z(19, 26));
  const t = bigTitle(c, ch.name, 88, z(168, 178), 870, { max: 240, shadow: hexA(T.dark, 0.55) });
  c.font = `400 ${z(40, 54)}px ${DISPLAY}`; c.fillStyle = 'rgba(255,255,255,.92)'; c.textAlign = 'left';
  para(c, ch.pitch, 100, t.bottom + z(92, 96), z(450, 430), z(52, 64));
  // the Polaroids, in the hero spot on the right of the left page, under the name
  await polaroids(c, links, ch, 772, Math.max(650, t.bottom + 215), i);
  // left, bottom: built with (the same keys the keyboard presses)
  label(c, 'Built with', 100, z(862, 846), hexA(T.light, 0.95), z(17, 24));
  const bs = z(24, 32), maxX = z(590, 930);
  c.font = `600 ${bs}px ${SANS}`; c.textBaseline = 'middle';
  let bx = 100, by = z(908, 900);
  for (const name of ch.stack) {
    const k = KEY.get(name), text = k?.short && name.length > 14 ? k.short : name, w = c.measureText(text).width + (k?.icon ? bs + 10 : 0);
    if (bx + w > maxX) { bx = 100; by += bs * 1.7; }
    if (k?.icon) icon(c, k.icon.path, bx, by - bs / 2, bs, '#fff');
    c.fillStyle = 'rgba(255,255,255,.92)'; c.textAlign = 'left'; c.fillText(text, bx + (k?.icon ? bs + 10 : 0), by + 1);
    bx += w + 30;
  }
  c.textBaseline = 'alphabetic';
  // right: what I built
  const x0 = S + z(110, 84), w = z(780, 850), body = z(27, 39), lh = z(40, 52), num = z(112, 92);
  label(c, 'What I built', x0, z(160, 128), hexA(T.light, 0.95), z(19, 26));
  let y = z(222, 196);
  ch.story.forEach((s, j) => {
    c.font = `800 ${z(38, 46)}px ${NUM}`; c.fillStyle = T.light; c.textAlign = 'left'; c.fillText(String(j + 1).padStart(2, '0'), x0 - 8, y + 4);
    c.font = `500 ${body}px ${SANS}`; c.fillStyle = 'rgba(255,255,255,.93)';
    y = para(c, s, x0 + z(52, 64), y, w - z(52, 64), lh) + z(66, 64);
  });
  // three numbers, big, no boxes
  y += z(40, 52);
  ch.numbers.forEach(([n, l], j) => {
    const nx = x0 + j * (w / 3);
    c.font = `800 ${num}px ${NUM}`; c.fillStyle = '#fff'; c.textAlign = 'left'; c.letterSpacing = '-3px'; c.fillText(n, nx, y, w / 3 - 24); c.letterSpacing = '0px';
    c.font = `700 ${z(16, 22)}px ${SANS}`; c.fillStyle = 'rgba(255,255,255,.78)'; c.letterSpacing = z('2.5px', '2px');
    para(c, l.toUpperCase(), nx + 2, y + z(40, 38), w / 3 - 28, z(22, 28)); c.letterSpacing = '0px';
  });
  // the showreel first (filled, the thing to press), then the code
  let px = x0;
  const py = y + z(110, 96), ps = z(23, 28);
  if (ch.reel) px += 22 + pill(c, links, { x: px, y: py, text: 'See what it does', reel: ch.reel, aria: `Play the ${ch.name} showreel`, ink: T.ink, fill: '#fff', accent: T.accent, size: ps });
  pill(c, links, { x: px, y: py, text: ch.repo ? 'View the code' : 'See it on GitHub', href: ch.repo || GITHUB, aria: `${ch.name} on GitHub`, ink: '#fff', size: ps });
  return split(sp, links);
}

/* ── the epilogue ── */
function drawEpilogue() {
  const sp = canvas(S * 2, S), c = sp.getContext('2d'), links = [];
  label(c, 'Epilogue', 104, 160, 'rgba(255,255,255,.8)');
  c.fillStyle = '#fff'; c.font = `600 132px ${DISPLAY}`; c.textAlign = 'left';
  let y = para(c, 'The next chapter is being written.', 92, 310, 880, 124);
  c.font = `500 ${z(28, 40)}px ${SANS}`; c.fillStyle = 'rgba(232,236,255,.88)';
  y = para(c, 'New projects land on GitHub first. Follow along there, or scroll back up to read a chapter again.', 104, y + 80, z(740, 820), z(42, 56));
  pill(c, links, { x: 104, y: y + 56, text: 'github.com/AayushBadoni18', href: GITHUB, aria: 'Aayush Badoni on GitHub', ink: '#1c2346', fill: GOLD, size: z(23, 30) });
  return split(sp, links);
}

/* every board, in the order of the physical book: board 0 is the cover, the last is the back.
   Spread k (1…) = the back of board k−1 (left) + the front of board k (right). */
export async function buildPages() {
  await loadFonts();
  const spreads = [];
  const add = async (faces, id, theme) => { const art = await spreadArt(id, theme); faces.left.art = art.left; faces.right.art = art.right; spreads.push(faces); };
  await add(drawContents(), 'contents', {});
  for (const [i, ch] of CHAPTERS.entries()) await add(await drawChapter(ch, i), ch.id, ch.theme);
  await add(drawEpilogue(), 'epilogue', {});
  const [front, back] = await Promise.all([drawCover(), drawBack()]);
  const boards = [];
  for (let b = 0; b <= spreads.length; b++) boards.push({ front: b === 0 ? front : spreads[b - 1].right, back: b < spreads.length ? spreads[b].left : back });
  return { boards };
}
