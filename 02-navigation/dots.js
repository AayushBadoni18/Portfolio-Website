/* ═════════════════════════════════════════════════════════════
   Dot matrix on glass: a fine grid of dots that swell and brighten around the cursor, then ease back.
   dotMatrix(host, { on, gap, r, R, reach, cls })
     host   the canvas goes in here (first child, absolutely filling it; style its inset in CSS via cls)
     on     the element whose pointer moves drive it (default: host)
   Draws only while something is changing. Reduced motion: still dots.
   ═════════════════════════════════════════════════════════════ */
import { schedule } from '../shared/frame.js';

export function dotMatrix(host, { on = host, gap = 22, r = 1.1, R = 3.6, reach = 130, cls = '' } = {}) {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const cv = document.createElement('canvas');
  cv.className = `dots ${cls}`; cv.setAttribute('aria-hidden', 'true');
  // --dots-inset / --dots-r on the host keep it inside a glass rim
  cv.style.cssText = 'position:absolute;left:var(--dots-inset,0px);top:var(--dots-inset,0px);width:calc(100% - 2 * var(--dots-inset,0px));height:calc(100% - 2 * var(--dots-inset,0px));border-radius:var(--dots-r,0);pointer-events:none;display:block';
  host.prepend(cv);
  const ctx = cv.getContext('2d');
  let W = 0, H = 0, dpr = 1, cols = 0, rows = 0, ox = 0, oy = 0, cur = new Float32Array(0);
  let mx = -1e5, my = -1e5, raf = 0, last = 0;
  const smooth = t => t * t * (3 - 2 * t);

  function size() {
    W = cv.clientWidth; H = cv.clientHeight; dpr = Math.min(2, devicePixelRatio || 1);
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    cols = Math.max(0, Math.floor(W / gap)); rows = Math.max(0, Math.floor(H / gap));
    ox = (W - (cols - 1) * gap) / 2; oy = (H - (rows - 1) * gap) / 2;
    cur = new Float32Array(cols * rows);
    kick();
  }
  function draw(now) {
    const dt = Math.min(.05, (now - last) / 1000 || .016); last = now;
    const k = 1 - Math.exp(-11 * dt);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H);
    // resting dots in one path; the ones near the cursor one by one, bigger and brighter
    ctx.beginPath();
    const hot = [];
    let busy = false;
    for (let j = 0, i0 = 0; j < rows; j++) {
      const y = oy + j * gap, dy = y - my;
      for (let i = 0; i < cols; i++) {
        const idx = i0 + i, x = ox + i * gap, d = Math.hypot(x - mx, dy);
        const target = d < reach ? smooth(1 - d / reach) : 0;
        let c = cur[idx] + (target - cur[idx]) * k;
        if (Math.abs(target - c) < .003) c = target; else busy = true;
        cur[idx] = c;
        if (c < .01) { ctx.moveTo(x + r, y); ctx.arc(x, y, r, 0, 6.2832); } else hot.push(x, y, c);
      }
      i0 += cols;
    }
    ctx.fillStyle = 'rgba(176, 188, 236, .26)'; ctx.fill();
    for (let n = 0; n < hot.length; n += 3) {
      const c = hot[n + 2];
      ctx.beginPath(); ctx.arc(hot[n], hot[n + 1], r + (R - r) * c, 0, 6.2832);
      ctx.fillStyle = `rgba(${176 + 60 * c | 0}, ${188 + 50 * c | 0}, 255, ${(.26 + .5 * c).toFixed(3)})`; ctx.fill();
    }
    if (busy) schedule(job); else raf = 0;
  }
  const job = { write: draw };   // drawn in the shared frame's write pass
  function kick() { if (!raf) { last = performance.now(); raf = 1; schedule(job); } }

  if (!reduced) {
    on.addEventListener('pointermove', e => { const b = cv.getBoundingClientRect(); mx = e.clientX - b.left; my = e.clientY - b.top; kick(); });
    on.addEventListener('pointerleave', () => { mx = my = -1e5; kick(); });
  }
  new ResizeObserver(size).observe(cv);
  return { canvas: cv, redraw: kick };
}
