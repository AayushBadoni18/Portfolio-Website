/* ═════════════════════════════════════════════════════════════
   08 · Off the clock, v2: a deck of five 3D cards.
   Each card is a living scene (scenes.js) with its words and a sticker floating above it in layers.
     hover    the top card leans toward the cursor (eased) and its layers lift apart; a glare and a holo sheen follow
     deal     drag the top card off either side (or ← →, the round buttons) and it goes to the back of the deck;
              a name in the list pulls that card out and onto the top
     arrive   the deck is dealt in, card by card, when it scrolls into view
   mountDeck(section)
   ═════════════════════════════════════════════════════════════ */
import './deck.css';
import '../02-navigation/glass.css';
import { liquidGlass } from '../02-navigation/glass.js';
import { sectionHeading, playHeading } from '../02-navigation/heading.js';
import { OFF, HOBBIES, DRAWINGS } from './hobbies.js';
import { ART } from './offclock.js';
import { makeScene, pauseMedia, warmMedia, SW, GALLERY_T } from './scenes.js';
import { makeLaptop } from '../09-resume/laptop.js';
import { makeCodeScreen } from '../09-resume/screen.js';
import { schedule, beat } from '../shared/frame.js';

export const DECK = {
  tilt: 16,        // most the top card leans (deg)
  follow: .1,      // how quickly the lean follows the cursor (share of the gap closed per frame)
  // x, y, z (px at the 380px card), turn (deg), top card down. The rest sit well back (−150) so the top card's lean
  // (its corners swing ~125 back at full tilt) never cuts into the card behind it
  pile: [[0, 0, 0, 0], [42, -46, -150, 3.5], [60, -64, -190, -2.5], [76, -80, -230, 5], [90, -94, -270, -4]],
  throw: 120,      // px of drag that deals the card
  deal: 820,       // ms for a card to go round the deck
  step: .8,        // screen heights of scroll per card while the deck is pinned
};
const ARROW = d => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d < 0 ? 'M15 5l-7 7 7 7' : 'M9 5l7 7-7 7'}"/></svg>`;

export function mountDeck(section) {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  section.classList.add('dk');
  section.innerHTML = `
    ${sectionHeading(OFF, 'dk-head')}
    <div class="dk-track"><div class="dk-stage">
      <div class="dk-deck" tabindex="0" aria-label="Off the clock, a deck of five cards. Left and right arrow keys deal them.">
        ${HOBBIES.map((h, i) => `
          <article class="dk-card" style="--a:${h.a}" data-i="${i}" aria-label="${h.title}">
            <div class="dk-body">
              <div class="dk-art" style="--z:0"></div>
              <span class="dk-shade" style="--z:1"></span>
              <span class="dk-holo" style="--z:2"></span>
              <span class="dk-glare" style="--z:3"></span>
              <span class="dk-edge" style="--z:4"></span>
              <span class="dk-tag" style="--z:60">${h.tag}</span>
              <div class="dk-text" style="--z:46"><h3>${h.title}</h3><p>${h.line}</p>${h.id === 'draw' ? '<button class="dk-open" type="button">See the drawings <span aria-hidden="true">↗</span></button>' : ''}</div>
              <svg class="dk-sticker art-${h.art}" style="--z:95" viewBox="0 0 120 90" aria-hidden="true">${ART[h.art]}</svg>
              ${h.art === 'flag' ? '<div class="dk-lap" style="--z:70"><canvas aria-hidden="true"></canvas></div>' : ''}
            </div>
          </article>`).join('')}
      </div>
      <div class="dk-side">
        <ul class="dk-list">
          ${HOBBIES.map((h, i) => `<li><button type="button" data-go="${i}" style="--a:${h.a}"><i aria-hidden="true"></i><span class="dk-lt">${h.title}</span><span class="dk-lg">${h.tag}</span><span class="dk-ll">${h.line}</span></button></li>`).join('')}
        </ul>
        <div class="dk-ctrl">
          <button class="dk-btn" type="button" data-dir="-1" aria-label="Previous card">${ARROW(-1)}</button>
          <button class="dk-btn" type="button" data-dir="1" aria-label="Next card">${ARROW(1)}</button>
          <p class="dk-hint">scroll, or throw the top card off the deck</p>
        </div>
      </div>
    </div></div>
    <dialog class="dk-gal" aria-label="Drawings by Aayush">
      <button class="dk-gal-x" type="button" aria-label="Close"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button>
      <div class="dk-gal-strip">${DRAWINGS.map(d => `<figure><img src="${d.src}" alt="${d.title}, drawn by Aayush" loading="lazy" decoding="async"><figcaption><b>${d.title}</b><span>${d.from}</span></figcaption></figure>`).join('')}</div>
      <div class="dk-gal-nav"><button class="dk-btn" type="button" data-g="-1" aria-label="Previous drawing">${ARROW(-1)}</button><button class="dk-btn" type="button" data-g="1" aria-label="Next drawing">${ARROW(1)}</button></div>
    </dialog>`;
  playHeading(section.querySelector('.dk-head'), { eyebrow: OFF.eyebrow, from: 0.85, to: 0.35 });
  section.querySelectorAll('.dk-btn').forEach(b => liquidGlass(b, { bezel: 6, scale: 22 }));

  const deck = section.querySelector('.dk-deck'), go = [...section.querySelectorAll('[data-go]')];
  const cards = [...section.querySelectorAll('.dk-card')].map((el, i) => ({ el, i, body: el.querySelector('.dk-body'), scene: makeScene(HOBBIES[i].art, HOBBIES[i].a) }));
  cards.forEach(c => { c.el.querySelector('.dk-art').append(c.scene.canvas); c.scene.draw(3.6); });   // stills until a card comes to the top
  let order = cards.map(c => c.i);   // order[0] is the top card
  // the deck is sized by CSS (big); the pile's offsets, the layers' depth and the scenes' pixels all scale with it
  let S = 1;
  const pileT = k => { const [x, y, z, r] = DECK.pile[Math.min(k, DECK.pile.length - 1)]; return `translate3d(${x * S}px,${y * S}px,${z * S}px) rotateZ(${r}deg)`; };
  const fit = () => {
    const s = deck.offsetWidth / SW; if (!s || Math.abs(s - S) < .01) return;
    S = s; deck.style.setProperty('--s', S.toFixed(3)); cards.forEach(c => c.scene.size(S));
    if (dealt) order.forEach((id, k) => { cards[id].el.style.transform = pileT(k); });
  };
  new ResizeObserver(fit).observe(deck);

  function layout() {
    order.forEach((id, k) => {
      const c = cards[id];
      c.el.style.transform = pileT(k); c.el.style.setProperty('--k', k);
      c.el.classList.toggle('top', !k); c.el.toggleAttribute('inert', !!k);
      if (k) for (const v of ['--rx', '--ry', '--on', '--lift']) c.body.style.removeProperty(v);
    });
    go.forEach(b => b.setAttribute('aria-current', String(+b.dataset.go === order[0])));
    pauseMedia();   // the gears clip plays again only while its card is the one being drawn
    section.style.setProperty('--glow', HOBBIES[order[0]].a);
  }

  // dealing: the top card goes round to the back, or the bottom card comes back onto the top.
  // Only ever one step at a time, so the order stays a rotation and order[0] is always the card the scroll asks for
  let busy = false;
  const arc = (el, frames) => el.animate(frames, { duration: reduced ? 1 : DECK.deal, easing: 'cubic-bezier(.45,.05,.25,1)' }).finished.finally(() => { busy = false; sync(); });
  function deal(dir = 1, from = pileT(0)) {
    if (busy) return; busy = true;
    const c = cards[order[0]]; order = [...order.slice(1), order[0]]; layout();
    arc(c.el, [{ transform: from }, { transform: `translate3d(${dir * 105}%,-8%,80px) rotateZ(${dir * 14}deg) rotateY(${dir * -18}deg)`, offset: .42 }, { transform: c.el.style.transform }]);
    wake();
  }
  function bring(id, dir = -1) {
    if (busy || order[0] === id) return; busy = true;
    const c = cards[id], from = pileT(order.indexOf(id));
    order = [id, ...order.filter(x => x !== id)]; layout();
    arc(c.el, [{ transform: from }, { transform: `translate3d(${dir * 105}%,-8%,-40px) rotateZ(${dir * 12}deg) rotateY(${dir * 18}deg)`, offset: .5 }, { transform: pileT(0) }]);
    wake();
  }
  const prev = () => bring(order.at(-1), -1);

  // scroll drives the deck: the stage is pinned while the track scrolls past, one card per step;
  // after the last card the pin lets go and the page carries on to the next section
  const track = section.querySelector('.dk-track'), N = cards.length;
  let stepPx = 1, goal = null, goalUntil = 0;
  const size = () => { stepPx = innerHeight * DECK.step; track.style.height = `${Math.round(innerHeight + (N - 1 + .6) * stepPx)}px`; };
  const stateAt = (top = track.getBoundingClientRect().top) => Math.min(N - 1, Math.max(0, Math.floor(-top / stepPx + .6)));
  section.navY = () => track.getBoundingClientRect().top + scrollY;   // nav lands where the deck pins, first card up
  function sync(top) {   // top: the track's, measured in the shared read pass (scrolling) or now (after a deal)
    if (busy || !dealt) return;
    const want = stateAt(top);
    if (goal !== null) { if (want !== goal && performance.now() < goalUntil) return; goal = null; }   // let a jump's smooth scroll land first
    const cur = order[0];
    if (want === cur) return;
    if (Math.abs(want - cur) > 1) { order = cards.map((_, k) => (want + k) % N); layout(); wake(); return; }   // a big jump: the pile just reshuffles
    want > cur ? deal(1) : prev();
  }
  // buttons, keys, names and throws all move the page; the scroll then deals the card. k = N: on past the deck
  function scrollToCard(k) {
    const top = track.getBoundingClientRect().top + scrollY;
    goal = k < N ? k : null; goalUntil = performance.now() + 1400;
    scrollTo({ top: k < N ? top + Math.max(0, k - .3) * stepPx : top + track.offsetHeight - innerHeight + 2, behavior: reduced ? 'auto' : 'smooth' });
  }
  size(); addEventListener('resize', size);
  const syncJob = { read: () => track.getBoundingClientRect().top, write: (now, top) => sync(top) };
  addEventListener('scroll', () => schedule(syncJob), { passive: true });

  section.querySelectorAll('[data-dir]').forEach(b => b.addEventListener('click', () => scrollToCard(Math.max(0, order[0] + +b.dataset.dir))));
  go.forEach(b => b.addEventListener('click', () => scrollToCard(+b.dataset.go)));
  deck.addEventListener('keydown', e => {
    if (e.key === 'ArrowRight') { e.preventDefault(); scrollToCard(order[0] + 1); }
    if (e.key === 'ArrowLeft') { e.preventDefault(); scrollToCard(Math.max(0, order[0] - 1)); }
  });

  // throwing the top card off with the pointer
  let drag = null;
  const dragT = d => `translate3d(${d.dx}px,${d.dy * .35}px,30px) rotateZ(${d.dx * .06}deg)`;
  deck.addEventListener('pointerdown', e => {
    const top = cards[order[0]];
    if (busy || e.button || !top.el.contains(e.target) || e.target.closest('button')) return;
    drag = { x: e.clientX, y: e.clientY, dx: 0, dy: 0, c: top };
    deck.setPointerCapture(e.pointerId); top.el.classList.add('held');
  });
  const release = () => {
    if (!drag) return;
    const d = drag; drag = null; d.c.el.classList.remove('held');
    // a throw is "next": the card flies round from where it was let go and the page follows; off the last card it carries on down the page
    if (Math.abs(d.dx) > DECK.throw && order[0] < N - 1) { const k = order[0] + 1; deal(Math.sign(d.dx), dragT(d)); scrollToCard(k); }
    else { d.c.el.style.transform = pileT(0); if (Math.abs(d.dx) > DECK.throw) scrollToCard(N); }
  };
  deck.addEventListener('pointerup', release); deck.addEventListener('pointercancel', release);

  // the lean: aim follows the pointer over the top card, the card eases after it
  const rest = { rx: 0, ry: 0, u: .5, v: .3, on: 0 }, st = { ...rest };
  let aim = rest;
  deck.addEventListener('pointermove', e => {
    if (drag) { drag.dx = e.clientX - drag.x; drag.dy = e.clientY - drag.y; drag.c.el.style.transform = dragT(drag); aim = rest; return; }
    if (e.pointerType === 'touch') return;
    const r = cards[order[0]].el.getBoundingClientRect(), u = (e.clientX - r.left) / r.width, v = (e.clientY - r.top) / r.height;
    aim = u > -.08 && u < 1.08 && v > -.08 && v < 1.08 ? { ry: (u - .5) * 2 * DECK.tilt, rx: -(v - .5) * 2 * DECK.tilt, u, v, on: 1 } : rest;
    wake();
  });
  deck.addEventListener('pointerleave', () => { aim = rest; wake(); });

  // one loop while the deck is on screen: the lean, and the top card's scene (plus the one going round)
  let raf = 0, seen = false, dealt = false, clock = 0, drawnAt = -1e9;
  const t0 = performance.now();
  function frame(now) {
    raf = 0; if (!seen) return;
    const t = clock = (now - t0) / 1000, k = reduced ? 1 : DECK.follow, top = cards[order[0]];
    let lean = 0;
    for (const key in st) { const d = (aim[key] - st[key]) * k; st[key] += d; lean += Math.abs(d); }
    const b = top.body.style;
    b.setProperty('--rx', `${st.rx.toFixed(2)}deg`); b.setProperty('--ry', `${st.ry.toFixed(2)}deg`);
    b.setProperty('--gx', `${(st.u * 100).toFixed(1)}%`); b.setProperty('--gy', `${(st.v * 100).toFixed(1)}%`);
    b.setProperty('--on', st.on.toFixed(3)); b.setProperty('--lift', (.3 + .7 * st.on).toFixed(3));
    // the scene: every frame while the card leans or one is going round; left alone, its slow life is drawn 30 times a
    // second, like the carousel's cards (the fastest thing in it moves under a pixel a step)
    if (!reduced && (busy || lean > 1e-4 || beat(now) !== beat(drawnAt))) {
      drawnAt = now; top.scene.draw(t, st); if (busy) cards[order.at(-1)].scene.draw(t);
    }
    raf = 1; schedule(job);
  }
  const job = { write: frame };   // in the shared frame's write pass, after every module has measured
  function wake() { if (seen && !raf) { raf = 1; schedule(job); } }

  // arrival: dealt in from below, the bottom card first
  cards.forEach((c, i) => { c.el.style.transform = `translate3d(${(i - 2) * 50}px,560px,0) rotateZ(${(i - 2) * 11}deg)`; c.el.style.opacity = 0; });
  new IntersectionObserver(([en]) => {
    seen = en.isIntersecting;
    if (seen && !dealt) {
      dealt = true; layout();
      order.forEach((id, k) => { const c = cards[id]; c.el.style.transform = `translate3d(${(id - 2) * 50}px,560px,0) rotateZ(${(id - 2) * 11}deg)`; setTimeout(() => { c.el.style.transform = pileT(k); c.el.style.opacity = ''; }, reduced ? 0 : (order.length - 1 - k) * 120); });
    }
    if (seen) wake(); else { raf = 0; pauseMedia(); }   // a queued frame sees !seen and stops
    lapRun();
  }, { threshold: .25 }).observe(deck);
  new IntersectionObserver(([en], io) => { if (en.isIntersecting) { warmMedia(); io.disconnect(); } }, { rootMargin: '300% 0px' }).observe(deck);

  // the gallery: every drawing, big, opening on the one the card is showing (a native <dialog>: Esc closes it, focus stays inside)
  const gal = section.querySelector('.dk-gal'), strip = gal.querySelector('.dk-gal-strip');
  liquidGlass(gal.querySelector('.dk-gal-x'), { bezel: 6, scale: 22 });
  const step = d => strip.scrollBy({ left: d * strip.clientWidth * .55, behavior: reduced ? 'auto' : 'smooth' });
  section.querySelector('.dk-open').addEventListener('click', () => {
    gal.showModal();
    const fig = strip.children[Math.floor(clock / GALLERY_T) % DRAWINGS.length];
    strip.scrollLeft = fig.offsetLeft + fig.offsetWidth / 2 - strip.clientWidth / 2;
  });
  gal.querySelector('.dk-gal-x').addEventListener('click', () => gal.close());
  gal.addEventListener('click', e => { if (e.target === gal) gal.close(); });
  gal.querySelectorAll('[data-g]').forEach(b => b.addEventListener('click', () => step(+b.dataset.g)));
  gal.addEventListener('keydown', e => { if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); step(e.key === 'ArrowRight' ? 1 : -1); } });

  // ── the hackathon card's laptop: the same 3D laptop as Resume's (09-resume/laptop.js), floating in a layer of the card.
  // It is built when the deck comes near and runs while its card is on top (or while carry.js is carrying it down)
  const lead = cards[HOBBIES.findIndex(h => h.art === 'flag')], lapHome = lead.el.querySelector('.dk-lap'), lapCv = lapHome.querySelector('canvas');
  const code = makeCodeScreen(HOBBIES[lead.i].a);
  const LAP_W = .72;   // the laptop's width, as a share of the card's
  let L = null, carried = false, over = null, overK = 0;
  const lapRun = () => { if (!L) return; (seen && (order[0] === lead.i || busy)) || carried ? L.start() : L.stop(); };
  const lapFit = () => {   // zoom so the laptop is LAP_W of the card wide (its projected width scales with the zoom)
    if (!L || carried || !lapCv.clientHeight) return;
    const r = L.rect(); if (r && r.w > 1) L.zoom(L.zoomLevel * LAP_W * deck.offsetWidth / r.w);
  };
  new IntersectionObserver(([en]) => {
    if (!en.isIntersecting || L) return;
    try { L = makeLaptop(lapCv, { screen: code.canvas }); } catch { lapHome.remove(); return; }
    L.zoom(1.6); L.pose({ x: 0, ry: -.16 }); L.setOpen(true);
    L.onFrame(t => { if (code.draw(t, over, overK)) L.screenDirty(); });
    L.ready.then(() => { L.frame(); lapFit(); L.frame(); lapRun(); }).catch(() => lapHome.remove());
  }, { rootMargin: '800px 0px' }).observe(deck);
  new ResizeObserver(() => { if (L) { L.resize(); lapFit(); } }).observe(lapHome);
  addEventListener('scroll', lapRun, { passive: true });

  // for the hand-off (09-resume/carry.js): where the laptop lifts off (half a step after its card comes up, before the
  // pin lets go), its canvas and home layer, and carry(on, over, k): carried or home again, and the screen to fade in
  return {
    liftY: () => track.getBoundingClientRect().top + scrollY + (N - 1.1) * stepPx,
    lap: {
      canvas: lapCv, home: lapHome, get L() { return L && L.built ? L : null; },
      carry(on, cv = null, k = 0) { if (on !== carried) { carried = on; lapRun(); if (!on) requestAnimationFrame(lapFit); } over = cv; overK = k; },
    },
  };
}
