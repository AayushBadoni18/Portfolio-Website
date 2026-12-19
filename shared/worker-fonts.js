// A worker has its own fonts: add the page's Google Fonts faces for these families (CSS font shorthands, family in
// quotes) and wait for them, so text drawn there matches the page's.
export async function loadFonts(href, fonts) {
  const families = new Set(fonts.map(f => f.match(/"(.+)"/)[1]));
  const css = await (await fetch(href)).text(), get = (b, p) => (b.match(new RegExp(p + ':\\s*([^;]+);')) || [])[1];
  for (const [, b] of css.matchAll(/@font-face\s*{([^}]*)}/g)) {
    const family = get(b, 'font-family')?.replace(/['"]/g, '');
    if (families.has(family)) self.fonts.add(new FontFace(family, get(b, 'src'),
      { weight: get(b, 'font-weight') || 'normal', style: get(b, 'font-style') || 'normal', unicodeRange: get(b, 'unicode-range') || 'U+0-10FFFF' }));
  }
  await Promise.all(fonts.map(f => self.fonts.load(f)));
}
