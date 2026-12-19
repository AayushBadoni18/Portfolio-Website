/* 11 · Footer: the page goes dark (data-theme="dark"), the butterflies are out in the night sky.
   When it comes into view his friends assemble out of pixels beside the quote (rocket.webp): a few glowing blocks
   first, then the picture sharpening a step at a time. Rocket's line arrives a word at a time, pausing at each
   sentence, then who said it, then "Still building mine.", and last 心を燃やせ (Set your heart ablaze) under the links. */
import './footer.css';
import '../02-navigation/glass.css';
import { liquidGlass } from '../02-navigation/glass.js';
import { steppedKeyframes, EASE, bezier, HZ } from '../shared/stepped.js';
import { beat } from '../shared/frame.js';

// the flame's glow, stepped (shared/stepped.js): a filter redraws the text each time it changes
steppedKeyframes('ft-ember', 3.2, [[0, [9, 140, 50, .4]], [.45, [15, 150, 60, .62], EASE.easeInOut], [.6, [11, 130, 45, .5], EASE.easeInOut], [1, [9, 140, 50, .4], EASE.easeInOut]],
  ([b, r, g, bl, a]) => `filter:drop-shadow(0 0 ${b}px rgba(${r}, ${g}, ${bl}, ${a}))`);

// each word of the quote surfacing (footer.css .ft-w), stepped the same way: in a few seconds of the quote most of its
// words are mid-way at once, and a blur and a glow on each, every frame, held a phone under 55 fps. Same curves as the
// transitions they replace: opacity and blur 1.6 s ease, the rise 2 s cubic-bezier(.16, 1, .3, 1), the warm glow 2.6 s
// ease-out to its peak at 30% and back. At the end each is none (no filter left on the words). The glow is the text-shadow's two
// layers as drop-shadows in the filter, ahead of the blur (which blurred the shadow with the text): a text-shadow that
// changes lays the line out again and repaints it, a filter only re-runs on what's already painted
const rise = bezier(.16, 1, .3, 1);
steppedKeyframes('ft-word', 2.6, [[0, 0], [1, 2.6, EASE.linear]], t => {
  const f = EASE.ease(Math.min(1, t / 1.6)), y = 1 - rise(Math.min(1, t / 2)), p = t / 2.6;
  const g = p < .3 ? EASE.easeOut(p / .3) : 1 - EASE.easeOut((p - .3) / .7), r = v => +v.toFixed(3);
  const glow = g > 0 ? `drop-shadow(0 0 ${r(2 * g)}px rgba(255, 236, 200, ${r(.6 * g)})) drop-shadow(0 0 ${r(22 * g)}px rgba(255, 214, 150, ${r(.75 * g)}))` : '';
  const fx = [glow, f < 1 ? `blur(${r(10 * (1 - f))}px)` : ''].filter(Boolean).join(' ') || 'none';
  return `opacity:${r(f)};transform:${y > 0 ? `translateY(${r(.35 * y)}em)` : 'none'};filter:${fx}`;
});

// then who said it, "Still building mine." and the flame under the links: stepped too (same curves as their old transitions)
const r3 = v => +v.toFixed(3);
steppedKeyframes('ft-cite', 1.4, [[0, 0], [1, 1]], f => `opacity:${r3(f)}`);
steppedKeyframes('ft-mine', 1.6, [[0, 0], [1, 1.6, EASE.linear]], t => {
  const f = EASE.ease(Math.min(1, t / 1.4)), y = 1 - rise(t / 1.6);
  return `opacity:${r3(f)};transform:${y > 0 ? `translateY(${r3(10 * y)}px)` : 'none'};filter:${f < 1 ? `blur(${r3(6 * (1 - f))}px)` : 'none'}`;
});
steppedKeyframes('ft-motto', 1.8, [[0, 0], [1, 1.8, EASE.linear]], t => {
  const f = EASE.ease(Math.min(1, t / 1.6)), y = 1 - rise(t / 1.8);
  return `opacity:${r3(f)};transform:${y > 0 ? `translateY(${r3(8 * y)}px)` : 'none'}`;
});

const ART = new URL('./rocket.webp', import.meta.url).href;

export const FOOT = {
  // young Rocket, to his friends; wording as Aayush gave it. One paragraph, one size.
  quote: "Someday, I’m gonna make great machines that fly. And me and my friends are gonna go flying together, into the forever and beautiful sky. Lylla, and Teefs, and Floor… and me. Rocket.",
  by: 'Rocket',
  film: 'Guardians of the Galaxy Vol. 3',
  mine: 'Still building mine.',
  motto: { ja: '心を燃やせ', en: 'Set your heart ablaze' },
  links: [
    { label: 'GitHub', href: 'https://github.com/AayushBadoni18' },
    { label: 'LinkedIn', href: 'https://www.linkedin.com/in/aayush-badoni-404612321/' },
    { label: 'Resume', href: '#resume' },
    { label: 'Contact', href: '#contact' },
  ],
};

// pacing of the quote (ms): each word, the breath at a full stop or an ellipsis, and when it starts after the art begins
const PACE = { word: 95, breath: 650, start: 700 };
// the art's arrival (ms): blocks popping in, then each sharper step
const PIX = { blocks: 14, popIn: 800, steps: [24, 40, 72, 140], step: 260 };   // ~2.1 s in all

export function mountFooter(section) {
  section.classList.add('ft');
  section.dataset.theme = 'dark';
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // the Japanese line in a serif that has it; only these five characters are fetched
  if (!document.querySelector('link[data-ft-jp]')) {
    const l = document.createElement('link'); l.rel = 'stylesheet'; l.dataset.ftJp = '';
    l.href = `https://fonts.googleapis.com/css2?family=Noto+Serif+JP:wght@600&display=swap&text=${encodeURIComponent(FOOT.motto.ja)}`;
    document.head.append(l);
  }

  let at = PACE.start;
  const words = FOOT.quote.split(' ').map((w, i, all) => {
    const html = `<span class="ft-w" style="--i:${i};--d:${(Math.round(at * HZ / 1000) * 1000 / HZ).toFixed(3)}ms">${w}</span>`;
    at += PACE.word + (/[.…]$/.test(w) && i < all.length - 1 ? PACE.breath : 0);
    return html;
  });
  section.style.setProperty('--n', words.length);
  section.style.setProperty('--end', `${(Math.round(at * HZ / 1000) * 1000 / HZ).toFixed(3)}ms`);   // when the last word has started: the rest follows it (on the 30 Hz grid)
  section.innerHTML = `
    <div class="ft-art" aria-hidden="true"><canvas></canvas></div>
    <div class="ft-in">
      <p class="ft-eyebrow"><span class="ft-dash"></span>Last page</p>
      <blockquote class="ft-q">
        <p>${words.join(' ')}</p>
        <footer><cite>${FOOT.by}</cite>, ${FOOT.film}</footer>
      </blockquote>
      <p class="ft-mine">${FOOT.mine}</p>
    </div>
    <div class="ft-bar">
      <span class="ft-copy">© ${new Date().getFullYear()} Aayush Badoni</span>
      <div class="ft-mid">
        <nav aria-label="Footer">${FOOT.links.map(l => `<a href="${l.href}"${l.href.startsWith('http') ? ' target="_blank" rel="noopener"' : ''}>${l.label}</a>`).join('')}</nav>
        <p class="ft-motto"><span lang="ja">${FOOT.motto.ja}</span><span class="ft-motto-en">${FOOT.motto.en}</span></p>
      </div>
      <button class="ft-top" type="button">Back to top <span aria-hidden="true">↑</span></button>
    </div>`;

  section.querySelectorAll('.ft-bar a, .ft-top').forEach(el => { el.classList.add('lg-clear'); liquidGlass(el, { bezel: 7, scale: 26, matte: 0 }); });
  section.querySelector('.ft-top').addEventListener('click', () => {
    scrollTo({ top: 0, behavior: reduced ? 'auto' : 'smooth' });
  });

  const art = pixelArt(section.querySelector('.ft-art canvas'), ART, reduced);
  // in: the quote and the art play; fully out of view: reset, so they play again next time
  new IntersectionObserver(([e]) => { if (e.isIntersecting) { section.classList.add('in'); art.play(); } }, { threshold: .35 }).observe(section);
  new IntersectionObserver(([e]) => { if (!e.isIntersecting) { section.classList.remove('in'); art.reset(); } }, { threshold: 0 }).observe(section);
}

/* the picture assembling out of pixels: PIX.blocks columns of soft blocks pop in one by one in a random order,
   then it sharpens through PIX.steps (each a crossfade), then the real image */
function pixelArt(cv, src, reduced) {
  const c = cv.getContext('2d'), img = new Image();
  img.decoding = 'async'; img.src = src;
  let W = 0, H = 0, raf = 0, t0 = 0, state = 'idle', levels = null, order = null;

  const level = cols => {   // the image shrunk to `cols` columns (smoothly averaged)
    const rows = Math.round(cols * img.naturalHeight / img.naturalWidth), s = document.createElement('canvas');
    s.width = cols; s.height = rows; const sc = s.getContext('2d'); sc.imageSmoothingQuality = 'high'; sc.drawImage(img, 0, 0, cols, rows);
    return s;
  };
  function prep() {
    if (levels || !img.naturalWidth) return;
    levels = [PIX.blocks, ...PIX.steps].map(level);
    const b = levels[0], px = b.getContext('2d').getImageData(0, 0, b.width, b.height).data;
    order = Array.from({ length: b.width * b.height }, (_, i) => ({ i, x: i % b.width, y: (i / b.width) | 0, at: Math.random(), rgb: [px[i * 4], px[i * 4 + 1], px[i * 4 + 2]] }));
  }
  function size() {
    const r = cv.getBoundingClientRect(), d = Math.min(devicePixelRatio || 1, 2);
    W = cv.width = Math.max(1, Math.round(r.width * d)); H = cv.height = Math.max(1, Math.round(r.height * d));
  }
  const blit = (s, a) => { c.globalAlpha = a; c.imageSmoothingEnabled = false; c.drawImage(s, 0, 0, W, H); };
  function paint(ms) {
    c.clearRect(0, 0, W, H); c.globalAlpha = 1;
    if (state === 'done' || ms === Infinity) { c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high'; c.drawImage(img, 0, 0, W, H); return true; }
    if (ms < PIX.popIn) {   // blocks popping in, each with a little glow as it lands
      const b = levels[0], bw = W / b.width, bh = H / b.height, k = ms / PIX.popIn;
      for (const o of order) {
        const a = Math.min(1, Math.max(0, (k * 1.25 - o.at * .95) / .25));
        if (a <= 0) continue;
        const [r, g, bl] = o.rgb, glow = (1 - a) * 70;
        c.globalAlpha = a; c.fillStyle = `rgb(${Math.min(255, r + glow)},${Math.min(255, g + glow * .8)},${Math.min(255, bl + glow * .4)})`;
        c.fillRect(Math.floor(o.x * bw), Math.floor(o.y * bh), Math.ceil(bw) + 1, Math.ceil(bh) + 1);
      }
      return false;
    }
    // sharpening: each step crossfades over the one before
    const s = (ms - PIX.popIn) / PIX.step, n = Math.floor(s), f = s - n, all = [...levels];
    if (n >= all.length - 1) {   // the last step fades into the real thing
      blit(all.at(-1), 1); c.globalAlpha = Math.min(1, f + (n - (all.length - 1))); c.imageSmoothingEnabled = true; c.drawImage(img, 0, 0, W, H);
      return n > all.length - 1 || f >= 1 ? (state = 'done', true) : false;
    }
    blit(all[n], 1); blit(all[n + 1], f * f * (3 - 2 * f));
    return false;
  }
  // drawn once a beat of the page's 30 Hz grid (frame.js), with everything else: the blocks and crossfades look the same,
  // and the glass buttons over its corner aren't re-filtered on the frames in between
  let drawn = -1;
  function tick(now) {
    if (!t0) t0 = now;
    if (beat(now) === drawn) { raf = requestAnimationFrame(tick); return; }
    drawn = beat(now);
    raf = paint(now - t0) ? 0 : requestAnimationFrame(tick);
  }
  function play() {
    if (state !== 'idle') return;
    const go = () => { size(); prep(); if (reduced) { state = 'done'; paint(Infinity); return; } state = 'playing'; t0 = 0; drawn = -1; raf = requestAnimationFrame(tick); };
    img.complete && img.naturalWidth ? go() : img.addEventListener('load', go, { once: true });
  }
  function reset() { cancelAnimationFrame(raf); raf = 0; state = 'idle'; if (W) c.clearRect(0, 0, W, H); }
  new ResizeObserver(() => { if (state === 'done') { size(); paint(Infinity); } }).observe(cv);
  return { play, reset };
}
