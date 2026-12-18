# 04-keyboard

The tech stack as a 3D RGB keyboard in a dark section. Plain Three.js; the idea came from Naresh Khatri's 3D portfolio keyboard (no code taken, so no credit on the page).

- `skills.js`: every key. Name, category, role (the pill, e.g. PRIMARY LANGUAGE), the line about it, where it's used, its Simple Icons logo (or lettering when there's no logo) and its width. Five rows of 10 units, like a compact 60% board. Categories and their colours are at the top. All of it comes from the resume.
- `keyboard.js`: `mountKeyboard(section)` builds the section. Copy, the starting key, the hint, self-typing timing and RGB speed are in `KEYBOARD` at the top. Sizes (key gap, tray), the scroll ranges of the entrance (`SEQ`), the port position, the cord's route (`CORD`) and its coil (`COIL`) sit above `mountKeyboard`.
- `keyboard.css`: heading, HUD panel, readout and leader line; stacked on phones and portrait tablets.
**The section**
- The section is marked `data-theme="dark"`, so the whole page goes dark around it (`01-background/zones.js`): navy sky, stars instead of flowers, smoked nav and glass.
- **Heading above the panel, played by the scroll:** scrolling down builds it, scrolling up takes it apart again. "— TECH STACK // 01" draws its line and decodes, then "The tools I build with" in big white type: letters rise and un-blur one by one, then a band of light sweeps across. Once fully formed it glows softly and a few stars twinkle. Range: `HEAD_FROM` / `HEAD_TO` in `keyboard.js`.
- **Frosted panel** (same glass, lighter frost and a thin dark tint, so butterflies show through) with HUD details: corner brackets, a centre tick with a hint and + marks. An **RGB on/off switch** sits top right.
- **Readout (left):** the tool's name, huge, glowing in its category colour; an outlined role pill; the line about it; a divider; a meta row (category · where it's used). Starts on C++.
- **The board (right)**, a little bigger than v3's first cut.
- **Dot matrix** on the panel (a 2D canvas under the board): dots are biggest and brightest round the keyboard and shrink with distance; dots near the cursor swell. Tunables: `KEYBOARD.dots`.

**The board (right)**
- Matte black caps with full-colour legends, white modifiers, a violet Enter, tight gaps, on switches with red stems. Low reflections; one shadow-casting light so the keys shade each other.
- Dark bead-blasted tray case with a raised rim and a screw in each corner, on an RGB acrylic base, all sitting in a clear liquid-glass tray (rounded rim, bright glassy edges).
- RGB: rainbow between the keys, glow inside the acrylic edges and a soft halo behind. The switch turns it off and on; the selected key still glows with it off.
- The cord: a braided, telephone-style coil from the port, sagging a little behind the board, then rising out of the top of the panel. It sways gently once plugged in.

**How it behaves**
1. **Scrolling in (played by the scroll, reversed scrolling back up):** the board slides in from the side, then the coiled USB-C cable swings in from above and plugs into the back, and the board flickers on. Scroll back up and the cable unplugs, the lights go off and the board slides away. Ranges: `SEQ` in `keyboard.js`.
2. **Hover a key (tap on touch):** it presses, glows in its category colour (light spills onto its neighbours), the readout changes, and an orange dotted line curls once round the key and arcs over to the name. A small crosshair marks the key.
3. **Drag:** spins the board, with a fling; it eases back on its own. A click that doesn't move is still a key press.
4. **Left alone:** after a few seconds it types a random key now and then by itself.
5. **Phones:** readout on top, the board below, facing straight on.

**Debug hooks:** the stage carries `data-power` (`on`/`off`).

**Performance:**
- Renders every frame only while on screen, because the RGB animates. Completely stopped when off screen.
- Pre-baked environment lighting (kept low), one shadow map from a single light, and one small point light for the selected key.
- Switches drawn as 2 instanced meshes; the coiled cable is built once and moved as one piece.
- DPR capped at 2.

**Accessibility:** the canvas is decorative; a visually hidden list carries every skill, its role, line and where it's used. The readout is `aria-live`. Reduced motion means no slide-in, no self-typing, the cable already plugged in, and a still rainbow.

Next (with 05-projects-book): the same keyboard shrinks and docks beside the book, pressing each project's keys.
