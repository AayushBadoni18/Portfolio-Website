/* ═════════════════════════════════════════════════════════════
   03 · HERO   (layout and motion after dennissnellenberg.com's hero)
   Layers, back → front:
     site background (butterflies + flowers)
     "Aayush Badoni •" line, behind the body
     photo (shadow; drifts slower than the page on scroll): loops, flips with the scroll direction, speeds up and leans with scroll speed
     left: About me text (straight on the background) and the Located In India pill · right: ↘ roles (glass, draggable) · scroll cue
   ═════════════════════════════════════════════════════════════ */
import './hero.css';
import { liquidGlass } from '../02-navigation/glass.js';
import { schedule } from '../shared/frame.js';

export const PHOTO = new URL('./assets/photo-no-bg.webp', import.meta.url).href;   // WebP q90 of photo-no-bg.png: 130 KB vs 1.5 MB

export const HERO = {
  name: 'Aayush Badoni',
  separator: '•',
  roles: ['Full Stack Developer', 'Competitive Programmer', 'Artist'],
  location: ['Located', 'In India'],
  // About me: plain text on the background, left of the photo (a few key phrases in bold)
  about: {
    label: 'About me',
    text: `I'm an <b>Information Technology</b> student at the <b>Army Institute of Technology</b>, pursuing a B.E. in IT.
           I love solving problems, especially the ones that <b>genuinely affect people</b>, because solving them helps someone.
           <b>Competitive programming</b> keeps me sharp and makes me think under pressure. And the <b>artist</b> in me makes sure
           what I build doesn't just perform well, but feels good to use.`,
  },
  // the strip along the bottom of the hero (the photo stands on it), from the resume
  highlights: ['ICPC 2026 Regionalist', 'Codeforces Specialist · peak 1427', 'CodeChef 3★', 'HackerRank 6★ Problem Solving',
    '1,000+ problems solved', 'Barclays Hack-O-Hire National Finalist', 'Flipkart GRiD 8.0 Semi-finalist', 'B.E. IT · CGPA 9.28'],
  loopSeconds: 18,          // one name's width per this many seconds (Dennis uses 18)
  scroll: { boost: 5, lean: 10, parallax: 0.3 },   // max speed-up ×, max lean (deg), photo drift (× scroll)
};

const ARROW = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5 L18 18 M18 7.5 V18 H7.5" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
// wireframe globe: meridians sweep across while the globe rocks; the rings around it are the tricolour
const GLOBE = `<span class="hero-globe" aria-hidden="true"><span class="g-ball">
  <i class="g-mer"></i><i class="g-mer"></i><i class="g-mer"></i><i class="g-lat"></i><i class="g-eq"></i></span></span>`;

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

/* drag an element anywhere inside its section */
function draggable(el, section) {
  if (matchMedia('(pointer: coarse)').matches) return;   // touch screens: a finger on it should scroll the page, not drag it
  el.classList.add('is-draggable');
  let drag = null, off = { x: 0, y: 0 };
  el.addEventListener('pointerdown', e => {
    if (e.button !== 0) return;
    drag = { x: e.clientX - off.x, y: e.clientY - off.y }; el.setPointerCapture(e.pointerId); el.classList.add('dragging'); e.preventDefault();
  });
  el.addEventListener('pointermove', e => {
    if (!drag) return;
    const s = section.getBoundingClientRect(), r = el.getBoundingClientRect();
    let nx = e.clientX - drag.x, ny = e.clientY - drag.y;
    nx = clamp(nx, off.x + (s.left - r.left), off.x + (s.right - r.right));
    ny = clamp(ny, off.y + (s.top - r.top), off.y + (s.bottom - r.bottom));
    off = { x: nx, y: ny }; el.style.transform = `translate(${nx}px, ${ny}px)`;
  });
  const drop = () => { drag = null; el.classList.remove('dragging'); };
  el.addEventListener('pointerup', drop); el.addEventListener('pointercancel', drop);
}

export function mountHero(section) {
  section.id = 'hero';
  section.innerHTML = `
    <div class="hero-photo once-in"><img src="${PHOTO}" alt="Aayush Badoni" draggable="false"></div>
    <h1 class="hero-name once-in"><span class="sr-only">${HERO.name}</span><span class="hero-track" aria-hidden="true"></span></h1>
    <div class="hero-about once-in">
      <h2 class="about-label">${HERO.about.label}</h2>
      <p class="about-text">${HERO.about.text.replace(/\s+/g, ' ').trim()}</p>
    </div>
    <div class="hero-location once-in"><p>${HERO.location.join('<br>')}</p>${GLOBE}</div>
    <div class="hero-roles once-in">${ARROW}<p>${HERO.roles.join('<br>')}</p></div>
    <div class="hero-scroll once-in" aria-hidden="true">Scroll <span>↓</span></div>
    <div class="hero-strip" role="marquee" aria-label="Highlights: ${HERO.highlights.join(', ')}">
      <div class="strip-track" aria-hidden="true">${`<span>${HERO.highlights.join('</span><i>✦</i><span>')}</span><i>✦</i>`.repeat(2)}</div>
    </div>`;
  const $ = s => section.querySelector(s);
  const photo = $('.hero-photo'), track = $('.hero-track'), cue = $('.hero-scroll');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const phone = matchMedia('(max-width: 767px), (orientation: portrait) and (max-width: 1100px)');   // stacked hero: the photo doesn't drift

  const roles = $('.hero-roles'); liquidGlass(roles, { bezel: 10, scale: 56 }); draggable(roles, section);

  /* ── the name line: enough copies to fill twice the width; x wraps over one half → seamless ── */
  let half = 1, unitW = 1, x = 0;
  async function fill() {
    try { await document.fonts.load(`700 100px "Inter Tight"`, HERO.name); } catch (e) {}
    const unit = `<span class="w">${HERO.name}</span><span class="sep">${HERO.separator}</span>`;
    track.innerHTML = unit;
    unitW = track.scrollWidth || 600;
    const copies = Math.ceil(innerWidth / unitW) + 1;
    track.innerHTML = unit.repeat(copies * 2);
    half = unitW * copies;
  }

  /* ── scroll: direction flips the loop; speed boosts it and makes it lean; the photo drifts slower than the page ── */
  // scrollY is read in the shared frame's read pass: read in the scroll event it forced a style + layout whenever
  // another module had already written that frame
  let dir = 1, vel = 1, lean = 0, sv = 0, lastY = scrollY, lastT = performance.now(), photoY = -1, gone = null;
  const onScroll = { read: () => scrollY, write(now, y) {
    const d = y - lastY, dts = Math.max(8, now - lastT) / 1000;
    if (Math.abs(d) > 1) dir = d > 0 ? 1 : -1;
    sv = sv * 0.6 + (d / dts) * 0.4; lastY = y; lastT = now;
    if ((y > 30) !== gone) { gone = y > 30; cue.classList.toggle('gone', gone); }
  } };
  addEventListener('scroll', () => schedule(onScroll), { passive: true });

  let on = false, last = performance.now();
  const S = HERO.scroll;
  const job = { read: () => scrollY, write: (now, y) => tick(now, y) };
  const tick = (now, y) => {
    if (!on) return;
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    sv *= Math.exp(-dt * 5);
    const boost = Math.min(S.boost, Math.abs(sv) / 350);
    vel += (dir * (1 + boost) - vel) * Math.min(1, dt * 5);
    lean += (-Math.sign(vel) * Math.min(S.lean, (Math.abs(vel) - 1) * S.lean / S.boost * 1.6) - lean) * Math.min(1, dt * 6);
    if (!reduced) x += vel * (unitW / HERO.loopSeconds) * dt;
    x = ((x % half) + half) % half;
    track.style.transform = `translate3d(${(x - half).toFixed(1)}px,0,0) skewX(${reduced ? 0 : lean.toFixed(2)}deg)`;
    const py = reduced || phone.matches ? 0 : Math.round(Math.max(0, y) * S.parallax);
    if (py !== photoY) { photoY = py; photo.style.transform = `translateX(-50%) translate3d(0,${py}px,0)`; }   // only when it moves
    schedule(job);
  };
  new IntersectionObserver(([en]) => {
    on = en.isIntersecting;
    if (on) { last = performance.now(); schedule(job); }   // already queued: still runs once
  }).observe(section);

  let rt = 0;
  addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(fill, 150); });
  fill();

  return {
    /** play the entrance (call when the loader is done) */
    reveal() { section.getBoundingClientRect(); requestAnimationFrame(() => requestAnimationFrame(() => section.classList.add('is-in'))); },
  };
}
