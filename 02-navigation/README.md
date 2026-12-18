# 02-navigation

Liquid-glass nav bar, scrollbar, menus, dialogs

- `glass.js` — `liquidGlass(el, opts)`: a matte, frosted middle with a ~10px clear rim that refracts what's behind it (SVG displacement map as `backdrop-filter`, Chromium). Other browsers get a fully frosted fallback. Reusable for menus/dialogs in later sections.
- `glass.css` — the matte middle layer, the reflective rim, and the cursor highlight.
- Nav is 1.5× the first size, in Inter Tight.
- `nav.js` / `nav.css` — `mountNav()`: pill nav (AB · Skills · Projects · Profiles · About · Contact · Resume), sliding highlight on hover / current section, smooth jumps, mobile glass sheet (Menu/Close, Esc, tap outside), draggable glass scrollbar (hidden on touch devices).
- Links / labels live in `NAV` at the top of `nav.js`.
- `panel.js` / `panel.css` — `framePanel(section)`: the big frosted glass panel every section after the hero sits on. It covers ~81% of the section (5vh / 5vw margin), has a 22px liquid-glass bezel and a heavier frost (22px blur, milky tint), so butterflies only pass behind it as soft colour and stay sharp in the margin. Tunables in `PANEL`. `glassPanel(el)` puts the same glass on an element you've laid out yourself (the keyboard uses it so its heading sits above the panel).
- **Dark looks:** under `html.is-dark` (set by `01-background/zones.js`) the nav, the glass and the panels switch to smoked glass with white text.
