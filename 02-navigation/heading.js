/* ═════════════════════════════════════════════════════════════
   Section heading, played by the scroll: scrolling down builds it, scrolling up takes it apart again.
   The eyebrow's line draws and its text decodes, the title's letters rise and un-blur one by one,
   then a band of light sweeps across. Once fully formed it glows softly and a few stars twinkle.
     sectionHeading({ eyebrow, title })  → the markup (a <header class="sec-head">)
     playHeading(head, { eyebrow, from, to })  p = 0 when the heading's top is `from` down the screen, 1 at `to`
   ═════════════════════════════════════════════════════════════ */
import './heading.css';
import { schedule } from '../shared/frame.js';
import { steppedKeyframes, EASE } from '../shared/stepped.js';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const easeOut = t => 1 - Math.pow(1 - clamp(t, 0, 1), 3);
const GLYPHS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789/#*+<>';

// the glow and the stars sit just behind the glass panel: stepped, so the glass isn't filtered again every frame (see stepped.js)
steppedKeyframes('sec-breathe', 6, [[0, 1], [0.5, 0.55, EASE.easeInOut], [1, 1, EASE.easeInOut]], v => `opacity:${v}`);
steppedKeyframes('sec-twinkle', 3.2, [[0, 0], [0.45, 0.9, EASE.easeInOut], [0.55, 0.9], [1, 0, EASE.easeInOut]], v => `opacity:${v}`);

export function sectionHeading({ eyebrow, title, sub }, cls = '') {
  const letters = title.split(' ').map((w, wi, all) =>
    `<span class="w">${[...w].map(ch => `<span class="ch">${ch}</span>`).join('')}</span>${wi < all.length - 1 ? ' ' : ''}`).join('');
  return `
    <header class="sec-head ${cls}">
      <p class="sec-eyebrow"><span class="sec-dash"></span><span class="sec-decode" data-text="${eyebrow}">${eyebrow}</span></p>
      <h2 class="sec-title" aria-label="${title}" data-text="${title}"><span aria-hidden="true">${letters}</span></h2>
      ${sub ? `<p class="sec-sub">${sub}</p>` : ''}
      <i class="sec-spark s1"></i><i class="sec-spark s2"></i><i class="sec-spark s3"></i><i class="sec-spark s4"></i>
    </header>`;
}

export function playHeading(head, { eyebrow, from = 0.8, to = 0.3 } = {}) {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const $ = s => head.querySelector(s);
  const chars = [...head.querySelectorAll('.ch')], decodeEl = $('.sec-decode'), dash = $('.sec-dash'), eyebrowEl = $('.sec-eyebrow'), title = $('.sec-title');
  const final = eyebrow ?? decodeEl.dataset.text;
  const scrub = () => reduced ? 1 : clamp((innerHeight * from - head.getBoundingClientRect().top) / (innerHeight * (from - to)), 0, 1);
  function paint(p) {
    const e = clamp(p / 0.4, 0, 1), n = Math.floor(e * final.length);
    dash.style.transform = `scaleX(${e.toFixed(3)})`; eyebrowEl.style.opacity = Math.min(1, e * 3).toFixed(3);
    decodeEl.textContent = e >= 1 ? final : final.slice(0, n) + [...final.slice(n)].map(c => c === ' ' ? ' ' : GLYPHS[(Math.random() * GLYPHS.length) | 0]).join('');
    const N = chars.length, each = 0.24, step = (0.72 - each) / Math.max(1, N - 1);   // letters play across 10%…82%
    chars.forEach((c, i) => {
      const l = easeOut((p - 0.1 - i * step) / each);
      c.style.opacity = l.toFixed(3);
      c.style.transform = l >= 1 ? 'none' : `translateY(${((1 - l) * 0.42).toFixed(3)}em) scale(${(0.96 + 0.04 * l).toFixed(3)})`;
      c.style.filter = l >= 1 ? 'none' : `blur(${((1 - l) * 14).toFixed(1)}px)`;
      // formed: drop its own layer, so it's drawn afresh at full size (a will-change layer keeps the raster from the
      // scale it was first drawn at: 0.96 = a slightly soft big heading on high-DPI screens)
      c.style.willChange = l >= 1 ? 'auto' : '';
    });
    title.style.setProperty('--sweep', smooth(0.74, 1, p).toFixed(3));
    head.style.setProperty('--hp', p.toFixed(3));
    head.classList.toggle('in', p >= 0.98);   // twinkles + glow breathing once it's fully formed
  }
  // follow the scroll with a little easing, so it glides rather than steps. Measured in the shared frame's read pass
  // (shared/frame.js), painted in its write pass: every heading wakes on every scroll, and a measure after another
  // heading's paint used to force a fresh layout, several times a frame
  let hp = -1, queued = false, last = 0;
  const job = {
    read: scrub,
    write(now, target) {
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      queued = false;
      if (target === hp) return;   // already settled here (off screen, or not moving): no repaint
      hp = hp < 0 || reduced ? target : hp + (target - hp) * (1 - Math.exp(-12 * dt));
      if (Math.abs(target - hp) < 0.001) hp = target;
      paint(hp);
      if (hp !== target) { queued = true; schedule(job); }
    },
  };
  const wake = () => { if (!queued) { queued = true; last = performance.now(); schedule(job); } };
  addEventListener('scroll', wake, { passive: true }); addEventListener('resize', wake);
  wake();
  return { wake };
}
