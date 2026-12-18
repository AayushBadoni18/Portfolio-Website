// Builds + PNG-encodes glass maps off the main thread while the loader covers the page (see glass.js)
import { mapPixels } from './glass-map.js';

onmessage = async ({ data: { n, w, h, rad, bezel } }) => {
  const img = mapPixels(w, h, rad, bezel), cv = new OffscreenCanvas(img.width, img.height);
  cv.getContext('2d').putImageData(img, 0, 0);
  postMessage({ n, blob: await cv.convertToBlob() });
};
