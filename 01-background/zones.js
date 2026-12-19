/* 01 · Dark zones: sections marked data-theme="dark" turn the whole environment dark while they're on screen.
   Drives the background's setMix(0..1) from scroll, eased, and sets html.is-dark for the CSS, plus --dark right on the
   things that tint with it (the glass .lg, for its ::before, and the profile cards .pf-in; non-inheriting, see glass.css).
   Not on <html>: a custom property there restyles every element on the page (~33 ms a frame, mostly the Profiles grid)
   on each frame of the blend. Scripts read it with darkMix(). */

import { schedule, beat } from '../shared/frame.js';

let current = 0;
export const darkMix = () => current;

export const ZONES = {
  selector: '[data-theme="dark"]',
  from: 0.3,      // starts going dark once a dark section covers this much of the screen…
  full: 0.75,     // …and is fully dark from here
  ease: 5,        // how quickly the blend follows the scroll (higher = snappier)
  flip: 0.5,      // html.is-dark from this blend up
};

export function darkZones(site, opts = {}) {
  const Z = { ...ZONES, ...opts };
  const root = document.documentElement;
  const zones = [...document.querySelectorAll(Z.selector)];
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let target = 0, mix = site?.mix ?? 0, raf = 0, last = 0;
  /* --dark reaches the glass and the profile cards two ways. While the blend eases, it's written straight onto the ones
     in a region (a section, the footer) near the screen, or outside every region (the nav): changing the shared rule
     instead restyles all ~240 of them, the far-off Profiles grid included, every frame (~10 ms). Once it settles, the
     rule takes the value too, for everything else; a region coming near picks up the current value as it does. */
  const sheet = document.head.appendChild(document.createElement('style')).sheet;
  const tint = sheet.cssRules[sheet.insertRule('.lg, .pf-in { --dark: 0; }')].style;
  const TINTED = '.lg, .pf-in', REGIONS = '#site > *, #footer';
  const near = new Set(), given = new WeakMap();
  let shown = '', ruled = '';
  const give = (el, v) => { if (given.get(el) !== v) { given.set(el, v); el.style.setProperty('--dark', v); } };
  const io = new IntersectionObserver(es => es.forEach(e => {
    if (!e.isIntersecting) return near.delete(e.target);
    near.add(e.target);
    if (shown) e.target.querySelectorAll(TINTED).forEach(el => give(el, shown));
  }), { rootMargin: '25% 0px' });
  document.querySelectorAll(REGIONS).forEach(r => io.observe(r));
  function tintNear(v) {
    for (const el of document.querySelectorAll(TINTED)) {
      const r = el.closest(REGIONS);
      if (!r || near.has(r)) give(el, v);
    }
  }

  const smooth = t => t * t * (3 - 2 * t);
  function cover() {
    const vh = innerHeight; let c = 0;
    for (const z of zones) {
      const r = z.getBoundingClientRect();
      c = Math.max(c, Math.max(0, Math.min(r.bottom, vh) - Math.max(r.top, 0)) / vh);
    }
    return smooth(Math.min(1, Math.max(0, (c - Z.from) / (Z.full - Z.from))));
  }
  // measured in the shared frame's read pass, eased and applied in its write pass
  // the blend steps once a beat of the page's 30 Hz grid (frame.js), with the sky it tints: in between it would only
  // restyle the tinted panels (and re-filter their glass) for a change nobody sees
  const job = { read: cover, write: (now, t) => { target = t; if (mix !== target && beat(now) === beat(last)) schedule(job); else tick(now); } };
  function measure() { if (!raf) { last = performance.now(); raf = 1; } schedule(job); }
  function apply() {
    site?.setMix?.(mix);
    current = mix;
    const v = mix.toFixed(3);
    if (v !== shown) { shown = v; tintNear(v); }
    // the rule only once the blend rests: any write to it (even the same value) restyles every glass layer and card
    if (mix === target && v !== ruled) { ruled = v; tint.setProperty('--dark', v); }
    root.classList.toggle('is-dark', mix >= Z.flip);
  }
  function tick(now) {
    const dt = Math.min(0.1, (now - last) / 1000); last = now;
    mix = reduced ? target : mix + (target - mix) * (1 - Math.exp(-Z.ease * dt));
    if (Math.abs(target - mix) < 0.002) mix = target;
    apply();
    if (mix === target) raf = 0; else schedule(job);
  }

  addEventListener('scroll', measure, { passive: true });
  addEventListener('resize', measure);
  measure();
  return {
    refresh: measure,
    get mix() { return mix; },
    destroy() { removeEventListener('scroll', measure); removeEventListener('resize', measure); io.disconnect(); job.write = () => {}; },
  };
}
