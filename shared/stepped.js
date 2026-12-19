/* Stepped keyframes: a looping CSS animation's own curve, sampled on one shared 30 Hz grid.
   Anything that changes inside (or right behind) a liquid-glass panel makes the browser run the panel's whole glass
   filter again, every frame it changes; on a phone that alone halved some sections' frame rate. Stepped (the CSS uses
   `steps(1)`, so each keyframe holds until the next) and started together, with every length and delay a whole number
   of steps, the animations of a panel change at most 30 times a second, all on the same frames. Slow sweeps, pulses,
   breaths and spins look the same at 30 steps a second; it's only the re-filtering in between that goes.

     steppedKeyframes(name, secs, stops, css)
       stops  [[at 0…1, value, ease?], …]: value a number or an array of numbers; ease (that segment's timing,
              default ease) as in CSS: EASE.ease / easeIn / easeOut / easeInOut / linear
       css    value → the keyframe's declarations, e.g. v => `opacity:${v}`
     It's added to the page once; use it as `animation: name <secs>s steps(1) [delay] infinite`. */
import { schedule, BEAT } from './frame.js';
export const HZ = 1000 / BEAT;

// each one starts on the page's 30 Hz grid (frame.js): its start moved to the next whole step (under 1/30 s later). A loop
// that was paused (its section off screen, a tile blurred or turned away) comes back on its own phase: onGrid(el) puts the
// loops in el back on the grid (done in the next frame's read pass, where asking for them costs no extra style work)
const NAMES = new Set(), due = new Set();
const snap = a => {
  const s = a.startTime;
  if (a.playState !== 'running' || s == null || Math.abs(s - Math.round(s / BEAT) * BEAT) < .5) return;
  a.startTime = Math.ceil(s / BEAT) * BEAT;
};
const job = { read() { for (const el of due) for (const a of el.getAnimations({ subtree: true })) if (NAMES.has(a.animationName)) a.ready.then(snap); due.clear(); }, write() {} };
export function onGrid(el) { due.add(el); schedule(job); }
addEventListener('animationstart', e => { if (NAMES.has(e.animationName)) onGrid(e.target); });

export const bezier = (x1, y1, x2, y2) => x => {   // CSS cubic-bezier(): y at x
  const B = (t, a, b) => 3 * a * t * (1 - t) ** 2 + 3 * b * t * t * (1 - t) + t ** 3;
  let lo = 0, hi = 1;
  for (let i = 0; i < 24; i++) { const t = (lo + hi) / 2; if (B(t, x1, x2) < x) lo = t; else hi = t; }
  return B((lo + hi) / 2, y1, y2);
};
export const EASE = { linear: x => x, ease: bezier(.25, .1, .25, 1), easeIn: bezier(.42, 0, 1, 1), easeOut: bezier(0, 0, .58, 1), easeInOut: bezier(.42, 0, .58, 1) };

const sheet = document.head.appendChild(document.createElement('style'));
const r4 = v => +v.toFixed(4);
export function steppedKeyframes(name, secs, stops, css) {
  const n = Math.round(secs * HZ), out = [];
  for (let i = 0; i <= n; i++) {
    const x = i / n, j = Math.max(1, stops.findIndex(([p], k) => k && x <= p)), [p0, a] = stops[j - 1], [p1, b, ease = EASE.ease] = stops[j];
    const e = p1 > p0 ? ease((x - p0) / (p1 - p0)) : 1;
    const v = Array.isArray(a) ? a.map((ai, k) => r4(ai + (b[k] - ai) * e)) : r4(a + (b - a) * e);
    out.push(`${r4(x * 100)}%{${css(v)}}`);
  }
  NAMES.add(name);
  sheet.textContent += `@keyframes ${name}{${out.join('')}}\n`;
}
