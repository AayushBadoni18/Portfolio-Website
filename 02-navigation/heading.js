/* ═════════════════════════════════════════════════════════════
   Section heading, played by the scroll: scrolling down builds it, scrolling up takes it apart again.
   The eyebrow's line draws and its text decodes, the title's letters rise and un-blur one by one,
   then a band of light sweeps across. Once fully formed it glows softly and a few stars twinkle.
     sectionHeading({ eyebrow, title })  → the markup (a <header class="sec-head">)
     playHeading(head, { eyebrow, from, to })  p = 0 when the heading's top is `from` down the screen, 1 at `to`
   ═════════════════════════════════════════════════════════════ */
import './heading.css';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const easeOut = t => 1 - Math.pow(1 - clamp(t, 0, 1), 3);
const GLYPHS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789/#*+<>';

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
    });
    title.style.setProperty('--sweep', smooth(0.74, 1, p).toFixed(3));
    head.style.setProperty('--hp', p.toFixed(3));
    head.classList.toggle('in', p >= 0.98);   // twinkles + glow breathing once it's fully formed
  }
  // follow the scroll with a little easing, so it glides rather than steps
  let hp = -1, raf = 0, last = 0;
  function tick(now) {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    const target = scrub();
    // already settled here (off screen, or not moving): no repaint. Every heading wakes on every scroll, and repainting
    // ~20 letters' styles forced the next heading's measure to re-run layout, several times a frame
    if (target === hp) { raf = 0; return; }
    hp = hp < 0 || reduced ? target : hp + (target - hp) * (1 - Math.exp(-12 * dt));
    if (Math.abs(target - hp) < 0.001) hp = target;
    paint(hp);
    raf = hp === target ? 0 : requestAnimationFrame(tick);
  }
  const wake = () => { if (!raf) { last = performance.now(); raf = requestAnimationFrame(tick); } };
  addEventListener('scroll', wake, { passive: true }); addEventListener('resize', wake);
  wake();
  return { wake };
}
