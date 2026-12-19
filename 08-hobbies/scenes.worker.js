/* The deck's card scenes (scenes.js), drawn off the main thread onto the cards' own canvases, handed over with
   transferControlToOffscreen. Fonts first (a worker has its own); until they're in, draws are held, then the latest of each.
     { init: { href } }                       href: the page's Google Fonts stylesheet → { ready }
     { add: { id, canvas, art, accent } }     a card's OffscreenCanvas
     { size: { id, s, width, height } }       its pixels (s: canvas px per drawing unit)
     { draw: { id, t, light } }               a frame */
import { paint, FONTS } from './scenes.js';
import { loadFonts } from '../shared/worker-fonts.js';

const S = {};
let ready = false;
const draw = o => { if (ready && o.t !== undefined) paint(o.c, o.s, o.art, o.accent, o.t, o.light); };
onmessage = async ({ data: d }) => {
  if (d.init) {
    try { await loadFonts(d.init.href, FONTS); } catch { postMessage({ ready: false }); return; }   // the page draws them itself
    ready = true; postMessage({ ready: true }); Object.values(S).forEach(draw);
  } else if (d.add) S[d.add.id] = { ...d.add, c: d.add.canvas.getContext('2d'), s: 1 };
  else if (d.size) { const o = S[d.size.id]; o.s = d.size.s; o.canvas.width = d.size.width; o.canvas.height = d.size.height; }
  else { const o = S[d.draw.id]; o.t = d.draw.t; o.light = d.draw.light; draw(o); }
};
