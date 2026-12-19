/* ═════════════════════════════════════════════════════════════
   08 · Off the clock: five cards floating over the butterflies, pinned a little crooked.
     scroll   each card rises, un-blurs and straightens as it arrives; its line drawing draws itself (scrubbed, reversible)
     hover    the card lifts square and its drawing moves: pencil scribbles, page turns, gears spin, mic hums, flag waves
   mountOffClock(section)
   ═════════════════════════════════════════════════════════════ */
import './offclock.css';
import { sectionHeading, playHeading } from '../02-navigation/heading.js';
import { OFF, HOBBIES } from './hobbies.js';
import { schedule } from '../shared/frame.js';

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const ln = (d, cls = '') => `<path class="ln ${cls}" pathLength="1" d="${d}"/>`;

// a gear outline: n teeth on radius r, roots d deeper
function gear(cx, cy, r, n, d = 5) {
  let p = '';
  for (let i = 0, s = Math.PI / n; i < n; i++) {
    const a = i * 2 * s;
    [[a - s * .5, r - d], [a - s * .25, r], [a + s * .25, r], [a + s * .5, r - d]]
      .forEach(([t, R], j) => p += `${i || j ? 'L' : 'M'}${(cx + R * Math.cos(t)).toFixed(1)} ${(cy + R * Math.sin(t)).toFixed(1)}`);
  }
  return p + 'Z';
}
const ring = (cx, cy, r) => `M${cx - r} ${cy}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0`;

// 120 × 90 line drawings
export const ART = {
  pencil: ln('M10 74C18 56 26 86 34 70S40 64 44 70', 'scrib')
    + `<g class="pencil">${ln('M88 10L104 26L66 64L50 48Z')}${ln('M50 48L44 70L66 64')}${ln('M82 16L98 32')}</g>`,
  book: ln('M60 24C46 16 26 16 12 22V72C26 66 46 66 60 74Z') + ln('M60 24C74 16 94 16 108 22V72C94 66 74 66 60 74Z')
    + ln('M22 34C32 31 42 31 50 34') + ln('M22 44C32 41 42 41 50 44') + ln('M22 54C32 51 42 51 50 54')
    + ln('M70 34C78 31 88 31 98 34') + ln('M70 44C78 41 88 41 98 44')
    + `<g class="page">${ln('M60 24C74 16 94 16 108 22V72C94 66 74 66 60 74Z')}</g>`,
  gears: `<g class="g1">${ln(gear(46, 52, 26, 12))}${ln(ring(46, 52, 8))}</g><g class="g2">${ln(gear(82, 28, 16, 8, 4.5))}${ln(ring(82, 28, 5))}</g>`,
  mic: ln('M52 22A8 8 0 0 1 68 22V44A8 8 0 0 1 52 44Z') + ln('M44 40C44 58 76 58 76 40') + ln('M60 55V70') + ln('M48 72H72')
    + ln('M84 26C90 32 90 42 84 48', 'w1') + ln('M92 18C102 30 102 44 92 56', 'w2')
    + ln('M36 26C30 32 30 42 36 48', 'w1') + ln('M28 18C18 30 18 44 28 56', 'w2'),
  flag: ln('M6 82L40 46L56 64L72 50L114 82') + ln('M40 46V12')
    + `<g class="cloth">${ln('M40 14C48 9 56 19 66 14V30C56 35 48 25 40 30')}</g>`
    + ln('M20 82V76M28 82V72M84 82V70M94 82V74', 'grass'),
};

export function mountOffClock(section) {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  section.classList.add('oc');
  section.innerHTML = `
    ${sectionHeading(OFF, 'oc-head')}
    <div class="oc-grid">
      ${HOBBIES.map((h, i) => `
        <article class="oc-card" style="--a:${h.a};--rot:${[-5, 4, -3, 5, -4][i]}deg;--dy:${[0, 28, 6, 40, 52][i]}px">
          <div class="oc-in">
            <svg class="oc-art art-${h.art}" viewBox="0 0 120 90" aria-hidden="true">${ART[h.art]}</svg>
            <h3>${h.title}</h3>
            <p>${h.line}</p>
          </div>
        </article>`).join('')}
    </div>`;
  playHeading(section.querySelector('.oc-head'), { eyebrow: OFF.eyebrow, from: 0.85, to: 0.35 });

  // scroll: each card's --in follows how far up the screen it is, eased; --draw trails it
  const cards = [...section.querySelectorAll('.oc-card')].map((el, i) => ({ el, i, p: reduced ? 1 : 0 }));
  let raf = 0, last = 0;
  // every card measured first (shared read pass), then all of them styled: no layout between one card's write and the next one's read
  const job = { read: () => cards.map(c => c.el.getBoundingClientRect().top), write: (now, tops) => tick(now, tops) };
  function tick(now, tops) {
    const dt = Math.min(.05, (now - last) / 1000); last = now; let moving = false;
    for (const c of cards) {
      const goal = reduced ? 1 : clamp((innerHeight * 1.02 - tops[c.i]) / (innerHeight * .38) - (c.i % 3) * .1);
      c.p += (goal - c.p) * (1 - Math.exp(-7 * dt));
      if (Math.abs(goal - c.p) < .001) c.p = goal; else moving = true;
      const s = c.p.toFixed(3);
      if (s === c.s) continue;   // settled: no style writes (each one restyles the card)
      c.s = s;
      c.el.style.setProperty('--in', s);
      c.el.style.setProperty('--draw', clamp((c.p - .25) / .75).toFixed(3));
      c.el.style.filter = c.p < .999 ? `blur(${((1 - c.p) * 8).toFixed(1)}px)` : 'none';   // any filter here would cut the card's frost off from the page
    }
    if (moving) schedule(job); else raf = 0;
  }
  const wake = () => { if (!raf) { last = performance.now(); raf = 1; schedule(job); } };
  addEventListener('scroll', wake, { passive: true }); addEventListener('resize', wake);
  wake();
}
