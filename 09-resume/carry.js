/* ═════════════════════════════════════════════════════════════
   09 · The laptop hand-off. The hackathon card's laptop is the real 3D laptop (deck.js builds it from
   laptop.js, like Resume's). As you scroll past the deck it lifts out of the card, is carried down the page and lands
   on Resume's laptop, its screen turning from the code into the resume as it lands; then Resume's takes over.
   Its canvas really leaves the card: it moves into a fixed full-screen layer for the flight and goes home after.
   Scrubbed by the scroll both ways, from deck.liftY() to where Resume pins (dock().y).
     carryLaptop(deck, dock, setArrive)
       deck       mountDeck's return: { liftY(), lap: { canvas, home, L, carry(on, screen, k) } }
       dock()     { y, at(): Resume's laptop on screen { x, y, w }, screen: Resume's screen canvas }
       setArrive  fn(0..1): how far Resume's laptop has faded in
   Reduced motion: no flight; each laptop stays where it is.
   ═════════════════════════════════════════════════════════════ */
const CARRY = {
  lift: .2,          // share of the trip spent lifting out of the card
  rise: 30,          // px it rises while lifting
  grow: .1,          // how much bigger it gets as it lifts
  arc: .07,          // how far (screen heights) the path bows up mid-flight
  swap: [.78, .97],  // share of the trip where it crossfades into Resume's laptop
};
const clamp = v => Math.min(1, Math.max(0, v));
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const ease = x => x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
const mix = (a, b, k) => a + (b - a) * k;
import { schedule } from '../shared/frame.js';

export function carryLaptop(deck, dock, setArrive) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) { setArrive(1); return; }
  const { lap } = deck, cv = lap.canvas;
  const sky = document.createElement('div');
  sky.setAttribute('aria-hidden', 'true');
  Object.assign(sky.style, { position: 'fixed', inset: 0, zIndex: 3, pointerEvents: 'none', display: 'none' });
  document.body.append(sky);

  let p = 0, raf = 0, flying = false, K = 0, rel = { w: 0, dy: 0 };
  // everything it measures, read in the shared frame's read pass (dock() measures Resume's stage on every call: once a frame)
  const measure = () => {
    const d = dock(), a = deck.liftY();
    p = d.y > a ? clamp((scrollY - a) / (d.y - a)) : 0;
    return { d, to: flying ? d.at() : null, h: lap.home.getBoundingClientRect(), c: cv.getBoundingClientRect() };
  };
  const job = { read: measure, write: (now, M) => frame(M) };

  function frame(M) {
    raf = 0;
    const L = lap.L, out = p > 0 && p < 1 && !!L, arrive = smooth(CARRY.swap[0], CARRY.swap[1], p);
    setArrive(L ? arrive : 1);
    if (out !== flying) {
      flying = out;
      if (out) {
        // how big it is in the card: its projected width per (zoom × canvas height) is the same in any canvas
        // (both on-screen sizes: the card's 3D perspective magnifies the layer, so its CSS height won't do)
        const r = L.rect(), h = lap.home.getBoundingClientRect();
        K = r.w / (L.zoomLevel * h.height);
        rel = { w: r.w / h.width, dy: (r.y - (h.top + h.height / 2)) / h.height };
        sky.append(cv); Object.assign(cv.style, { width: '100vw', height: '100vh' }); sky.style.display = '';
      } else {
        cv.style.cssText = ''; lap.home.append(cv); sky.style.display = 'none'; L.pose({ x: 0, ry: -.16 });
      }
      lap.carry(out);
      M = null;   // it just moved layers: measure again (only on take-off and landing)
    }
    if (!out) return;
    if (!M) M = measure();
    const { d, to, h, c } = M;
    const lift = smooth(0, CARRY.lift, p), m = ease(clamp((p - CARRY.lift) / (1 - CARRY.lift)));
    const from = { x: h.left + h.width / 2, y: h.top + h.height * (.5 + rel.dy), w: h.width * rel.w * (1 + CARRY.grow * lift) };
    const x = mix(from.x, to.x, m), w = mix(from.w, to.w, m);
    const y = mix(from.y, to.y, m) - CARRY.rise * lift * (1 - m) - Math.sin(m * Math.PI) * innerHeight * CARRY.arc;
    L.zoom(w / (K * innerHeight));
    // turn toward the angle Resume's laptop is seen at (it floats off-centre), so they match when one replaces the other
    const R = d.laptop?.posed;
    if (R) L.pose({ x: R.x * m, ry: mix(-.16, R.ry, m) });
    // the laptop draws round the canvas's middle (plus its float): shift the canvas so its centre lands on x, y
    const r = L.rect(c), ox = r ? r.x - (c.left + c.width / 2) : 0, oy = r ? r.y - (c.top + c.height / 2) : 0;
    cv.style.transform = `translate(${(x - ox - innerWidth / 2).toFixed(1)}px,${(y - oy - innerHeight / 2).toFixed(1)}px)`;
    cv.style.opacity = (1 - smooth(CARRY.swap[0] + .06, CARRY.swap[1], p)).toFixed(3);
    lap.carry(true, d.screen, smooth(CARRY.swap[0] - .2, CARRY.swap[0] + .05, p));   // its screen turns into the resume
    raf = 1; schedule(job);
  }
  const update = () => { if (!raf) { raf = 1; schedule(job); } };
  addEventListener('scroll', update, { passive: true }); addEventListener('resize', update);
  update();
}
