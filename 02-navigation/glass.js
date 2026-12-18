/* ═════════════════════════════════════════════════════════════
   Liquid glass: real refraction of whatever is behind an element.

   liquidGlass(el, { bezel, scale, radius })
     Builds an SVG displacement map shaped like the element (a rounded rect):
     flat in the middle, bending light strongly near the rim, like a glass lens.
     Applied as backdrop-filter: url(#…) — Chromium only. Other browsers keep
     the frosted fallback from glass.css.
   ═════════════════════════════════════════════════════════════ */
import { mapPixels } from './glass-map.js';

const NS = 'http://www.w3.org/2000/svg';
let svgRoot = null, uid = 0;

// Chromium can run SVG filters as backdrop-filter; Safari and Firefox can't (yet)
export const canRefract = (() => {
  const brands = navigator.userAgentData?.brands?.map(b => b.brand).join(' ') || '';
  return /Chromium|Google Chrome|Microsoft Edge/.test(brands);
})();

function root() {
  if (svgRoot) return svgRoot;
  svgRoot = document.createElementNS(NS, 'svg');
  svgRoot.setAttribute('aria-hidden', 'true');
  svgRoot.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden;pointer-events:none';
  document.body.appendChild(svgRoot);
  return svgRoot;
}

/* displacement map (pixels: glass-map.js). After the loader: built and encoded on the spot, as always.
   While the loader covers the page, a worker does it, so ~29 maps (~0.6 s of work) don't hold up the first paint. */
const made = new Map();   // recent maps by shape: the book's nav pill flips between a few widths as its label changes
function mapURL(w, h, radius, bezel) {
  const key = `${w}x${h}x${radius}x${bezel}`;
  let url = made.get(key);
  if (!url) {
    const img = mapPixels(w, h, radius, bezel), cv = document.createElement('canvas');
    cv.width = img.width; cv.height = img.height;
    cv.getContext('2d').putImageData(img, 0, 0);
    url = cv.toDataURL();
    if (made.size >= 48) made.delete(made.keys().next().value);   // keep it small: drop the oldest
  } else made.delete(key);
  made.set(key, url);   // (re)insert as newest
  return url;
}
let worker = null, job = 0;
const pending = new Map();
function mapOffThread(w, h, radius, bezel, done) {
  if (!worker) {
    worker = new Worker(new URL('./glass-map.worker.js', import.meta.url), { type: 'module' });
    worker.onmessage = ({ data: { n, blob } }) => {
      pending.get(n)?.(blob); pending.delete(n);
      if (!pending.size) { worker.terminate(); worker = null; }   // done: don't keep a thread around
    };
  }
  pending.set(++job, done);
  worker.postMessage({ n: job, w, h, rad: radius, bezel });
}

export function liquidGlass(el, { bezel = 10, scale = 56, radius = null, matte = 9, saturate = 1.5 } = {}) {
  el.classList.add('lg');
  if (!canRefract) return { destroy() {} };
  const id = `lg-${++uid}`;
  const f = document.createElementNS(NS, 'filter');
  f.setAttribute('id', id); f.setAttribute('color-interpolation-filters', 'sRGB');
  f.setAttribute('x', '0'); f.setAttribute('y', '0'); f.setAttribute('width', '100%'); f.setAttribute('height', '100%');
  // matte (frosted) everywhere, then the sharp, bent backdrop laid over it only on the rim
  f.innerHTML = `
    <feImage result="map" preserveAspectRatio="none" x="0" y="0"/>
    <feGaussianBlur in="SourceGraphic" stdDeviation="${matte}" edgeMode="duplicate" result="frost"/>
    <feDisplacementMap in="SourceGraphic" in2="map" scale="${scale}" xChannelSelector="R" yChannelSelector="G" result="bent"/>
    <feColorMatrix in="map" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 1 0 0" result="rimMask"/>
    <feComposite in="bent" in2="rimMask" operator="in" result="rim"/>
    <feMerge result="glass"><feMergeNode in="frost"/><feMergeNode in="rim"/></feMerge>
    <feColorMatrix in="glass" type="saturate" values="${saturate}"/>`;
  root().appendChild(f);
  const feImage = f.querySelector('feImage');
  let lastKey = '', seq = 0, url = '';
  const update = () => {
    const w = el.offsetWidth, h = el.offsetHeight;
    if (!w || !h) return;
    const rad = radius ?? (Math.min(parseFloat(getComputedStyle(el).borderTopLeftRadius) || h / 2, h / 2));
    const key = `${w}x${h}x${rad}`;
    if (key === lastKey) return; lastKey = key;
    const n = ++seq, show = href => {
      if (url) URL.revokeObjectURL(url);
      url = href.startsWith('blob:') ? href : '';
      feImage.setAttribute('href', href);
      feImage.setAttribute('width', w); feImage.setAttribute('height', h);
    };
    if (!document.body.classList.contains('is-loading')) return show(mapURL(w, h, rad, bezel));
    mapOffThread(w, h, rad, bezel, blob => { if (n === seq) show(URL.createObjectURL(blob)); });   // unless a newer size (or destroy) came first
  };
  // the observer's first call (before the next paint, layout already done) builds the map: calling update() here read
  // offsetWidth + computed style mid-mount, forcing a full layout of the half-built page for each of the ~29 glass pieces
  const ro = new ResizeObserver(update); ro.observe(el);
  el.classList.add('lg-refract');
  el.style.setProperty('--lg-filter', `url(#${id})`);
  el.style.setProperty('--lg-rim', bezel + 'px');
  // a soft highlight that follows the cursor across the glass
  const onMove = e => { const r = el.getBoundingClientRect(); el.style.setProperty('--lg-mx', `${e.clientX - r.left}px`); el.style.setProperty('--lg-my', `${e.clientY - r.top}px`); };
  el.addEventListener('pointermove', onMove);
  return { update, destroy() { ro.disconnect(); f.remove(); el.removeEventListener('pointermove', onMove); seq++; if (url) URL.revokeObjectURL(url); } };
}
