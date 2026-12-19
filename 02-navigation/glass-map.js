/* The liquid glass displacement map (used by glass.js, and by glass-map.worker.js while the loader is up).
   R = x shift, G = y shift (128 = none) · B: 1 on the clear glass rim, 0 in the matte middle. Built at half resolution.

   Delivered as pieces, not one picture: only a band round the edge bends, and along a straight edge every row (or column)
   of that band is the same. So the map is cut nine-slice style: the four corner squares as they are, each edge as a single
   row/column that the filter stretches along it, and the flat middle as a flood (glass.js). Same pixels as the whole map
   (see the note in mapPieces), but a panel uploads ~3k pixels instead of ~350k, and Chrome re-uploads a filter's images
   every frame something behind the glass moves. */
const FLAT = [128, 128, 0, 255];   // no bend, no rim

/** (x, y) in half-res map pixels → writes that map pixel's RGBA into out[i..i+3] */
function sampler(W, H, r, b) {
  const hx = W / 2, hy = H / 2;
  const sdf = (x, y) => {   // signed distance to the rounded rect (negative inside)
    const qx = Math.abs(x - hx) - (hx - r), qy = Math.abs(y - hy) - (hy - r);
    return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r;
  };
  return (x, y, out, i) => {
    const s = sdf(x + 0.5, y + 0.5);
    if (!(s < 0 && -s < b)) { out[i] = FLAT[0]; out[i + 1] = FLAT[1]; out[i + 2] = FLAT[2]; out[i + 3] = FLAT[3]; return; }
    const gx = sdf(x + 1.5, y + 0.5) - sdf(x - 0.5, y + 0.5), gy = sdf(x + 0.5, y + 1.5) - sdf(x + 0.5, y - 0.5);
    const gl = Math.hypot(gx, gy) || 1, t = 1 - (-s / b);   // 1 at the rim → 0 where the flat top starts
    const bend = t * t * (3 - 2 * t);                        // smooth, like a rounded glass edge
    const rim = Math.min(1, (b + s) / 1.2);                  // 1 across the rim, soft 1px hand-off to the matte middle
    out[i] = 128 + (gx / gl) * bend * 127; out[i + 1] = 128 + (gy / gl) * bend * 127; out[i + 2] = rim * 255; out[i + 3] = 255;
  };
}

/** The map for a w×h element as { flood, pieces: [{ x, y, width, height, img: ImageData }] } in the element's CSS px.
    Draw order: the flood (if any) under everything, then the pieces in order (stretched edges first, corners on top).

    Why the pieces equal the whole map: away from the corners (a column more than max(radius, bezel) + 1 from the side)
    the distance field of a straight edge doesn't depend on the position along it, finite-difference gradient included,
    so those columns are identical. Corners are C = max(radius, bezel) + 4 map pixels, which leaves three identical
    columns inside each corner square: resampling across a seam (bilinear or cubic) reads the same values on both sides,
    and each stretched edge reaches one map pixel under its corners, so a seam on a fractional device pixel blends
    identical colours. The middle is more than C from every edge, so it is all FLAT: the flood. */
export function mapPieces(w, h, radius, bezel) {
  const k = 0.5, W = Math.max(2, Math.round(w * k)), H = Math.max(2, Math.round(h * k));   // half-res is plenty
  const r = Math.min(radius, w / 2, h / 2) * k, b = bezel * k, sx = w / W, sy = h / H;
  const at = sampler(W, H, r, b), C = Math.ceil(Math.max(b, r) + 4);
  // ranges along one axis: [from, to, stretched]; too short to cut → one range, drawn whole
  const cut = N => N >= 2 * C + 2 ? [[0, C, 0], [C, N - C, 1], [N - C, N, 0]] : [[0, N, 0]];
  const xr = cut(W), yr = cut(H), pieces = [];
  for (const [y0, y1, ys] of yr) for (const [x0, x1, xs] of xr) {
    if (xs && ys) continue;   // the flat middle: the flood
    const iw = xs ? 1 : x1 - x0, ih = ys ? 1 : y1 - y0, d = new Uint8ClampedArray(iw * ih * 4);
    for (let j = 0; j < ih; j++) for (let i = 0; i < iw; i++) at(xs ? C : x0 + i, ys ? C : y0 + j, d, (j * iw + i) * 4);
    const span = (a0, a1, st, s) => st ? [(a0 - 1) * s, (a1 + 1) * s] : [a0 * s, a1 * s];
    const [ux0, ux1] = span(x0, x1, xs, sx), [uy0, uy1] = span(y0, y1, ys, sy);
    pieces.push({ x: ux0, y: uy0, width: ux1 - ux0, height: uy1 - uy0, img: new ImageData(d, iw, ih), corner: !xs && !ys });
  }
  pieces.sort((a, c) => a.corner - c.corner);   // stretched edges first, corners over them
  return { flood: xr.length === 3 && yr.length === 3, pieces };
}

/** the whole map as one ImageData (reference for checking mapPieces; not used at runtime) */
export function mapPixels(w, h, radius, bezel) {
  const k = 0.5, W = Math.max(2, Math.round(w * k)), H = Math.max(2, Math.round(h * k));
  const at = sampler(W, H, Math.min(radius, w / 2, h / 2) * k, bezel * k), d = new Uint8ClampedArray(W * H * 4);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) at(x, y, d, (y * W + x) * 4);
  return new ImageData(d, W, H);
}
