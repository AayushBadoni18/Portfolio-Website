/* ═════════════════════════════════════════════════════════════
   05 · The showreel player: a frosted liquid-glass panel that opens out of the button you pressed as a
   growing circle, plays the project's reel once, and closes down to a point when it ends (or when the
   glass cross, top right, is pressed). Nothing else: no timeline, no timer, no pause.
   The reels live in public/reels/<id>.html. Each exposes window.__R = { render(t), DUR, READY };
   loaded with ?host, the reel doesn't run its own loop, so this player owns the clock and knows when it's done.
   Nothing loads until someone asks: the iframe is made on open and emptied on close. While it loads, the reel's
   first frame (public/reels/<id>-poster.webp) sits under the spinner, so slow connections see the reel's opening, not a black box.
     openReel(id, { title, from, accent })   from = the element it opens out of (and closes back into)
   Esc closes too.
   ═════════════════════════════════════════════════════════════ */
import '../02-navigation/glass.css';   // the .lg surface (also loaded by the nav; importing twice is free)
import './reel.css';
import { liquidGlass } from '../02-navigation/glass.js';

const BASE = `${import.meta.env.BASE_URL || '/'}reels/`;
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

let ui = null;   // the panel, built once
function build() {
  const root = document.createElement('div');
  root.className = 'rl-root';
  root.innerHTML = `
    <div class="rl-scrim"></div>
    <section class="rl" role="dialog" aria-modal="true">
      <div class="rl-screen">
        <iframe class="rl-frame" title="" tabindex="-1"></iframe>
        <div class="rl-load"><i></i></div>
      </div>
      <button type="button" class="rl-x" aria-label="Close the reel"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 7l10 10M17 7L7 17"/></svg></button>
    </section>`;
  document.body.appendChild(root);
  const $ = s => root.querySelector(s);
  const win = $('.rl'), x = $('.rl-x');
  liquidGlass(win, { bezel: 12, scale: 60 });
  liquidGlass(x, { bezel: 8, scale: 40, radius: 22 });
  return { root, win, x, frame: $('.rl-frame') };
}

/* ── the one reel that's open ── */
let S = null;

export function openReel(id, { title = '', from = null, accent = '#8d7bff' } = {}) {
  if (!ui) wire((ui = build()));
  if (S) { if (S.id === id) return; close(true); }
  S = { id, from, R: null, t: 0, raf: 0, last: 0 };
  const { root, win, frame } = ui;
  root.style.setProperty('--rl-accent', accent);
  root.style.setProperty('--rl-poster', `url("${BASE}${id}-poster.webp")`);   // the reel's first frame (~5–90 KB), shown while the reel itself loads
  win.setAttribute('aria-label', `${title} showreel`);
  frame.title = `${title}: showreel`;
  root.classList.remove('is-ready');
  root.classList.add('is-open');
  iris(win, from, false);
  // load the reel (only now), then take over its clock
  const ticket = S;
  frame.onload = async () => {
    const R = frame.contentWindow?.__R;
    if (!R || S !== ticket) return;
    await R.READY;
    if (S !== ticket) return;
    S.R = R;
    root.classList.add('is-ready');
    S.last = performance.now();
    loop();
  };
  frame.src = `${BASE}${id}.html?host`;
  setTimeout(() => ui.x.focus({ preventScroll: true }), 60);
}

/* a circle centred on the button: from a point to the whole panel (open), or back to a point (close) */
function iris(win, from, back) {
  if (reduced) { if (back) finishClose(); return; }
  const b = win.getBoundingClientRect();
  const a = from?.isConnected ? from.getBoundingClientRect() : null;
  // the point: the button's centre, kept on the panel's edge if the button sits outside it
  const px = a?.width ? a.left + a.width / 2 - b.left : b.width / 2;
  const py = a?.width ? a.top + a.height / 2 - b.top : b.height / 2;
  const r = Math.hypot(Math.max(px, b.width - px), Math.max(py, b.height - py));
  const at = `at ${px.toFixed(1)}px ${py.toFixed(1)}px`;
  const shut = `circle(0px ${at})`, open = `circle(${r.toFixed(1)}px ${at})`;
  const anim = win.animate(
    back ? [{ clipPath: open }, { clipPath: shut }] : [{ clipPath: shut }, { clipPath: open }],
    { duration: back ? 560 : 720, easing: back ? 'cubic-bezier(.55,0,.75,.2)' : 'cubic-bezier(.2,.8,.2,1)', fill: 'both' });
  anim.onfinish = () => { if (back) finishClose(); anim.cancel(); };
}

function loop() {
  if (!S || !S.R) return;
  const now = performance.now(), dt = Math.min(0.1, (now - S.last) / 1000); S.last = now;
  S.t += dt;
  if (S.t >= S.R.DUR) {   // played to the end: hold the last frame a beat, then close to a point
    S.R.render(S.R.DUR - 1e-3);
    const ticket = S;
    S.endTimer = setTimeout(() => { if (S === ticket) close(); }, reduced ? 300 : 900);
    return;
  }
  S.R.render(S.t);
  S.raf = requestAnimationFrame(loop);
}

function close(instant = false) {
  if (!S || S.closing) return;
  cancelAnimationFrame(S.raf); clearTimeout(S.endTimer);
  S.closing = true;
  ui.root.classList.add('is-closing');
  if (instant) { finishClose(); return; }
  iris(ui.win, S.from, true);
}
function finishClose() {
  if (!ui) return;
  const from = S?.from;
  ui.root.classList.remove('is-open', 'is-ready', 'is-closing');
  ui.frame.onload = null; ui.frame.src = 'about:blank';   // unload the reel: its canvases and fonts go with it
  S = null;
  if (from?.isConnected && document.activeElement && ui.root.contains(document.activeElement)) from.focus({ preventScroll: true });
}

function wire(u) {
  u.x.addEventListener('click', () => close());
  u.root.querySelector('.rl-scrim').addEventListener('click', () => close());
  addEventListener('keydown', e => { if (S && e.key === 'Escape') { e.preventDefault(); close(); } });
}
