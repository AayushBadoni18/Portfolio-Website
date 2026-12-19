/* Adaptive render resolution for the WebGL scenes (keyboard, book, carousel, laptops).
   shared/frame.js feeds in the time between frames whenever an animation asked for the very next frame. The median
   of a window (60 frames, or a second's worth on a slow device) decides: slower than ~42 fps → the 3D canvases draw at a lower pixel ratio; back above ~57 fps for
   five windows in a row → one step back up. A step up that turns out too slow is not tried again (no flapping).
   Only the 3D canvases' pixel ratio moves, and never below 1.25 (text drawn into the scenes stays crisp on high-DPI
   screens), so on a 1× or 1.25× screen nothing changes; the liquid glass, text and images are never touched.
   On a phone the bar is the screen's own refresh instead (learned from the fastest frames): a 120 Hz phone holding
   60–80 fps was never "slow" by the 42 fps bar, and its GPU drew the 3D scenes at full resolution all the same.

     pixelRatio()     the ratio a WebGL canvas should render at now
     onQuality(fn)    fn() runs when it changes (re-size the renderer)  */
const CAPS = [2, 1.5, 1.25];
let level = 0, top = 0, good = 0, raisedAt = -1, windows = 0, buf = [], span = 0;
const floor = CAPS.length - 1;
const subs = new Set();
const PHONE = matchMedia('(hover: none) and (pointer: coarse) and (max-width: 932px)').matches;   // as glass.js
let refresh = 1000 / 60;   // ms per frame of the display, as fast as frames have come

export const pixelRatio = () => Math.min(devicePixelRatio || 1, CAPS[Math.max(level, top)]);
export const onQuality = fn => subs.add(fn);

export function sample(dt) {
  if (document.body.classList.contains('is-loading')) return;   // the intro (and the page being built under it) isn't the scenes' doing
  buf.push(dt); span += dt;
  if (buf.length < 60 && !(span >= 1000 && buf.length >= 5)) return;
  buf.sort((a, b) => a - b);
  const med = buf[buf.length >> 1]; refresh = Math.min(refresh, Math.max(6, buf[buf.length / 10 | 0])); buf = []; span = 0; windows++;
  const slow = PHONE ? refresh * 1.35 : 24, fast = PHONE ? refresh * 1.1 : 17.5;   // phone at 120 Hz: below ~89 fps / back above ~109
  const before = pixelRatio();
  if (med > slow && level < floor) {
    if (raisedAt >= 0 && windows - raisedAt <= 3) top = level + 1;   // the last step up didn't hold: stay below it
    level++; good = 0; raisedAt = -1;
  } else if (med < fast && level > top) {
    if (++good >= 5) { level--; good = 0; raisedAt = windows; }
  } else good = 0;
  if (pixelRatio() !== before) subs.forEach(fn => fn());
}
