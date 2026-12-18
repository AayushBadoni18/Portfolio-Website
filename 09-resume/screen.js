/* ═════════════════════════════════════════════════════════════
   09 · What the laptop's screen shows (a 2D canvas, uploaded as its texture).
     resume  a PDF viewer window with page one of the resume, a "Click to open" pill breathing at the bottom
     mail    a "New message" window; whatever is typed in the contact form is typed here, live, caret and all
     sent    the message folds into a paper plane and flies off; a tick
   The canvas has the screen quad's own shape (8.3 × 5.37), so nothing on it stretches.
   makeScreen() → { canvas, set(patch), draw(t) → true when the picture changed }
   ═════════════════════════════════════════════════════════════ */
export const SCR_W = 1392, SCR_H = 900;
const TAU = Math.PI * 2;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const ease = x => x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
const SANS = '"Inter Tight", system-ui, sans-serif', SERIF = 'Fraunces, Georgia, serif', MONO = '"Geist Mono", ui-monospace, monospace';
const PINK = '#d25578';

// what page one of the resume looks like in the thumbnail: the real headings and names, the detail as soft lines
const PAGE = {
  name: 'Aayush Badoni', role: 'Full Stack Developer · Competitive Programmer · Artist',
  blocks: [
    { h: 'Projects', items: ['AgniView', 'Forex Hover Pro', 'AccessBridge AI'] },
    { h: 'Achievements', items: ['Hack-O-Hire, finalist', 'GRiD, semi-finalist'] },
    { h: 'Skills', items: null },
    { h: 'Education', items: null },
  ],
};

function chrome(c, x, y, w, h, title, dark = false) {   // a window: shadow, body, title bar, traffic lights
  c.save();
  c.shadowColor = 'rgba(20,10,30,.35)'; c.shadowBlur = 40; c.shadowOffsetY = 18;
  c.fillStyle = dark ? '#1b1d26' : '#f6f6f8'; c.beginPath(); c.roundRect(x, y, w, h, 18); c.fill();
  c.restore();
  c.fillStyle = dark ? '#262935' : '#e9e9ee'; c.beginPath(); c.roundRect(x, y, w, 56, [18, 18, 0, 0]); c.fill();
  ['#ff5f57', '#febc2e', '#28c840'].forEach((col, i) => { c.fillStyle = col; c.beginPath(); c.arc(x + 30 + i * 26, y + 28, 8, 0, TAU); c.fill(); });
  c.fillStyle = dark ? 'rgba(255,255,255,.7)' : 'rgba(20,22,30,.62)'; c.font = `600 21px ${SANS}`; c.textAlign = 'center'; c.fillText(title, x + w / 2, y + 36); c.textAlign = 'left';
}
function wallpaper(c, t) {   // the desktop behind the windows: the open laptop's pink, glowing
  const g = c.createLinearGradient(0, 0, SCR_W, SCR_H); g.addColorStop(0, '#2a1640'); g.addColorStop(.55, '#7a2a5a'); g.addColorStop(1, PINK);
  c.fillStyle = g; c.fillRect(0, 0, SCR_W, SCR_H);
  const r = c.createRadialGradient(SCR_W * (.3 + .05 * Math.sin(t * .3)), SCR_H * .2, 0, SCR_W * .3, SCR_H * .2, SCR_W * .7);
  r.addColorStop(0, 'rgba(255,190,220,.35)'); r.addColorStop(1, 'rgba(255,190,220,0)'); c.fillStyle = r; c.fillRect(0, 0, SCR_W, SCR_H);
  c.fillStyle = 'rgba(255,255,255,.12)'; c.fillRect(0, 0, SCR_W, 34);   // menu bar
  c.fillStyle = 'rgba(255,255,255,.9)'; c.font = `700 18px ${SANS}`; c.fillText('Aayush', 24, 24);
  c.font = `500 18px ${SANS}`; c.textAlign = 'right'; c.fillText('3:14 AM', SCR_W - 24, 24); c.textAlign = 'left';
}
function bar(c, x, y, w, a = .14) { c.fillStyle = `rgba(20,22,30,${a})`; c.beginPath(); c.roundRect(x, y, w, 9, 4.5); c.fill(); }

function resumeWin(c, t, off) {   // off: 0 in place, 1 slid away up
  const x = 196, y = 70 - off * 900, w = 1000, h = 800;
  chrome(c, x, y, w, h, 'Aayush-Badoni-Resume.pdf');
  c.fillStyle = '#d9dae0'; c.fillRect(x, y + 56, w, h - 56);   // the viewer's grey
  const px = x + 170, py = y + 90, pw = 660;   // the page
  c.save(); c.shadowColor = 'rgba(0,0,0,.18)'; c.shadowBlur = 20; c.shadowOffsetY = 6; c.fillStyle = '#fff'; c.fillRect(px, py, pw, 900); c.restore();
  c.save(); c.beginPath(); c.rect(x, y + 56, w, h - 56); c.clip();
  c.fillStyle = '#10131d'; c.font = `600 50px ${SERIF}`; c.fillText(PAGE.name, px + 56, py + 92);
  c.fillStyle = PINK; c.font = `600 17px ${SANS}`; c.fillText(PAGE.role, px + 58, py + 126);
  bar(c, px + 58, py + 146, 170, .1); bar(c, px + 240, py + 146, 130, .1); bar(c, px + 382, py + 146, 150, .1);
  c.fillStyle = 'rgba(20,22,30,.12)'; c.fillRect(px + 56, py + 176, pw - 112, 2);
  let yy = py + 222;
  for (const b of PAGE.blocks) {
    c.fillStyle = '#10131d'; c.font = `700 15px ${MONO}`; c.letterSpacing = '3px'; c.fillText(b.h.toUpperCase(), px + 58, yy); c.letterSpacing = '0px';
    yy += 30;
    if (b.items) for (const it of b.items) { c.fillStyle = '#1d2233'; c.font = `700 19px ${SANS}`; c.fillText(it, px + 58, yy); bar(c, px + 60, yy + 14, 420); bar(c, px + 60, yy + 32, 330); yy += 70; }
    else { bar(c, px + 60, yy - 8, 480); bar(c, px + 60, yy + 12, 400); yy += 46; }
    yy += 16;
  }
  c.restore();
  // the pill, breathing
  const p = .5 + .5 * Math.sin(t * 2.6);
  c.save(); c.translate(x + w / 2, y + h - 64);
  c.shadowColor = `rgba(210,85,120,${.35 + .3 * p})`; c.shadowBlur = 24 + 16 * p;
  c.fillStyle = '#10131d'; c.beginPath(); c.roundRect(-150, -30, 300, 60, 30); c.fill(); c.shadowColor = 'transparent';
  c.fillStyle = '#fff'; c.font = `700 22px ${SANS}`; c.textAlign = 'center'; c.fillText('Click to open  ↗', 0, 8); c.textAlign = 'left';
  c.restore();
}

function wrap(c, text, w) {   // words into lines that fit w (long words break)
  const lines = [];
  for (const para of text.split('\n')) {
    let line = '';
    for (const word of para.split(' ')) {
      const next = line ? `${line} ${word}` : word;
      if (c.measureText(next).width <= w) { line = next; continue; }
      if (line) lines.push(line);
      line = word;
      while (c.measureText(line).width > w) { let k = line.length; while (k > 1 && c.measureText(line.slice(0, k)).width > w) k--; lines.push(line.slice(0, k)); line = line.slice(k); }
    }
    lines.push(line);
  }
  return lines;
}
function mailWin(c, t, s, off, sent) {   // off: 0 in place, 1 still below; sent: 0…1 the fold-and-fly
  const x = 196, y = 70 + off * 900, w = 1000, h = 800;
  const fold = ease(clamp(sent / .45)), fly = ease(clamp((sent - .4) / .45));
  c.save();
  if (sent > 0) {   // shrink toward a point, then fly off up and right as a plane
    const cx = x + w / 2, cy = y + h / 2;
    c.translate(cx + fly * 900, cy - fly * 700); c.rotate(-.5 * fly); c.scale(1 - fold * .82, 1 - fold * .82); c.translate(-cx, -cy);
    c.globalAlpha = 1 - clamp((sent - .7) / .2);
  }
  if (fold < .98) {
    chrome(c, x, y, w, h, 'New Message');
    const row = (label, val, yy, dim) => {
      c.fillStyle = 'rgba(20,22,30,.45)'; c.font = `600 22px ${SANS}`; c.fillText(label, x + 40, yy);
      c.fillStyle = dim ? 'rgba(20,22,30,.32)' : '#10131d'; c.font = `500 22px ${SANS}`;
      let v = val; while (c.measureText(v).width > w - 200 && v.length > 4) v = v.slice(0, -2); if (v !== val) v += '…';
      c.fillText(v, x + 150, yy);
      c.fillStyle = 'rgba(20,22,30,.1)'; c.fillRect(x + 40, yy + 20, w - 80, 2);
    };
    row('To:', 'Aayush Badoni', y + 108);
    row('From:', s.email || 'you@example.com', y + 166, !s.email);
    row('Subject:', `[Portfolio] ${s.topic || 'Hello'} · ${s.name || '…'}`, y + 224, !s.name);
    c.font = `400 26px ${SANS}`;
    const lines = wrap(c, s.msg || '', w - 80), lh = 38, top = y + 290, maxL = Math.floor((h - 260 - 90) / lh);
    const shown = lines.slice(-maxL);
    c.fillStyle = '#1d2233'; shown.forEach((l, i) => c.fillText(l, x + 40, top + i * lh));
    if (!s.msg) { c.fillStyle = 'rgba(20,22,30,.3)'; c.fillText('Your message appears here as you type…', x + 40, top); }
    if (s.focus && !sent && Math.floor(t * 2) % 2 === 0) {   // the caret, in whichever field you're typing
      c.font = s.focus === 'msg' ? `400 26px ${SANS}` : `500 22px ${SANS}`;
      let cx, cy, ch;
      if (s.focus === 'msg') { const last = shown.at(-1) || ''; cx = x + 40 + (s.msg ? c.measureText(last).width : 0) + 3; cy = top + Math.max(0, shown.length - 1) * lh - 26; ch = 34; }
      else { const v = s.focus === 'name' ? `[Portfolio] ${s.topic || 'Hello'} · ${s.name}` : s.email; cx = x + 150 + Math.min(w - 200, c.measureText(v).width) + 3; cy = (s.focus === 'name' ? y + 224 : y + 166) - 22; ch = 30; }
      c.fillStyle = PINK; c.fillRect(cx, cy, 3, ch);
    }
    // the send button lights up once the message could go
    const ok = s.valid;
    c.fillStyle = ok ? PINK : 'rgba(20,22,30,.12)'; c.beginPath(); c.roundRect(x + w - 200, y + h - 92, 160, 56, 28); c.fill();
    c.fillStyle = ok ? '#fff' : 'rgba(20,22,30,.4)'; c.font = `700 22px ${SANS}`; c.textAlign = 'center'; c.fillText(s.sending ? 'Sending…' : 'Send', x + w - 120, y + h - 56); c.textAlign = 'left';
  }
  if (fold > .3) {   // the paper plane it became
    const cx = x + w / 2, cy = y + h / 2, k = 260;
    c.globalAlpha *= clamp((fold - .3) / .3);
    c.fillStyle = '#fff'; c.strokeStyle = 'rgba(20,22,30,.25)'; c.lineWidth = 4; c.lineJoin = 'round';
    c.beginPath(); c.moveTo(cx - k, cy + k * .1); c.lineTo(cx + k, cy - k * .55); c.lineTo(cx - k * .1, cy + k * .55); c.closePath(); c.fill(); c.stroke();
    c.fillStyle = '#e6e2ee'; c.beginPath(); c.moveTo(cx - k * .1, cy + k * .55); c.lineTo(cx + k, cy - k * .55); c.lineTo(cx - k * .2, cy + k * .2); c.closePath(); c.fill(); c.stroke();
  }
  c.restore();
  if (sent > .75) {   // the tick
    const a = ease(clamp((sent - .75) / .25)), cx = SCR_W / 2, cy = SCR_H / 2;
    c.globalAlpha = a;
    c.fillStyle = 'rgba(255,255,255,.95)'; c.beginPath(); c.arc(cx, cy - 30, 90 * (.7 + .3 * a), 0, TAU); c.fill();
    c.strokeStyle = PINK; c.lineWidth = 16; c.lineCap = 'round'; c.lineJoin = 'round';
    c.beginPath(); c.moveTo(cx - 40, cy - 30); c.lineTo(cx - 10, cy); c.lineTo(cx + 44, cy - 62); c.stroke();
    c.fillStyle = '#fff'; c.font = `700 40px ${SANS}`; c.textAlign = 'center'; c.fillText('Sent. Thank you!', cx, cy + 130); c.textAlign = 'left';
    c.globalAlpha = 1;
  }
}

const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

/* the same laptop on the hackathon card (08-hobbies/deck.js): an editor at 3am, code scrolling, the build running.
   makeCodeScreen() → { canvas, draw(t, over?, k?) → true when the picture changed }; over / k: a canvas laid over it
   at opacity k (carry.js fades in the resume screen as the laptop lands) */
const rnd = s => () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
function codeWin(c, t, a) {
  const x = 150, y = 72, w = 1092, h = 776, top = y + 56, LH = 40, sc = t * 48;
  chrome(c, x, y, w, h, 'hackathon · main.js', true);
  c.save(); c.beginPath(); c.rect(x, top, w, h - 56); c.clip();
  c.fillStyle = '#14161e'; c.fillRect(x, top, w, h - 56);
  const cols = [a, '#8fd3ff', '#c3e88d', 'rgba(255,255,255,.55)', '#ff8fb0'];
  c.font = `500 19px ${MONO}`; c.textAlign = 'right';
  for (let r = Math.floor(sc / LH); r < sc / LH + 20; r++) {
    const R = rnd(r * 31 + 7), yy = top + 26 + r * LH - sc;
    c.fillStyle = 'rgba(255,255,255,.22)'; c.fillText(String(r + 1), x + 64, yy + 14);
    let xx = x + 96 + Math.floor(R() * 4) * 36;
    for (let k = 1 + Math.floor(R() * 4); k > 0; k--) { const bw = 50 + R() * 150; c.fillStyle = cols[Math.floor(R() * cols.length)]; c.globalAlpha = .85; c.beginPath(); c.roundRect(xx, yy, bw, 18, 9); c.fill(); xx += bw + 20; }
    c.globalAlpha = 1;
  }
  c.textAlign = 'left';
  const bp = (t % 6) / 4.5, ok = bp >= 1;   // the build: a bar filling, then a green tick
  c.fillStyle = '#0c0d13'; c.fillRect(x, y + h - 80, w, 80);
  c.fillStyle = 'rgba(255,255,255,.1)'; c.fillRect(x, y + h - 80, w, 2);
  c.font = `600 26px ${MONO}`; c.fillStyle = ok ? '#7dff9a' : 'rgba(255,255,255,.75)';
  c.fillText(ok ? '✓ BUILD PASSING' : 'BUILDING…', x + 40, y + h - 30);
  if (!ok) { c.fillStyle = 'rgba(255,255,255,.1)'; c.fillRect(x + 380, y + h - 46, 640, 12); c.fillStyle = a; c.fillRect(x + 380, y + h - 46, 640 * bp, 12); }
  c.restore();
}
export function makeCodeScreen(accent = '#ffb020') {
  const canvas = document.createElement('canvas'); canvas.width = SCR_W; canvas.height = SCR_H;
  const c = canvas.getContext('2d');
  let key = '';
  return {
    canvas,
    draw(now, over = null, k = 0) {
      const t = reduced ? 3 : now, kk = `${Math.floor(t * 15)}|${k.toFixed(2)}`;
      if (kk === key) return false;
      key = kk; wallpaper(c, t); codeWin(c, t, accent);
      if (over && k > 0) { c.globalAlpha = k; c.drawImage(over, 0, 0, SCR_W, SCR_H); c.globalAlpha = 1; }
      return true;
    },
  };
}

export function makeScreen() {
  const canvas = document.createElement('canvas'); canvas.width = SCR_W; canvas.height = SCR_H;
  const c = canvas.getContext('2d');
  const s = { mode: 0, m: 0, topic: '', name: '', email: '', msg: '', focus: null, valid: false, sending: false, sent: 0, sentAt: -1 };
  let key = '', lastT = 0;
  return {
    canvas, state: s,
    set(p) { Object.assign(s, p); },
    fly() { s.sentAt = reduced ? lastT - 1.6 : lastT; },   // play the fold-and-fly from now (reduced motion: straight to the tick)
    reset() { s.sentAt = -1; },
    draw(now) {
      const dt = Math.min(.1, now - lastT); lastT = now;
      const t = reduced ? 0 : now;   // reduced motion: no breathing pill, no blink; the picture only changes with the words
      s.m = reduced ? s.mode : s.m + (s.mode - s.m) * clamp(dt * 5); if (Math.abs(s.mode - s.m) < .002) s.m = s.mode;
      const sent = s.sentAt < 0 ? 0 : clamp((now - s.sentAt) / 1.6);
      const moving = s.m !== s.mode || (sent > 0 && sent < 1);
      // only redraw when something visible changes: words, the caret's blink, the pill's breath (15fps), a slide
      const k = [s.m.toFixed(3), s.topic, s.name, s.email, s.msg, s.focus, s.valid, s.sending, sent.toFixed(3),
        s.mode ? Math.floor(t * 2) % 2 : Math.floor(t * 15)].join('|');
      if (k === key && !moving) return false;
      key = k;
      wallpaper(c, t);
      const m = ease(s.m);
      if (m < 1) resumeWin(c, t, m);
      if (m > 0) mailWin(c, t, s, 1 - m, sent);
      return true;
    },
  };
}
