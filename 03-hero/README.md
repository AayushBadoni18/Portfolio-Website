# 03-hero

Photo, looping name, About me, location pill, roles box. Layout and motion after dennissnellenberg.com's hero.

- `hero.js`: `mountHero(section)` builds the hero; returns `{ reveal() }` (called when the loader finishes). Text (name, roles, About me, location), loop speed and scroll feel are in `HERO` at the top.
- `hero.css`: layout, the globe, the Dennis-style entrance (rise from 50vh, expo ease-out, 0.05 s stagger).
- `assets/photo-no-bg.webp`: the cutout in use (1086×1448, WebP q90, 130 KB). `photo-no-bg.png` is its lossless source; `photo-grey.png` is kept as a spare.

**Layers, back → front:** site background → "Aayush Badoni •" line (Inter Tight Bold, white with a thick black outline, behind the body) → photo (soft shadow, drifts slower than the page on scroll) → About me text (top left, straight on the background) · Located In India pill · ↘ roles in liquid glass (draggable) · Scroll cue.

**Highlights strip:** a dark strip along the bottom of the hero that the photo stands on, so the cut-off photo looks grounded. It scrolls the resume highlights (`HERO.highlights`).

**Phones and portrait tablets:** the hero stacks. The first screen is the photo with the name running behind the head; below it, on white, come the roles box, the location pill and About me. The roles box isn't draggable on touch screens. Landscape tablets keep the desktop layout, slightly tightened.

**Name motion:** loops left → right; scrolling up reverses it; scrolling fast speeds it up (up to 6×) and leans the letters, then it settles.

Removed along the way: the rotating role ring, the extra hero butterfly layers, flowers clustered around the name, and butterflies landing on the name (cost frames, not needed).
