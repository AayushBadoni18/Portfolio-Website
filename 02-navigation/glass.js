/* ═════════════════════════════════════════════════════════════
   Liquid glass: real refraction of whatever is behind an element.

   liquidGlass(el, { bezel, scale, radius })
     Builds an SVG displacement map shaped like the element (a rounded rect):
     flat in the middle, bending light strongly near the rim, like a glass lens.
     Applied as backdrop-filter: url(#…) — Chromium only. Other browsers keep
     the frosted fallback from glass.css.
   ═════════════════════════════════════════════════════════════ */
import { mapPieces } from './glass-map.js';

const NS = 'http://www.w3.org/2000/svg';
let svgRoot = null, uid = 0;

// phones get no glass (glass.css, same query): refracting or blurring whatever moves behind every panel, every frame, is
// more than a phone's GPU keeps up with
export const PHONE = matchMedia('(hover: none) and (pointer: coarse) and (max-width: 932px)').matches;

// Chromium can run SVG filters as backdrop-filter; Safari and Firefox can't (yet)
export const canRefract = !PHONE && (() => {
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

/* displacement map, as nine-slice pieces (glass-map.js): { flood, pieces: [{ x, y, width, height, href }] }.
   After the loader: built and encoded on the spot. While the loader covers the page, a worker does it, so the ~29 maps
   don't hold up the first paint. */
const made = new Map();   // recent maps by shape: the book's nav pill flips between a few widths as its label changes
const pngs = new Map();   // piece pixels → PNG data URL: a pill's end caps and edge strips are the same at every width
let enc = null;
function png(img) {
  const key = `${img.width}x${img.height}:${String.fromCharCode.apply(null, img.data)}`;   // pieces are tiny (≤ ~2.5k bytes)
  let url = pngs.get(key);
  if (!url) {
    // a CPU-backed canvas: encoding a GPU canvas makes the page wait for the GPU to finish its frame first
    enc ??= document.createElement('canvas').getContext('2d', { willReadFrequently: true });
    enc.canvas.width = img.width; enc.canvas.height = img.height;
    enc.putImageData(img, 0, 0);
    url = enc.canvas.toDataURL();
    if (pngs.size >= 256) pngs.delete(pngs.keys().next().value);
    pngs.set(key, url);
  }
  return url;
}
function mapNow(w, h, radius, bezel) {
  const key = `${w}x${h}x${radius}x${bezel}`;
  let map = made.get(key);
  if (!map) {
    const { flood, pieces } = mapPieces(w, h, radius, bezel);
    map = { flood, pieces: pieces.map(({ img, ...box }) => ({ ...box, href: png(img) })) };
    if (made.size >= 48) made.delete(made.keys().next().value);   // keep it small: drop the oldest
  } else made.delete(key);
  made.set(key, map);   // (re)insert as newest
  return map;
}
let worker = null, job = 0;
const pending = new Map();
function mapOffThread(w, h, radius, bezel, done) {
  if (!worker) {
    worker = new Worker(new URL('./glass-map.worker.js', import.meta.url), { type: 'module' });
    worker.onmessage = ({ data: { n, flood, pieces } }) => {
      pending.get(n)?.({ flood, pieces: pieces.map(({ blob, ...box }) => ({ ...box, href: URL.createObjectURL(blob) })) });
      pending.delete(n);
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
  // matte (frosted) everywhere, then the sharp, bent backdrop laid over it only on the rim.
  // Until the map's pieces are ready there is no rim: the frost alone.
  f.innerHTML = `
    <feGaussianBlur in="SourceGraphic" stdDeviation="${matte}" edgeMode="duplicate" result="frost"/>
    <feColorMatrix in="frost" type="saturate" values="${saturate}"/>`;
  root().appendChild(f);
  const tone = f.lastElementChild;
  let rimNodes = [], lastKey = '', seq = 0, urls = [];
  const revoke = list => list.forEach(u => u.startsWith('blob:') && URL.revokeObjectURL(u));
  const node = (tag, attrs) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); return e; };
  /* swap in a new map. The middle of the map is flat (no bend, no rim), so there the filter is the frost alone:
     the bend is worked out only on the band round the edge, as four strips (top, bottom, left, right), each one
     limited to its own rectangle. Same pixels as running it over the whole element, but a big panel's displacement
     and masking passes cover its ~36px rim instead of every pixel of it, every frame something behind it moves. */
  const show = ({ flood, pieces }) => {
    rimNodes.forEach(e => e.remove()); revoke(urls);
    urls = pieces.map(p => p.href);
    const out = pieces.map((p, i) => node('feImage', { href: p.href, preserveAspectRatio: 'none', x: p.x, y: p.y, width: p.width, height: p.height, result: `p${i}` }));
    // a map cut nine-slice (flood: true) has a flat middle; otherwise its pieces cover the whole element: one region
    let strips = [{}];
    if (flood) {
      const w = Math.max(...pieces.map(p => p.x + p.width)), h = Math.max(...pieces.map(p => p.y + p.height));
      const { width: cw, height: ch } = pieces.find(p => p.corner && !p.x && !p.y);
      // the top and bottom strips meet the side ones across the rim, so those seams sit on whole device pixels
      // (the filter's origin is pixel-snapped): a seam through a pixel would have the two strips each cover part of it.
      // Past the corner squares (ch, cw) the map is flat, so a strip running a little further changes nothing.
      const d = devicePixelRatio || 1, t = Math.ceil(ch * d) / d, b = Math.floor((h - ch) * d) / d;
      strips = [
        { x: 0, y: 0, width: w, height: t }, { x: 0, y: b, width: w, height: h - b },
        { x: 0, y: t, width: cw, height: b - t }, { x: w - cw, y: t, width: cw, height: b - t },
      ];
    }
    const glass = node('feMerge', { result: 'glass' });
    glass.appendChild(node('feMergeNode', { in: 'frost' }));
    if (flood) out.push(node('feFlood', { 'flood-color': 'rgb(128,128,0)', result: 'flat' }));
    strips.forEach((s, k) => {
      // the pieces (edges first, corners on top) over the flat flood, as the whole map has them, cut to this strip
      const map = node('feMerge', { ...s, result: `map${k}` });
      [...(flood ? ['flat'] : []), ...pieces.map((_, i) => `p${i}`)].forEach(i => map.appendChild(node('feMergeNode', { in: i })));
      out.push(map,
        node('feDisplacementMap', { ...s, in: 'SourceGraphic', in2: `map${k}`, scale, xChannelSelector: 'R', yChannelSelector: 'G', result: `bent${k}` }),
        node('feColorMatrix', { ...s, in: `map${k}`, type: 'matrix', values: '0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 1 0 0', result: `mask${k}` }),
        node('feComposite', { ...s, in: `bent${k}`, in2: `mask${k}`, operator: 'in', result: `rim${k}` }));
      glass.appendChild(node('feMergeNode', { in: `rim${k}` }));
    });
    out.push(glass);
    rimNodes = out;
    out.forEach(e => f.insertBefore(e, tone));
    tone.setAttribute('in', 'glass');
  };
  const update = () => {
    const w = el.offsetWidth, h = el.offsetHeight;
    if (!w || !h) return;
    const rad = radius ?? (Math.min(parseFloat(getComputedStyle(el).borderTopLeftRadius) || h / 2, h / 2));
    const key = `${w}x${h}x${rad}`;
    if (key === lastKey) return; lastKey = key;
    const n = ++seq;   // a newer size (or destroy) that comes first wins; a stale map from the worker is dropped
    if (!document.body.classList.contains('is-loading')) return show(mapNow(w, h, rad, bezel));
    mapOffThread(w, h, rad, bezel, map => n === seq ? show(map) : revoke(map.pieces.map(p => p.href)));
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
  return { update, destroy() { ro.disconnect(); f.remove(); el.removeEventListener('pointermove', onMove); seq++; revoke(urls); } };
}
