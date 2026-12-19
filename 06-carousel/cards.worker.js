/* The ring's card art, drawn off the main thread: the same makeCard (cards-art.js) on OffscreenCanvases, each drawing
   sent back as an ImageBitmap for carousel.js to upload. On a phone this was most of a frame's main-thread work.
     { init: { href, logos, scale } }   href: the page's Google Fonts stylesheet (a worker has its own fonts) → { ready }
     { jobs: [{ k, t, light }] }        → { out: [{ k, bmp }] }   bmp: the canvas as drawn (top row first, alpha premultiplied) */
import { CARDS, LOGO, makeCard, FONTS } from './cards-art.js';
import { loadFonts } from '../shared/worker-fonts.js';

let ART;
onmessage = async ({ data }) => {
  if (data.init) {
    try {
      await loadFonts(data.init.href, FONTS);
      Object.assign(LOGO, data.init.logos);
      ART = CARDS.map((k, i) => makeCard(k, i, CARDS.length, data.init.scale));
      postMessage({ ready: true });
    } catch { postMessage({ ready: false }); }   // the page keeps drawing them itself
    return;
  }
  const out = data.jobs.map(({ k, t, light }) => { ART[k].draw(t, light); return { k, bmp: ART[k].canvas.transferToImageBitmap() }; });
  postMessage({ out }, out.map(o => o.bmp));
};
