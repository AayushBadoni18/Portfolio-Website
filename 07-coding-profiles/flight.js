/* ═════════════════════════════════════════════════════════════
   07 · The camera flight into the grid (after cp-v4's "camera into bento").
   The real tiles hang in 3D like a set. Scrolling flies a camera through it: push in on Codeforces and
   ride its graph, whip to LeetCode, crane to HackerRank, a long low whip to CodeChef, on through the rest,
   pull back wide, then every tile flies home into the bento and the glass forms under them.
   The scroll scrubs it (eased, so it glides); a tile plays its own entrance the first time the camera reaches it.
   At the end every transform comes off, so what's left is exactly the plain grid.
   Desktop and tablet only; phones and reduced motion keep the plain entrance.
   cameraFlight({ fly, stick, panel, grid, glass, hud, tiles, setIn }) → { on }
   ═════════════════════════════════════════════════════════════ */
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lerp = (a, b, k) => a + (b - a) * k;
const damp = (a, b, l, dt) => a + (b - a) * (1 - Math.exp(-l * dt));
const smooth = t => t * t * (3 - 2 * t);
const EASE = {
  io3: t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2,
  expo: t => t <= 0 ? 0 : t >= 1 ? 1 : t < .5 ? Math.pow(2, 20 * t - 10) / 2 : (2 - Math.pow(2, -20 * t + 10)) / 2,
  sine: t => -(Math.cos(Math.PI * t) - 1) / 2,
};

import { schedule } from '../shared/frame.js';
import { onGrid } from '../shared/stepped.js';

export const FLY = {
  len: 3.4,          // flight length, in screen heights of scrolling
  persp: 1300,       // camera lens (px)
  follow: 5.5,       // how quickly the camera catches up with the scroll
  hold: .45,         // then the finished grid stays locked in, pinned, for this many screen heights (either way)
  dwell: .3,         // extra scroll (screen heights) at each tile the camera stops on: it slows there, never stops,
  sigma: .025,       //   so a tile is hard to overshoot but the scroll always moves something. sigma: how wide the slow zone is
};
// where each tile hangs in the set: x, y, z in grid widths from Codeforces' centre, then its turn ry, rx (deg)
export const SET = {
  cf: [0, 0, 0, 0, 0], lc: [.78, -.02, -.25, -20, 0], hr: [.70, .43, -.06, -12, 6], cc: [-.80, -.01, -.24, 20, 0],
  tot: [-.74, .43, -.05, 12, 6], hm: [.05, .64, .06, 0, -6], gh: [0, -.6, -.3, 0, 10],
};
const LABEL = { cf: '01 — Codeforces', lc: '02 — LeetCode', hr: '03 — HackerRank', cc: '04 — CodeChef', tot: '05 — Across platforms', hm: '06 — Activity', gh: '07 — GitHub' };
// the shots: [scroll progress, what the camera looks at, its offsets (x, y, z in grid widths; d px toward(−)/away(+); rx, ry, rz deg), ease into it, focus]
const SHOTS = [
  [0, 'set', { y: .1, d: 1500, rx: 10, ry: -8 }, 'io3', null],
  [.10, 'cf', { x: -.1, y: -.04, d: -120, rx: 3, ry: 12, rz: -1.5 }, 'io3', 'cf'],
  [.22, 'cf', { x: .1, y: .08, d: -180, rx: 9, ry: -10, rz: 1 }, 'sine', 'cf'],       // riding along the graph
  [.30, 'lc', { d: -120, rx: 2, ry: 24 }, 'expo', 'lc'],                               // whip
  [.38, 'lc', { x: -.03, y: .09, d: -250, ry: 30, rz: -2 }, 'io3', 'lc'],             // into the badges
  [.47, 'hr', { d: -200, rx: -12, ry: 6 }, 'io3', 'hr'],                               // crane down
  [.57, 'cc', { d: -260, rx: -10, ry: -24, rz: 1.5 }, 'expo', 'cc'],                  // long whip, low angle
  [.65, 'tot', { d: -180, rx: -4, ry: -10 }, 'io3', 'tot'],
  [.73, 'hm', { d: 160, rx: 6, ry: 4 }, 'io3', 'hm'],
  [.80, 'gh', { d: -120, rx: -14 }, 'io3', 'gh'],                                      // crane up
  [.87, 'set', { y: .09, d: 2250, rx: 12, ry: -8 }, 'expo', 'all'],                    // the wide shot
  [.95, 'grid', {}, 'expo', 'all'],                                                    // tiles home, head-on, all in view
  [1, 'home', {}, 'io3', 'all'],                                                       // settle onto the page
];
const COLLECT = [.87, .008, .07];   // tiles fly home: start, stagger, duration
const GLASS = [.9, .98];            // the glass forms under them

export function cameraFlight({ fly, stick, panel, grid, glass, hud, tiles, setIn }) {
  const section = fly.closest('section');
  const mq = matchMedia('(min-width: 768px) and (prefers-reduced-motion: no-preference)');
  let on = false, W = 1, L = 1, C = { x: 0, y: 0 }, slot = {}, P = {}, cams = [], first = {};
  let p = -1, raf = 0, last = 0, done = false, prev = null, mb = 0, skipUntil = 0;
  const F = tiles.map(t => ({ ...t, f: 0, filt: '', op: '' }));

  // scroll → flight progress: scroll px per unit of flight is denser round each tile stop (a gaussian slow zone)
  const M = 600, S = new Float32Array(M + 1);
  {
    const stops = SHOTS.filter(s => s[4] && s[4] !== 'all').map(s => s[0]);
    const A = FLY.dwell / FLY.len / (FLY.sigma * Math.sqrt(Math.PI));
    for (let j = 1; j <= M; j++) {
      const q = (j - .5) / M; let w = 1;
      for (const at of stops) w += A * Math.exp(-(((q - at) / FLY.sigma) ** 2));
      S[j] = S[j - 1] + w / M;
    }
  }
  const toP = u => {   // u: 0..1 of the flight's scroll length
    const s = u * S[M]; let lo = 0, hi = M;
    while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (S[mid] <= s) lo = mid; else hi = mid; }
    return (lo + clamp((s - S[lo]) / (S[hi] - S[lo] || 1))) / M;
  };

  function measure() {
    W = grid.offsetWidth;
    const vh = innerHeight;
    L = FLY.len * vh * S[M]; fly.style.setProperty('--fly-len', `${L + FLY.hold * vh}px`);
    // grid space: px from the grid's top-left, untransformed (offset* ignore transforms)
    for (const t of F) slot[t.id] = { x: t.el.offsetLeft + t.el.offsetWidth / 2, y: t.el.offsetTop + t.el.offsetHeight / 2, w: t.el.offsetWidth / 2, h: t.el.offsetHeight / 2 };
    const A = slot.cf;
    for (const [id, s] of Object.entries(SET)) P[id] = { x: A.x + s[0] * W, y: A.y + s[1] * W, z: s[2] * W, ry: s[3], rx: s[4] };
    // pinned just under where the nav bar rests (it tucks away, but comes back when reached for):
    // centred in the room if the panel fits, else its top edge there and the rest shows once the pin lets go
    const head = document.querySelector('.nav'), bar = head?.querySelector('.nav-bar');
    const top0 = bar ? parseFloat(getComputedStyle(head).top) + bar.offsetHeight + 12 : 12, room = vh - top0, h = stick.offsetHeight;
    const top = h <= room ? top0 + (room - h) / 2 : top0;
    stick.style.top = `${top}px`; stick.style.setProperty('--stick-top', `${top}px`);
    // the screen's centre in grid space while the panel is pinned
    const gx = panel.offsetLeft + grid.offsetLeft, gy = panel.offsetTop + grid.offsetTop, sl = stick.getBoundingClientRect().left;
    C = { x: innerWidth / 2 - sl - gx, y: vh / 2 - top - gy };
    const ps = Object.values(P), setC = { x: (Math.min(...ps.map(q => q.x)) + Math.max(...ps.map(q => q.x))) / 2, y: (Math.min(...ps.map(q => q.y)) + Math.max(...ps.map(q => q.y))) / 2, z: 0 };
    const fit = Math.min(innerWidth * .92 / W, vh * .9 / grid.offsetHeight), gridC = { x: W / 2, y: grid.offsetHeight / 2, z: 0 };
    cams = SHOTS.map(([at, look, o, ease, focus]) => {
      const T = look === 'set' ? setC : look === 'grid' ? gridC : look === 'home' ? { ...C, z: 0 } : P[look];
      // a push-in never comes closer than keeps the tile whole in frame (tiles are full width on tablets)
      const el = tiles.find(t => t.id === look)?.el, room = el ? Math.min(innerWidth * .94 / (el.offsetWidth + 2 * Math.abs(o.x || 0) * W), vh * .9 / (el.offsetHeight + 2 * Math.abs(o.y || 0) * W)) : Infinity;
      const d = look === 'grid' ? FLY.persp / Math.min(1, fit) - FLY.persp : look === 'home' ? 0 : Math.max(o.d ?? 0, FLY.persp / room - FLY.persp);
      return { at, ease: EASE[ease], focus, x: T.x + (o.x || 0) * W, y: T.y + (o.y || 0) * W, z: (T.z || 0) + (o.z || 0) * W, d, rx: o.rx || 0, ry: o.ry || 0, rz: o.rz || 0 };
    });
    first = {};
    for (const c of cams) if (c.focus && c.focus !== 'all' && first[c.focus] === undefined) first[c.focus] = c.at;
    for (const t of F) first[t.id] ??= COLLECT[0];
  }

  function camAt(q) {
    let i = 0; while (i < cams.length - 2 && q >= cams[i + 1].at) i++;
    const a = cams[i], b = cams[i + 1], u = b.ease(clamp((q - a.at) / (b.at - a.at))), c = {};
    for (const k of ['x', 'y', 'z', 'd', 'rx', 'ry', 'rz']) c[k] = lerp(a[k], b[k], u);
    c.focus = u < .5 ? a.focus : b.focus;
    return c;
  }

  function render(dt, fr = fly.getBoundingClientRect()) {   // fr: the flight's rect (measured in the shared read pass when scrolling)
    if (p >= 1) {   // home: hand the plain grid back
      if (!done) {
        done = true;
        for (const t of F) t.el.style.transition = 'none';   // snap home (a jump past the flight shouldn't drift back through the tiles' own transitions)
        section.classList.remove('pf-flying');
        for (const t of F) t.el.style.zIndex = '';
        for (const t of F) { for (const v of ['--fly', '--dof', '--op', '--rim']) t.el.style.removeProperty(v); t.filt = t.op = ''; t.soft = false; t.el.classList.remove('pf-soft'); onGrid(t.el); setIn(t, true); }
        grid.offsetWidth; for (const t of F) t.el.style.transition = '';
        glass.style.removeProperty('--glass'); glass.style.visibility = ''; hud.classList.remove('on'); prev = null;
      }
      return false;
    }
    done = false; section.classList.add('pf-flying');
    const c = camAt(p);
    const cam = `translate3d(${C.x.toFixed(1)}px,${C.y.toFixed(1)}px,0) perspective(${FLY.persp}px) translateZ(${(-c.d).toFixed(1)}px) rotateX(${c.rx.toFixed(2)}deg) rotateY(${c.ry.toFixed(2)}deg) rotateZ(${c.rz.toFixed(2)}deg) translate3d(${(-c.x).toFixed(1)}px,${(-c.y).toFixed(1)}px,${(-c.z).toFixed(1)}px)`;
    const G = new DOMMatrix(cam), depth = [];

    // motion blur from how fast the camera is moving (whips smear, slow drifts stay sharp)
    let v = 0;
    if (prev && dt > 0) v = (Math.abs(c.x - prev.x) + Math.abs(c.y - prev.y) + Math.abs(c.z - prev.z) + Math.abs(c.d - prev.d) * .3 + (Math.abs(c.rx - prev.rx) + Math.abs(c.ry - prev.ry)) * 14) / dt;
    prev = c;
    mb = damp(mb, clamp((v - 1400) / 320, 0, 9), 14, dt);

    const arrive = smooth(clamp(1 - fr.top / innerHeight));   // the set fades up as it arrives
    let busy = mb > .05;
    F.forEach((t, i) => {
      // home: from the set into its slot
      const k = EASE.expo(clamp((p - COLLECT[0] - i * COLLECT[1]) / COLLECT[2])), s = P[t.id], o = slot[t.id], r = 1 - k;
      t.el.style.setProperty('--rim', r.toFixed(3));   // its liquid-glass rim, while it's in the air
      const M = new DOMMatrix().translateSelf(o.w - o.x, o.h - o.y).multiplySelf(G).translateSelf(o.x, o.y);
      if (k < 1) M.translateSelf((s.x - o.x) * r, (s.y - o.y) * r, s.z * r).rotateAxisAngleSelf(0, 1, 0, s.ry * r).rotateAxisAngleSelf(1, 0, 0, s.rx * r);
      M.translateSelf(-o.w, -o.h);
      t.el.style.setProperty('--fly', M.toString());
      depth.push([G.multiply(new DOMMatrix().translateSelf(o.x, o.y)).multiply(k < 1 ? new DOMMatrix().translateSelf((s.x - o.x) * r, (s.y - o.y) * r, s.z * r) : new DOMMatrix()).m44, t]);
      // depth of field: the tile in shot is sharp, the rest soft and dim
      const want = c.focus === 'all' ? 1 : c.focus === t.id ? 1 : c.focus ? 0 : .45;
      t.f = damp(t.f, want, 6, dt); if (Math.abs(want - t.f) > .01) busy = true; else t.f = want;
      const blur = Math.round(((1 - t.f) * 6 + mb) * 4) / 4, bright = (.5 + .5 * t.f).toFixed(2);
      const filt = blur < .25 && bright === '1.00' ? 'none' : `blur(${blur}px) brightness(${bright})`;
      if (filt !== t.filt) { t.filt = filt; t.el.style.setProperty('--dof', filt); }
      // a soft (blurred) tile holds its little animations still: the blur is then drawn once and reused, not redone every frame
      const soft = blur >= 1; if (soft !== t.soft) { t.soft = soft; t.el.classList.toggle('pf-soft', soft); if (!soft) onGrid(t.el); }
      const op = arrive >= .999 ? '1' : arrive.toFixed(3);
      if (op !== t.op) { t.op = op; t.el.style.setProperty('--op', op); }
      setIn(t, p >= first[t.id] - .03);
    });
    // nearer tiles on top: w grows with distance from the lens, so the farthest is drawn first
    depth.sort((a, b) => b[0] - a[0]).forEach(([, t], i) => { const z = String(i + 1); if (t.el.style.zIndex !== z) t.el.style.zIndex = z; });
    const g = smooth(clamp((p - GLASS[0]) / (GLASS[1] - GLASS[0])));
    glass.style.setProperty('--glass', g.toFixed(3));
    glass.style.visibility = g > 0 ? '' : 'hidden';   // unformed: at opacity 0 its refraction still ran over the whole panel every frame
    const lab = c.focus && c.focus !== 'all' ? LABEL[c.focus] : '';
    if (lab) hud.textContent = lab;
    hud.classList.toggle('on', !!lab);
    return busy;
  }

  const job = { read: () => fly.getBoundingClientRect(), write: (now, fr) => frame(now, fr) };
  function frame(now, fr) {
    if (!on) { raf = 0; return; }   // switched to the plain grid while this frame was queued
    const dt = Math.min(.05, (now - last) / 1000); last = now;
    const skip = performance.now() < skipUntil;   // a nav jump glides past the flight with the grid already built
    const target = skip ? 1 : toP(clamp(-fr.top / L));
    p = p < 0 || skip ? target : damp(p, target, FLY.follow, dt);
    if (Math.abs(target - p) < .0004) p = target;
    const busy = render(dt, fr);
    if (p !== target || busy) schedule(job); else raf = 0;
  }
  const wake = () => { if (on && !raf) { last = performance.now(); raf = 1; schedule(job); } };

  function set() {
    const want = mq.matches;
    if (want === on) { if (on) { measure(); prev = null; wake(); } return; }
    on = want; fly.classList.toggle('on', on);
    if (on) { p = -1; done = false; measure(); wake(); }
    else {   // back to the plain grid (phones, reduced motion)
      raf = 0; p = 1; done = false; render(0);
    }
  }
  addEventListener('scroll', wake, { passive: true });
  addEventListener('resize', set);
  new ResizeObserver(() => { if (on) { measure(); prev = null; wake(); } }).observe(grid);   // numbers and fonts landing change the tiles' sizes
  mq.addEventListener('change', set);
  set();
  // the nav's Profiles link lands in the hold: the grid built, nothing to scroll through
  section.navY = () => { if (!on) return null; skipUntil = performance.now() + 1800; wake(); return fly.getBoundingClientRect().top + scrollY + L + innerHeight * FLY.hold / 2; };   // mid-hold: room to scroll either way
  fly._seek = q => { p = q; prev = null; render(0); };   // for checking a shot without scrolling (devtools)
  return { get on() { return on; } };
}
