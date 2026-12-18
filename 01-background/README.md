# 01-background

Shared white butterfly + grid background.

- `butterflies.js`: the engine (`createBackground(canvas, { theme: 'light' | 'dark', autostart })`). Themes and tunables live at the top. The flock is 75% of the original size (`count: 10.5` at 1440×900, scaled by screen area); the loader's butterflies match.
- After the hero, every section sits on a frosted glass panel (`02-navigation/panel.js`), so the butterflies mostly show only in the margins.
  - `hold(true)` + `sync(states)`: follow butterflies simulated elsewhere (the loader). `hold(false)`: fly on from there.
- **Dark zones** (`zones.js`, `darkZones(site)`): any section marked `data-theme="dark"` turns the whole environment dark while it's on screen. It starts once the section covers ~30% of the screen and is fully dark at ~75% (`ZONES` at the top). The engine's `setMix(0..1)` blends the sky, hues, grid, vignette and butterfly colours; flowers fade out and twinkling stars fade in. It also sets `html.is-dark`, which switches the nav and glass panels to their dark looks, and `--dark` (the eased blend) only on what tints with it: the glass layers (`.lg::before`) and the profile cards (`.pf-in`), through one injected rule, so their tint follows the scroll. It's registered as non-inheriting (`glass.css`), so the cards' contents aren't restyled as it eases. It's not set on `<html>`: a custom property there restyles the whole page every frame. Scripts read the blend with `darkMix()`. Used by the keyboard section.
- Clicks scatter butterflies only on empty background. Anything inside `a, button, input, textarea, select, label` or marked `data-solid` keeps its click.

**Handoff:** the main page (`/index.html`) creates this background paused, then runs the loader on top. During the नमस्ते zoom (or on Skip), the loader fades into a live picture of this white page while the white page mirrors the loader's butterflies exactly; then the loader removes itself and these butterflies fly on.
