/* 01 · Dark zones: sections marked data-theme="dark" turn the whole environment dark while they're on screen.
   Drives the background's setMix(0..1) from scroll, eased, and sets html.is-dark for the CSS, plus --dark right on the
   things that tint with it (the glass layers .lg::before and the profile cards .pf-in; non-inheriting, see glass.css).
   Not on <html>: a custom property there restyles every element on the page (~33 ms a frame, mostly the Profiles grid)
   on each frame of the blend. Scripts read it with darkMix(). */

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
  const sheet = document.head.appendChild(document.createElement('style')).sheet;
  const tint = sheet.cssRules[sheet.insertRule('.lg::before, .pf-in { --dark: 0; }')].style;

  const smooth = t => t * t * (3 - 2 * t);
  function measure() {
    const vh = innerHeight; let cover = 0;
    for (const z of zones) {
      const r = z.getBoundingClientRect();
      cover = Math.max(cover, Math.max(0, Math.min(r.bottom, vh) - Math.max(r.top, 0)) / vh);
    }
    target = smooth(Math.min(1, Math.max(0, (cover - Z.from) / (Z.full - Z.from))));
    if (!raf) { last = performance.now(); raf = requestAnimationFrame(tick); }
  }
  function apply() {
    site?.setMix?.(mix);
    current = mix;
    tint.setProperty('--dark', mix.toFixed(3));
    root.classList.toggle('is-dark', mix >= Z.flip);
  }
  function tick(now) {
    const dt = Math.min(0.1, (now - last) / 1000); last = now;
    mix = reduced ? target : mix + (target - mix) * (1 - Math.exp(-Z.ease * dt));
    if (Math.abs(target - mix) < 0.002) mix = target;
    apply();
    raf = mix === target ? 0 : requestAnimationFrame(tick);
  }

  addEventListener('scroll', measure, { passive: true });
  addEventListener('resize', measure);
  measure();
  return {
    refresh: measure,
    get mix() { return mix; },
    destroy() { removeEventListener('scroll', measure); removeEventListener('resize', measure); cancelAnimationFrame(raf); },
  };
}
