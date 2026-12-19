// Builds + PNG-encodes glass map pieces off the main thread while the loader covers the page (see glass.js)
import { mapPieces } from './glass-map.js';

onmessage = async ({ data: { n, w, h, rad, bezel } }) => {
  const { flood, pieces } = mapPieces(w, h, rad, bezel);
  const out = await Promise.all(pieces.map(async ({ img, ...box }) => {
    const cv = new OffscreenCanvas(img.width, img.height);
    cv.getContext('2d').putImageData(img, 0, 0);
    return { ...box, blob: await cv.convertToBlob() };
  }));
  postMessage({ n, flood, pieces: out });
};
