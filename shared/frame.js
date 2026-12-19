/* One animation frame for everything that follows the scroll.
   Each frame runs every queued job's read() first (measure: rects, sizes, scroll), then every job's write(now, measured).
   Reads all come before any write, so the page lays out at most once for all of them, instead of once for every module
   that measures after another one has already changed a style that frame (each of those reads forces a fresh layout).

     schedule(job)   job = { read?(now) → value, write(now, value) }; runs on the next frame. Queuing it again from
                     write() keeps it going frame after frame; a job queued twice in one frame still runs once.

   While something keeps asking for the next frame, the time between frames goes to shared/quality.js (adaptive
   resolution for the 3D scenes). */
import { sample } from './quality.js';

// the page's 30 Hz grid: whole 1/30 s of the page clock (the frame time every job gets). What redraws itself at 30 Hz does
// it when the beat changes, and stepped CSS loops start on it (stepped.js), so everything under a liquid-glass panel changes
// on the same frames: the panel re-filters at most 30 times a second instead of once for each thing on its own phase
export const BEAT = 1000 / 30, beat = now => Math.floor(now / BEAT);

const queue = new Set();
let raf = 0, last = 0, chained = false;

export function schedule(job) {
  queue.add(job);
  if (!raf) raf = requestAnimationFrame(run);
}

function run(now) {
  raf = 0;
  if (chained) sample(now - last);   // only frames an animation asked for back to back: idle gaps aren't slowness
  last = now;
  const jobs = [...queue]; queue.clear();
  const measured = jobs.map(j => (j.read ? j.read(now) : undefined));
  for (let i = 0; i < jobs.length; i++) jobs[i].write(now, measured[i]);
  chained = queue.size > 0;
}
