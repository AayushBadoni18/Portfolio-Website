/* ═════════════════════════════════════════════════════════════
   07 · Charts (SVG strings, drawn at the box's real pixel size; animated by CSS through --draw).
     cfGraph(contests, W, H)       Codeforces' own rating graph: its rank bands behind, gold line, white points, month ticks
     spark(contests, W, H, color)  a small rating line (CodeChef)
     shareBar(items)               a segmented share bar + legend ({ name, value, color })
     yearDays(year, maps, only)    the heatmap's days for a year: per-platform counts, totals, levels, week/row positions
     dayStats(days)                active days, longest streak, busiest day, total
   ═════════════════════════════════════════════════════════════ */
import { CF_RANKS } from './profiles.js';

const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const fmt = n => Math.round(n).toLocaleString('en-US');
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
let uid = 0;

export function cfGraph(contests, W, H) {
  if (!contests?.length || W < 40 || H < 40) return { svg: '', pts: [] };
  const L = 42, R = 10, T = 8, B = 22;
  const ts = contests.map(c => c.t), rs = contests.map(c => c.rating);
  const t0 = Math.min(...ts), t1 = Math.max(...ts), span = Math.max(1, t1 - t0);
  const cur = rs.at(-1), next = CF_RANKS.find(r => r[0] > cur)?.[0] ?? cur + 200;
  const lo = Math.max(0, Math.floor((Math.min(...rs) - 60) / 100) * 100), hi = Math.ceil((Math.max(next + 60, Math.max(...rs) + 80)) / 100) * 100;
  const x = t => L + (t - t0) / span * (W - L - R), y = r => T + (1 - (r - lo) / (hi - lo)) * (H - T - B);
  const pts = contests.map((c, i) => ({ ...c, x: x(c.t), y: y(c.rating), d: i ? c.rating - contests[i - 1].rating : c.rating - (c.old ?? 0) }));
  let g = '';
  // the rank bands, in Codeforces' colours, with their floors on the left
  CF_RANKS.forEach(([a, name, , band], i) => {
    const b = CF_RANKS[i + 1]?.[0] ?? 5000; if (b <= lo || a >= hi) return;
    const ya = y(Math.min(b, hi)), yb = y(Math.max(a, lo));
    g += `<rect class="g-bandr" x="${L}" y="${ya.toFixed(1)}" width="${W - L - R}" height="${(yb - ya).toFixed(1)}" fill="${band}" style="--k:${i}"/>`;
    if (a > lo) g += `<text class="g-axis" x="${L - 7}" y="${(yb + 3.5).toFixed(1)}" text-anchor="end">${a}</text>`;
    if (yb - ya > 18) g += `<text class="g-band" x="${W - R - 8}" y="${(ya + 13).toFixed(1)}" text-anchor="end">${name}</text>`;
  });
  // month ticks (at most ~8)
  const d0 = new Date(t0 * 1000), months = [];
  for (let d = new Date(d0.getFullYear(), d0.getMonth() + 1, 1); d.getTime() / 1000 <= t1; d.setMonth(d.getMonth() + 1)) months.push(new Date(d));
  const step = Math.ceil(months.length / Math.max(2, Math.floor((W - L) / 80)));
  months.forEach((d, i) => {
    if (i % step) return;
    const px = x(d.getTime() / 1000);
    g += `<line class="g-tick" x1="${px.toFixed(1)}" x2="${px.toFixed(1)}" y1="${T}" y2="${H - B}"/><text class="g-axis" x="${px.toFixed(1)}" y="${H - 6}" text-anchor="middle">${MON[d.getMonth()]}${d.getMonth() === 0 || i === 0 ? ` ’${String(d.getFullYear()).slice(2)}` : ''}</text>`;
  });
  const line = pts.map((p, i) => `${i ? 'L' : 'M'}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join('');
  g += `<path class="g-shadow" d="${line}" pathLength="1"/><path class="g-line" d="${line}" pathLength="1"/>`
    + pts.map((p, i) => `<circle class="g-pt" cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="3.6" style="--k:${(i / pts.length).toFixed(3)}"/>`).join('')
    + `<circle class="g-head" cx="${pts.at(-1).x.toFixed(1)}" cy="${pts.at(-1).y.toFixed(1)}" r="6"/>`
    + `<line class="g-cross" x1="-9" x2="-9" y1="${T}" y2="${H - B}"/><circle class="g-mark" r="6" cx="-20" cy="-20"/>`;
  return { svg: `<svg class="graph g-cf" viewBox="0 0 ${W} ${H}" aria-hidden="true">${g}</svg>`, pts };
}

export function spark(contests, W, H, color) {
  if (!contests?.length || W < 30 || H < 20) return '';
  const P = 8, rs = contests.map(c => c.rating), lo = Math.min(...rs) - 40, hi = Math.max(...rs) + 40;
  const pts = contests.map((c, i) => [P + (contests.length === 1 ? .5 : i / (contests.length - 1)) * (W - 2 * P), P + (1 - (c.rating - lo) / (hi - lo)) * (H - 2 * P - 4)]);
  const line = pts.map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(''), id = `sp${uid++}`;
  return `<svg class="graph g-spark" viewBox="0 0 ${W} ${H}" aria-hidden="true" style="--c:${color}">
    <defs><linearGradient id="${id}" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="${color}" stop-opacity=".28"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></linearGradient></defs>
    <path class="g-area" d="${line}L${pts.at(-1)[0]},${H}L${pts[0][0]},${H}Z" fill="url(#${id})"/><path class="g-line" d="${line}" pathLength="1"/>
    ${pts.map((p, i) => `<circle class="g-pt" cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="3.4" style="--k:${(i / pts.length).toFixed(3)}"/>`).join('')}
    <circle class="g-head" cx="${pts.at(-1)[0].toFixed(1)}" cy="${pts.at(-1)[1].toFixed(1)}" r="5.5"/></svg>`;
}

export function shareBar(items) {
  const tot = items.reduce((s, x) => s + (x.value || 0), 0) || 1;
  return `<div class="pf-share">${items.map((x, i) => `<i style="--w:${((x.value || 0) / tot).toFixed(4)};--k:${i};--c:${x.color}" title="${esc(x.name)}: ${fmt(x.value || 0)}"></i>`).join('')}</div>
    <ul class="pf-legend">${items.map((x, i) => `<li style="--c:${x.color};--k:${i}"><i></i><span>${esc(x.name)}</span><b>${fmt(x.value || 0)}</b><em>${Math.round((x.value || 0) / tot * 100)}%</em></li>`).join('')}</ul>`;
}

/* ── heatmap ── */
const iso = d => d.toISOString().slice(0, 10);
export function yearDays(year, maps, only = 'all', today = iso(new Date())) {
  const first = new Date(Date.UTC(year, 0, 1)), lead = first.getUTCDay(), out = [];
  for (let d = new Date(first); d.getUTCFullYear() === year; d.setUTCDate(d.getUTCDate() + 1)) {
    const k = iso(d), n = Math.round((d - first) / 864e5) + lead;
    const by = { cf: maps.cf?.[k] || 0, lc: maps.lc?.[k] || 0, gh: maps.gh?.[k] || 0 };
    const total = only === 'all' ? by.cf + by.lc + by.gh : by[only];
    out.push({ k, col: Math.floor(n / 7), row: n % 7, by, total, future: k > today, month: d.getUTCMonth(), date: d.getUTCDate() });
  }
  // levels by the year's own spread, so a quiet year still shows its shape
  const vals = out.filter(d => d.total > 0).map(d => d.total).sort((a, b) => a - b), q = p => vals[Math.min(vals.length - 1, Math.floor(p * vals.length))] || 1;
  const cuts = [q(.25), q(.5), q(.8)];
  out.forEach(d => { d.level = d.total <= 0 ? 0 : d.total <= cuts[0] ? 1 : d.total <= cuts[1] ? 2 : d.total <= cuts[2] ? 3 : 4; });
  return out;
}
export function dayStats(days) {
  let best = 0, run = 0, top = null, total = 0, active = 0;
  for (const d of days) {
    if (d.future) break;
    total += d.total;
    if (d.total > 0) { active++; run++; best = Math.max(best, run); if (!top || d.total > top.total) top = d; } else run = 0;
  }
  return { total, active, streak: best, top };
}
export const dayLabel = d => `${MON[d.month]} ${d.date}`;
export { MON };
