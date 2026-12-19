/* ═════════════════════════════════════════════════════════════
   02 · NAVIGATION: everything used to get around is liquid glass
     · nav bar (links + Resume), sliding highlight under the hovered / current link
     · mobile menu as a glass sheet
     · custom glass scrollbar (draggable)
   ═════════════════════════════════════════════════════════════ */
import './glass.css';
import './nav.css';
import { liquidGlass } from './glass.js';
import { schedule } from '../shared/frame.js';

export const NAV = {
  brand: 'AB',
  links: [   // href → section id on the page
    { label: 'Skills', href: '#skills' },
    { label: 'Projects', href: '#projects' },
    { label: 'Profiles', href: '#profiles' },
    { label: 'About', href: '#about' },
    { label: 'Contact', href: '#contact' },
  ],
  resume: { label: 'Resume', href: '#resume' },
};

export function mountNav() {
  const links = NAV.links.map(l => `<li><a href="${l.href}">${l.label}</a></li>`).join('');
  const header = document.createElement('header');
  header.className = 'nav'; header.setAttribute('data-solid', '');
  header.innerHTML = `
    <nav class="nav-bar" aria-label="Main">
      <a class="nav-brand" href="#hero" aria-label="Aayush Badoni, back to top">${NAV.brand}</a>
      <ul class="nav-links"><li class="nav-blob" role="presentation" aria-hidden="true"></li>${links}</ul>      <a class="nav-resume" href="${NAV.resume.href}">${NAV.resume.label}</a>
      <button class="nav-menu-btn" type="button" aria-expanded="false" aria-controls="nav-sheet">Menu</button>
    </nav>`;
  const sheet = document.createElement('div');
  sheet.className = 'nav-sheet'; sheet.id = 'nav-sheet'; sheet.setAttribute('data-solid', '');
  sheet.innerHTML = `${NAV.links.map(l => `<a href="${l.href}">${l.label}</a>`).join('')}<a class="nav-resume" href="${NAV.resume.href}">${NAV.resume.label}</a>`;
  document.body.append(header, sheet);

  const bar = header.querySelector('.nav-bar');
  liquidGlass(bar, { bezel: 10, scale: 56 });     // matte middle, ~10px liquid-glass rim
  liquidGlass(sheet, { bezel: 10, scale: 56 });

  /* smooth jump to sections (skimmers land straight on the content) */
  const go = e => {
    const a = e.target.closest('a[href^="#"]'); if (!a) return;
    const t = document.querySelector(a.getAttribute('href')); if (!t) return;
    e.preventDefault(); closeSheet();
    const behavior = matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';
    const y = t.navY?.();   // a section can name its own landing spot (07: past its camera flight, straight onto the grid)
    if (y != null) scrollTo({ top: y, behavior }); else t.scrollIntoView({ behavior, block: 'start' });
    history.replaceState(null, '', a.getAttribute('href'));
  };
  header.addEventListener('click', go); sheet.addEventListener('click', go);

  /* sliding highlight */
  const list = header.querySelector('.nav-links'), blob = header.querySelector('.nav-blob');
  const anchors = [...list.querySelectorAll('a')];
  let current = null;
  const moveBlob = a => {
    if (!a) { blob.style.opacity = 0; return; }
    blob.style.opacity = 1; blob.style.width = a.offsetWidth + 'px'; blob.style.transform = `translateX(${a.offsetLeft}px)`;
  };
  anchors.forEach(a => a.addEventListener('pointerenter', () => moveBlob(a)));
  list.addEventListener('pointerleave', () => moveBlob(current));

  /* current section → highlight its link */
  const targets = anchors.map(a => document.querySelector(a.getAttribute('href'))).filter(Boolean);
  const io = new IntersectionObserver(entries => {
    for (const en of entries) if (en.isIntersecting) {
      current = anchors.find(a => a.getAttribute('href') === '#' + en.target.id) || null;
      anchors.forEach(a => a.setAttribute('aria-current', a === current ? 'true' : 'false'));
      if (!list.matches(':hover')) moveBlob(current);
    }
  }, { rootMargin: '-45% 0px -50% 0px' });
  targets.forEach(t => io.observe(t));
  const heroEl = document.getElementById('hero');
  if (heroEl) new IntersectionObserver(([en]) => { if (en.isIntersecting) { current = null; anchors.forEach(a => a.setAttribute('aria-current', 'false')); moveBlob(null); } },
    { rootMargin: '-45% 0px -50% 0px' }).observe(heroEl);

  /* mobile sheet */
  const btn = header.querySelector('.nav-menu-btn');
  function closeSheet() { sheet.classList.remove('open'); btn.setAttribute('aria-expanded', 'false'); btn.textContent = 'Menu'; }
  btn.addEventListener('click', () => {
    const open = !sheet.classList.contains('open');
    sheet.classList.toggle('open', open); btn.setAttribute('aria-expanded', String(open)); btn.textContent = open ? 'Close' : 'Menu';
  });
  addEventListener('keydown', e => { if (e.key === 'Escape') closeSheet(); });
  addEventListener('pointerdown', e => { if (sheet.classList.contains('open') && !sheet.contains(e.target) && !btn.contains(e.target)) closeSheet(); });

  tuckAway(header, bar, sheet);
  frostOverLight(header, bar);
  mountScrollbar();
  return { header, sheet };
}

/* ── out of the way: once the page scrolls past the hero the bar tucks up out of sight, and only comes
   down when someone reaches for it (pointer near the top edge, keyboard focus, the menu sheet; on touch, a scroll up) ── */
// always: the bar stays on screen everywhere; false brings back the tuck-away
export const TUCK = { always: true, after: 0.6, reach: 90, keep: 40, linger: 450 };   // after × screen height · px from the top that calls it · px under the bar that keeps it · ms
function tuckAway(header, bar, sheet) {
  let near = false, leaveT = 0, lastY = scrollY, upTouch = false;
  const touch = matchMedia('(pointer: coarse)');
  const update = () => {
    const show = TUCK.always || scrollY < innerHeight * TUCK.after || near || upTouch || header.contains(document.activeElement) || sheet.classList.contains('open');
    header.classList.toggle('is-tucked', !show);
  };
  addEventListener('pointermove', e => {
    if (e.pointerType === 'touch') return;
    const limit = header.classList.contains('is-tucked') ? TUCK.reach : bar.getBoundingClientRect().bottom + TUCK.keep;
    const now = e.clientY <= limit;
    if (now) { clearTimeout(leaveT); if (!near) { near = true; update(); } }
    else if (near && !leaveT) leaveT = setTimeout(() => { leaveT = 0; near = false; update(); }, TUCK.linger);
  }, { passive: true });
  document.documentElement.addEventListener('pointerleave', () => { near = false; update(); });
  addEventListener('scroll', () => {
    if (TUCK.always) return;   // always shown: nothing to follow (reading scrollY here could force a layout)
    if (touch.matches) upTouch = scrollY < lastY - 2 || (upTouch && scrollY <= lastY);
    lastY = scrollY; update();
  }, { passive: true });
  header.addEventListener('focusin', update); header.addEventListener('focusout', () => setTimeout(update));
  new MutationObserver(update).observe(sheet, { attributes: true, attributeFilter: ['class'] });
  update();
}

/* ── frost, never smoke, over light things: in a dark section the glass goes smoked, which reads as a grey slab
   when a white card slides under the bar, so the bar checks what's beneath it and goes clear + dark ink there ── */
function frostOverLight(header, bar) {
  const lum = c => { const m = c.match(/rgba?\(([^)]+)\)/); if (!m) return null; const [r, g, b, a = 1] = m[1].split(/[ ,/]+/).map(Number);
    return a < .5 ? null : (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255; };
  const surface = el => {   // the brightness of the first painted background at or above el
    for (; el && el !== document.body; el = el.parentElement) {
      const cs = getComputedStyle(el), l = lum(cs.backgroundColor) ?? lum(cs.backgroundImage);
      if (l != null) return l;
    }
    return 0;
  };
  // measured in the shared frame's read pass (shared/frame.js), at most every EVERY ms while the page scrolls, plus once
  // after it stops: three hit tests a frame were ~3 ms of every scrolling frame, and the bar's ink eases over that anyway
  const EVERY = 90;
  let queued = false, lastCheck = -1e9;
  const job = {
    read(now) {
      if (!document.documentElement.classList.contains('is-dark')) return false;
      if (now - lastCheck < EVERY) return undefined;   // too soon: look again next frame
      lastCheck = now;
      const r = bar.getBoundingClientRect(), y = parseFloat(getComputedStyle(header).top) + bar.offsetHeight / 2;   // where it rests, even while tucked
      return [.2, .5, .8].filter(f => {
        const under = document.elementsFromPoint(r.left + r.width * f, y).find(e => !header.contains(e) && !(e instanceof SVGElement));
        return surface(under) > .6;
      }).length >= 2;
    },
    write(now, light) {
      if (light === undefined) { schedule(job); return; }
      queued = false;
      header.classList.toggle('over-light', light);
    },
  };
  const ask = () => { if (!queued) { queued = true; schedule(job); } };
  addEventListener('scroll', ask, { passive: true }); addEventListener('resize', ask);
  new MutationObserver(ask).observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
  ask();
}

/* ── glass scrollbar ── */
function mountScrollbar() {
  const track = document.createElement('div'); track.className = 'gscroll'; track.setAttribute('data-solid', ''); track.setAttribute('aria-hidden', 'true');
  const thumb = document.createElement('div'); thumb.className = 'gscroll-thumb';
  track.appendChild(thumb); document.body.appendChild(track);
  liquidGlass(thumb, { bezel: 5, scale: 12 });
  let fadeT = 0, dragging = null;
  const metrics = () => {
    const doc = document.documentElement, vh = innerHeight, max = doc.scrollHeight - vh, th = track.clientHeight;
    const h = Math.max(44, th * vh / Math.max(doc.scrollHeight, 1));
    return { max, th, h };
  };
  // measure in the shared frame's read pass, move the thumb in its write pass (shared/frame.js)
  let placing = false;
  const job = {
    read: () => ({ ...metrics(), y: scrollY }),
    write(now, { max, th, h, y }) {
      placing = false;
      track.style.display = max > 4 ? '' : 'none';
      thumb.style.height = h + 'px';
      thumb.style.transform = `translateY(${max > 0 ? (y / max) * (th - h) : 0}px)`;
    },
  };
  const place = () => { if (!placing) { placing = true; schedule(job); } };
  addEventListener('scroll', () => {
    place(); track.classList.add('active');
    clearTimeout(fadeT); fadeT = setTimeout(() => track.classList.remove('active'), 900);
  }, { passive: true });
  addEventListener('resize', place);
  new ResizeObserver(place).observe(document.body);
  thumb.addEventListener('pointerdown', e => {
    dragging = { y: e.clientY, s: scrollY }; thumb.setPointerCapture(e.pointerId); track.classList.add('active'); e.preventDefault();
  });
  thumb.addEventListener('pointermove', e => {
    if (!dragging) return;
    const { max, th, h } = metrics();
    scrollTo(0, dragging.s + (e.clientY - dragging.y) * (max / Math.max(1, th - h)));
  });
  const end = () => { dragging = null; };
  thumb.addEventListener('pointerup', end); thumb.addEventListener('pointercancel', end);
  track.addEventListener('pointerdown', e => {   // click the track → jump there
    if (e.target !== track) return;
    const { max, th, h } = metrics(), r = track.getBoundingClientRect();
    scrollTo({ top: ((e.clientY - r.top - h / 2) / Math.max(1, th - h)) * max, behavior: 'smooth' });
  });
  place();
}
