/* The liquid glass displacement map's pixels (used by glass.js, and by glass-map.worker.js while the loader is up).
   R = x shift, G = y shift (128 = none) · B: 1 on the clear glass rim, 0 in the matte middle. Built at half resolution. */
const FLAT = new Uint32Array(new Uint8Array([128, 128, 0, 255]).buffer)[0];   // no bend, no rim (endian-safe)

export function mapPixels(w, h, radius, bezel) {
  const k = 0.5, W = Math.max(2, Math.round(w * k)), H = Math.max(2, Math.round(h * k));   // half-res is plenty
  const r = Math.min(radius, w / 2, h / 2) * k, b = bezel * k;
  const d = new Uint8ClampedArray(W * H * 4);
  const hx = W / 2, hy = H / 2;
  const sdf = (x, y) => {   // signed distance to the rounded rect (negative inside)
    const qx = Math.abs(x - hx) - (hx - r), qy = Math.abs(y - hy) - (hy - r);
    return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r;
  };
  // A pixel more than max(bezel, radius) from every edge is in the flat middle (sdf = −distance to the nearest edge < −bezel),
  // which the loop below would write as FLAT anyway: fill those once and only walk the band round the edge (same bytes, far less work on a panel)
  new Uint32Array(d.buffer).fill(FLAT);
  const m = Math.max(b, r) + 2, xa = Math.ceil(m - 0.5), xb = Math.floor(W - m - 0.5);
  for (let y = 0; y < H; y++) for (let x = 0, edgeRow = y + 0.5 < m || y + 0.5 > H - m; x < W; x++) {
    if (!edgeRow && x === xa && xa <= xb) { x = xb; continue; }
    const i = (y * W + x) * 4, s = sdf(x + 0.5, y + 0.5);
    let dx = 0, dy = 0, rim = 0;
    if (s < 0 && -s < b) {
      const gx = sdf(x + 1.5, y + 0.5) - sdf(x - 0.5, y + 0.5), gy = sdf(x + 0.5, y + 1.5) - sdf(x + 0.5, y - 0.5);
      const gl = Math.hypot(gx, gy) || 1, t = 1 - (-s / b);   // 1 at the rim → 0 where the flat top starts
      const bend = t * t * (3 - 2 * t);                        // smooth, like a rounded glass edge
      dx = (gx / gl) * bend; dy = (gy / gl) * bend;
      rim = Math.min(1, (b + s) / 1.2);                         // 1 across the rim, soft 1px hand-off to the matte middle
    }
    d[i] = 128 + dx * 127; d[i + 1] = 128 + dy * 127; d[i + 2] = rim * 255; d[i + 3] = 255;
  }
  return new ImageData(d, W, H);
}
