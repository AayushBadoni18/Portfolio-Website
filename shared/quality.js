/* Adaptive render resolution for the WebGL scenes (keyboard, book, carousel, laptops).
   shared/frame.js feeds in the time between frames whenever an animation asked for the very next frame. The median
   of a window (60 frames, or a second's worth on a slow device) decides: slower than ~42 fps → the 3D canvases draw at a lower pixel ratio; back above ~57 fps for
   five windows in a row → one step back up. A step up that turns out too slow is not tried again (no flapping).
   Only the 3D canvases' pixel ratio moves, and never below 1.25 (text drawn into the scenes stays crisp on high-DPI
   screens), so on a 1× or 1.25× screen nothing changes; the liquid glass, text and images are never touched.

     pixelRatio()     the ratio a WebGL canvas should render at now
     onQuality(fn)    fn() runs when it changes (re-size the renderer)  */
const CAPS = [2, 1.5, 1.25];
let level = 0, top = 0, good = 0, raisedAt = -1, windows = 0, buf = [], span = 0;
const floor = CAPS.length - 1;
const subs = new Set();

export const pixelRatio = () => Math.min(devicePixelRatio || 1, CAPS[Math.max(level, top)]);
export const onQuality = fn => subs.add(fn);

export function sample(dt) {
  if (document.body.classList.contains('is-loading')) return;   // the intro (and the page being built under it) isn't the scenes' doing
  buf.push(dt); span += dt;
  if (buf.length < 60 && !(span >= 1000 && buf.length >= 5)) return;
  const med = buf.sort((a, b) => a - b)[buf.length >> 1]; buf = []; span = 0; windows++;
  const before = pixelRatio();
  if (med > 24 && level < floor) {
    if (raisedAt >= 0 && windows - raisedAt <= 3) top = level + 1;   // the last step up didn't hold: stay below it
    level++; good = 0; raisedAt = -1;
  } else if (med < 17.5 && level > top) {
    if (++good >= 5) { level--; good = 0; raisedAt = windows; }
  } else good = 0;
  if (pixelRatio() !== before) subs.forEach(fn => fn());
}
