/* ═════════════════════════════════════════════════════════════
   Section panel: every section after the hero sits on a big frosted glass panel
   (~81% of the section) with a thick liquid-glass bezel. The butterflies stay sharp
   in the margin around it and pass behind it only as soft blurs.
   framePanel(section) → the .panel element (the section's content is moved into it)
   ═════════════════════════════════════════════════════════════ */
import './panel.css';
import { liquidGlass } from './glass.js';

export const PANEL = { bezel: 22, scale: 90, frost: 22, saturate: 1.25 };

/** the same glass on an element you've laid out yourself (e.g. a section with a heading above its panel) */
export function glassPanel(el, opts = {}) {
  const P = { ...PANEL, ...opts };
  el.classList.add('panel');
  liquidGlass(el, { bezel: P.bezel, scale: P.scale, matte: P.frost, saturate: P.saturate });
  return el;
}

export function framePanel(section) {
  if (section.querySelector(':scope > .panel')) return section.querySelector(':scope > .panel');
  const panel = document.createElement('div');
  panel.className = 'panel';
  while (section.firstChild) panel.appendChild(section.firstChild);
  section.appendChild(panel);
  section.classList.add('has-panel');
  liquidGlass(panel, { bezel: PANEL.bezel, scale: PANEL.scale, matte: PANEL.frost, saturate: PANEL.saturate });
  return panel;
}
