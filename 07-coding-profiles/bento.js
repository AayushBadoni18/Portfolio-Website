/* ═════════════════════════════════════════════════════════════
   07 · Coding profiles v2: a live scoreboard.
   A bento grid on the glass panel, every cell filled at every width:
     Codeforces (rank title, rating, the rating graph the Codeforces way)   LeetCode (difficulty bars, contest steps, 3D badges)
     CodeChef (stars as CodeChef draws them, global + country rank)      HackerRank (their own badge)      Totals (share bar)
     Activity (Codeforces + LeetCode + GitHub in one calendar, 2025 | 2026)   GitHub (languages, latest pushes)
   motion   a tile plays its entrance once it's on screen (sharp well before the section is centred), replays after leaving
   hover    tilt toward the cursor, a light under it, a border glow that follows it
   flip     click a tile (or its ⟲ button) and it turns over to show what's behind
   mountProfiles(section)
   ═════════════════════════════════════════════════════════════ */
import '../02-navigation/glass.css';
import './bento.css';
import { glassPanel } from '../02-navigation/panel.js';
import { liquidGlass } from '../02-navigation/glass.js';
import { dotMatrix } from '../02-navigation/dots.js';
import { sectionHeading, playHeading } from '../02-navigation/heading.js';
import { PF, H, LINK, HR, cfRank, ccStars, CC_COLORS, LC_COLORS, LANG_COLORS, SRC } from './profiles.js';
import { loadStats, badgeSrc } from './data.js';
import { cfGraph, spark, shareBar, yearDays, dayStats, dayLabel, MON } from './viz.js';
import { hrCoin, coin, syncSpins, bakeRims } from './badges.js';
import { cameraFlight } from './flight.js';
import { steppedKeyframes, EASE, onGrid } from '../shared/stepped.js';

// the section's loops, stepped (see shared/stepped.js): they all sit on the glass panel
steppedKeyframes('pf-pulse', 1.8, [[0, [0, .6]], [.7, [1, 0], EASE.easeOut], [1, [1, 0]]], ([s, o]) => `transform:scale(calc(1 + (var(--to) - 1) * ${s}));opacity:${o}`);
steppedKeyframes('pf-sheen', 5, [[0, 100], [.55, 100], [.85, 0, EASE.easeInOut], [1, 0]], v => `background-position:${v}% 0`);
steppedKeyframes('pf-head', 2, [[0, 0], [.5, 1, EASE.easeInOut], [1, 0, EASE.easeInOut]], e => `transform:scale(${1 + .7 * e});opacity:calc(clamp(0, (var(--draw) - .96) * 25, 1) * ${1 - e} + ${.4 * e})`);
steppedKeyframes('pf-coin', 7, [[0, 0], [1, 360, EASE.linear]], v => `transform:rotateY(${v}deg)`);
steppedKeyframes('pf-gloss', 9, [[0, 140], [.72, 140], [1, -40, EASE.easeInOut]], v => `background-position:${v}% 0, 0 0`);
// the same sweep as a sliding layer (front faces, bento.css): background-position p% of a 260%-wide image = moving it
// by -(1.6 / 2.6)·p% of its own width
steppedKeyframes('pf-sweep', 9, [[0, 140], [.72, 140], [1, -40, EASE.easeInOut]], v => `transform:translateX(${+(-v * 1.6 / 2.6).toFixed(4)}%)`);
import SAVED from './fallback.json';
import cfLogo from '../06-carousel/logos/_src/codeforces-icon-180.png';
import ccLogo from '../06-carousel/logos/_src/codechef-cc-logo-mobile-1.svg';
import hrLogo from '../06-carousel/logos/_src/HackerRank_Icon-1000px.png';
import lcLogo from './logos/leetcode.svg';
import ghLogo from './logos/github.svg';

const fmt = n => Math.round(n).toLocaleString('en-US');
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const RTF = new Intl.RelativeTimeFormat('en', { numeric: 'auto' });
function ago(iso) {
  const s = (Date.parse(iso) - Date.now()) / 1000;
  for (const [u, n] of [['year', 31536e3], ['month', 2592e3], ['week', 604800], ['day', 86400], ['hour', 3600], ['minute', 60]]) if (Math.abs(s) >= n) return RTF.format(Math.round(s / n), u);
  return 'just now';
}
const YEARS = [2025, 2026];
const NOW_YEAR = Math.min(Math.max(new Date().getFullYear(), YEARS[0]), YEARS.at(-1));

/* ── odometer: each digit a strip of 0–9 twice, so it spins a full turn on its way up ── */
function odometer(el, plain = false) {   // plain: no thousands comma (ratings)
  let val = 0, on = false, strips = [];
  const show = plain ? n => String(Math.round(n)) : fmt;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  el.setAttribute('role', 'img');   // read as its label (the number), not as the spinning digit strips; aria-label needs a role
  function build(s) {
    el.innerHTML = [...s].map(ch => /\d/.test(ch)
      ? `<span class="od" aria-hidden="true"><span class="os">${[...'01234567890123456789'].map(d => `<i>${d}</i>`).join('')}</span></span>`
      : `<span class="op" aria-hidden="true">${ch}</span>`).join('');
    strips = [...el.querySelectorAll('.os')];
  }
  function paint() {
    const s = show(val);
    if (el.dataset.s !== s) {
      const rebuilt = !el.dataset.s || el.dataset.s.length !== s.length;
      el.dataset.s = s; el.setAttribute('aria-label', s);
      if (rebuilt) { build(s); if (on && !reduced) { strips.forEach(x => x.style.transform = 'translateY(0)'); el.offsetWidth; } }
    }
    const ds = [...s].filter(c => /\d/.test(c));
    strips.forEach((x, i) => {
      x.style.transitionDelay = reduced ? '0s' : `${(strips.length - 1 - i) * 70}ms`;
      x.style.transform = `translateY(${-(on ? +ds[i] + 10 : 0) * 5}%)`;
    });
  }
  el.classList.add('odo'); paint();
  return { set(v) { val = v ?? 0; paint(); }, show() { if (!on) { on = true; paint(); } }, hide() { if (on) { on = false; paint(); } } };
}

export function mountProfiles(section) {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  section.classList.add('pf');

  const head = (id, name, logo, { link = true, src = true } = {}) => `
    <header class="pf-top">${logo ? `<img class="pf-logo" src="${logo}" alt="" width="26" height="26">` : ''}<span class="pf-name">${name}</span>
      ${src ? '<span class="pf-src" data-src></span>' : '<span class="pf-gap"></span>'}
      ${link ? `<a class="pf-open" href="${LINK[id]}" target="_blank" rel="noopener" aria-label="Open my ${name} profile (new tab)">Open <span aria-hidden="true">↗</span></a>` : ''}
      <button class="pf-flip" type="button" aria-label="Turn the ${name} card over" aria-pressed="false"><span aria-hidden="true">⟲</span></button></header>`;
  const tile = (id, name, logo, accent, front, back, opts) => `
    <article class="pf-tile pf-${id}" style="--a:${accent}" data-id="${id}">
      <div class="pf-card">
        <div class="pf-in pf-front"><span class="pf-glow" aria-hidden="true"></span><span class="pf-sweep" aria-hidden="true"></span>${head(id, name, logo, opts)}${front}</div>
        <div class="pf-in pf-back" aria-hidden="true" inert><span class="pf-glow" aria-hidden="true"></span>${head(id, name, logo, opts)}${back}</div>
      </div>
    </article>`;
  const stat = (k, label, plain) => `<div class="pf-stat"><span class="pf-k">${label}</span><span class="pf-v" data-o="${k}"${plain ? ' data-plain' : ''}></span></div>`;

  section.innerHTML = `
    ${sectionHeading(PF, 'pf-head')}
    <div class="pf-fly"><div class="pf-stick">
    <p class="pf-hud" aria-hidden="true"></p>
    <div class="pf-panel">
      <div class="pf-glass" aria-hidden="true"></div>
      <div class="pf-grid">
        ${tile('cf', 'Codeforces', cfLogo, '#03a89e', `
          <div class="cf-id">
            <div class="cf-who"><p class="cf-rank" data-t="cf-rank"></p><p class="cf-handle">${H.cf}</p></div>
            <div class="cf-rating"><span class="pf-big cf-num" data-o="cf-rating" data-plain></span><span class="pf-k">contest rating</span></div>
          </div>
          <p class="cf-line" data-t="cf-line"></p>
          <div class="pf-next"><div class="pf-next-t"><span data-t="cf-next"></span><b data-t="cf-togo"></b></div><div class="pf-meter"><i data-t="cf-meter"></i></div></div>
          <div class="pf-row">${stat('cf-contests', 'Rated contests')}${stat('cf-best', 'Best rank')}${stat('cf-solved', 'Solved')}${stat('cf-max', 'Peak', true)}</div>
          <div class="pf-graph" data-g="cf"></div><div class="pf-tip" role="status"></div>`, `
          <p class="pf-back-t">Best contests</p>
          <ol class="pf-list" data-t="cf-best3"></ol>
          <div class="pf-row pf-row-b" data-t="cf-facts"></div>`)}

        ${tile('lc', 'LeetCode', lcLogo, '#ffa116', `
          <div class="lc-top">
            <div class="lc-solved"><span class="pf-big" data-o="lc-all"></span><span class="lc-of">/ <span data-t="lc-total"></span> solved</span></div>
            <div class="lc-rankchip"><span class="pf-k">Global ranking</span><b data-o="lc-ranking"></b></div>
          </div>
          <div class="lc-diff">
            ${['easy', 'medium', 'hard'].map((d, i) => `<div class="lc-d" style="--c:${LC_COLORS[d]};--k:${i}"><span class="lc-dn">${d[0].toUpperCase() + d.slice(1)}</span><span class="lc-dv"><b data-o="lc-${d}"></b> / <span data-t="lc-${d}-t"></span></span><div class="lc-bar"><i data-t="lc-${d}-f"></i></div></div>`).join('')}
          </div>
          <div class="lc-contest">
            <span class="pf-k">Contest rating</span><p class="lc-ct"><b data-t="lc-crating"></b><span class="lc-cnote" data-t="lc-cnote"></span></p>
          </div>
          <div class="lc-badges"><div class="lc-coins" data-t="lc-coins"></div>
            <div class="lc-streak"><span><b data-o="lc-streak"></b> day streak</span><span><b data-o="lc-days"></b> active days</span></div></div>`, `
          <p class="pf-back-t">Year on year</p>
          <div class="pf-yoy" data-t="lc-yoy"></div>
          <p class="pf-back-t">Badges</p>
          <ul class="pf-list pf-list-plain" data-t="lc-blist"></ul>`)}

        ${tile('cc', 'CodeChef', ccLogo, '#3366cc', `
          <div class="cc-top">
            <div class="cc-rating"><span class="pf-big pf-mid" data-o="cc-rating" data-plain></span><span class="cc-div" data-t="cc-div"></span></div>
            <div class="cc-stars" data-t="cc-stars"></div>
          </div>
          <p class="cc-high">Highest rating <b data-t="cc-max"></b></p>
          <div class="cc-ranks"><div><b data-o="cc-global"></b><span>Global rank</span></div><div><b data-o="cc-country"></b><span>Country rank</span></div></div>
          <div class="pf-graph pf-small" data-g="cc"></div>`, `
          <p class="pf-back-t">Rated contests</p>
          <table class="pf-table" data-t="cc-table"></table>`)}

        ${tile('hr', 'HackerRank', hrLogo, '#1ba94c', `
          <div class="hr-coins">${[{ track: HR.track, stars: HR.stars, level: HR.level.toLowerCase() }, ...HR.more.map(m => ({ track: m.track, stars: m.stars, level: 'bronze' }))].map(hrCoin).join('')}</div>
          <p class="hr-sub"><b data-o="hr-solved"></b> problems solved</p>`, `
          <p class="pf-back-t">The badges</p>
          <ul class="pf-list pf-list-plain">
            <li><b>Problem Solving</b>&nbsp;HackerRank's algorithms + data structures track. Gold, 6★ is its highest tier.</li>
            ${HR.more.map(m => `<li><b>${m.track}</b>&nbsp;${m.stars}★, bronze.</li>`).join('')}
          </ul>`, { src: false })}

        ${tile('tot', 'Across platforms', '', '#ff7a3d', `
          <div class="tot-main"><span class="pf-big" data-o="tot-solved"></span><span class="pf-k">problems solved</span></div>
          <div data-t="tot-share"></div>
          <div class="tot-foot">
            <div class="tot-c"><b data-o="tot-contests"></b><span class="pf-k">contests</span></div>
            <div class="tot-r" data-t="tot-ratings"></div>
          </div>`, `
          <p class="pf-back-t">How it's counted</p>
          <ul class="pf-list pf-list-plain" data-t="tot-how"></ul>`, { link: false, src: false })}

        ${tile('hm', 'Activity', '', '#2da44e', `
          <div class="hm-bar">
            <div class="pf-seg" role="tablist" aria-label="Year">${YEARS.map(y => `<button role="tab" type="button" data-year="${y}" aria-selected="${y === NOW_YEAR}">${y}</button>`).join('')}<i class="pf-seg-thumb" aria-hidden="true"></i></div>
            <div class="hm-filters" role="group" aria-label="Platform">${[['all', 'All', '#2da44e'], ...Object.entries(SRC).map(([k, v]) => [k, v.name, v.color])].map(([k, n, c]) => `<button type="button" data-only="${k}" style="--c:${c}" aria-pressed="${k === 'all'}">${n}</button>`).join('')}</div>
          </div>
          <div class="hm-stats" data-t="hm-stats"></div>
          <div class="hm-scroll"><div class="hm">
            <div class="hm-months" data-t="hm-months"></div>
            <div class="hm-days" aria-hidden="true"><span></span><span>Mon</span><span></span><span>Wed</span><span></span><span>Fri</span><span></span></div>
            <div class="hm-grid" data-t="hm-grid" role="img"></div>
            <span class="hm-ml" aria-hidden="true">by<br>month</span><div class="hm-mbars" data-t="hm-mbars" aria-hidden="true"></div>
            <i class="hm-hl hm-hl-c" aria-hidden="true"></i><i class="hm-hl hm-hl-r" aria-hidden="true"></i>
            <div class="hm-tip" role="status"></div>
          </div></div>
          <div class="hm-key"><span>Less</span>${[0, 1, 2, 3, 4].map(l => `<i class="l${l}"></i>`).join('')}<span>More</span></div>`, `
          <p class="pf-back-t">Where the squares come from</p>
          <ul class="pf-list pf-list-plain">
            <li><b style="color:${SRC.cf.color}">Codeforces</b> every submission, live from its API</li>
            <li><b style="color:${SRC.lc.color}">LeetCode</b> submissions per day, from its calendar</li>
            <li><b style="color:${SRC.gh.color}">GitHub</b> contributions per day</li>
          </ul>`, { link: false, src: false })}

        ${tile('gh', 'GitHub', ghLogo, '#7d70ff', `
          <div class="gh-top"><span class="pf-k">Contributions, last 12 months</span><span class="pf-big pf-mid" data-o="gh-contrib"></span>
            <p class="gh-delta" data-t="gh-delta"></p></div>
          <div class="gh-mini">${stat('gh-active', 'Active days')}${stat('gh-repos', 'Own repositories')}</div>
          <div class="gh-weeks"><span class="pf-k">Contributions per week</span><div class="gh-wbars" data-t="gh-wbars"></div><div class="gh-wlab" data-t="gh-wlab"></div></div>
          <div data-t="gh-langs"></div>
          <ul class="pf-repos" data-t="gh-recent"></ul>`, `
          <p class="pf-back-t">Languages, by code size</p>
          <ul class="pf-list pf-list-plain" data-t="gh-lang-all"></ul>`)}
      </div>
    </div>
    </div></div>`;

  const $ = s => section.querySelector(s), $$ = s => [...section.querySelectorAll(s)];
  const T = k => $$(`[data-t="${k}"]`);
  const setT = (k, html) => T(k).forEach(e => { e.innerHTML = html; });
  // the block is clear liquid glass (the cards on it are the matte part), with a dot matrix that answers the cursor
  const glass = $('.pf-glass'), panel = $('.pf-panel');
  glassPanel(glass, { frost: 2.5 });
  dotMatrix(glass, { on: panel, cls: 'pf-dots' });
  panel.addEventListener('pointermove', e => {   // the rim's highlight follows the cursor even over the cards
    const r = glass.getBoundingClientRect(); glass.style.setProperty('--lg-mx', `${e.clientX - r.left}px`); glass.style.setProperty('--lg-my', `${e.clientY - r.top}px`);
  });
  playHeading($('.pf-head'), { eyebrow: PF.eyebrow, from: 0.85, to: 0.35 });
  $$('.pf-seg').forEach(el => liquidGlass(el, { bezel: 6, scale: 26, matte: 3 }));

  /* ── odometers (front and back faces can both show a number) ── */
  const O = {};
  $$('[data-o]').forEach(el => { (O[el.dataset.o] ||= []).push(odometer(el, el.hasAttribute('data-plain'))); });
  const setO = (k, v) => (O[k] || []).forEach(o => o.set(v));
  const tiles = $$('.pf-tile').map((el, i) => ({ el, i, odos: [...el.querySelectorAll('[data-o]')].flatMap(e => O[e.dataset.o]).filter((o, j, a) => a.indexOf(o) === j) }));

  /* ── charts drawn at their box's real size, redrawn when it changes ── */
  const charts = {}, chartKey = {};
  let cfPts = [], cfW = 1, cfH = 1;
  function chart(key, host, draw) {
    charts[key] = { host, draw };
    const W = Math.round(host.clientWidth), Hh = Math.round(host.clientHeight), k = `${draw.key}|${W}x${Hh}`;
    if (chartKey[key] === k || W < 30 || Hh < 30) return;
    chartKey[key] = k; draw.run(host, W, Hh);
  }
  const ro = new ResizeObserver(() => Object.entries(charts).forEach(([k, c]) => chart(k, c.host, c.draw)));

  /* ── activity heatmap ── */
  let S0 = null, hmYear = NOW_YEAR, hmOnly = 'all', hmDays = [];
  const grid = $('[data-t="hm-grid"]');
  grid.innerHTML = Array.from({ length: 54 * 7 }, (_, i) => `<i class="c" style="--c:${Math.floor(i / 7)};--r:${i % 7}"></i>`).join('');
  const cells = [...grid.children];
  function drawHeat() {
    if (!S0) return;
    const maps = { cf: S0.cf?.days, lc: S0.lc?.days, gh: S0.gh?.days };
    hmDays = yearDays(hmYear, maps, hmOnly);
    const at = new Map(hmDays.map((d, j) => [d.col * 7 + d.row, j]));
    const cols = Math.max(...hmDays.map(d => d.col)) + 1;
    cells.forEach((c, i) => {
      const j = at.get(i), d = hmDays[j];
      c.className = `c ${Math.floor(i / 7) >= cols ? 'gone' : d ? `l${d.level}${d.future ? ' fu' : ''}` : 'out'}`;
      c.dataset.i = d ? j : '';
    });
    grid.style.setProperty('--cols', cols); $('.hm').style.setProperty('--cols', cols);
    // month labels at the column of each 1st
    setT('hm-months', hmDays.filter(d => d.date === 1).map(d => `<span style="--c:${d.col}">${MON[d.month]}</span>`).join(''));
    const st = dayStats(hmDays), all = { cf: 0, lc: 0, gh: 0 };
    hmDays.forEach(d => { if (!d.future) for (const k in all) all[k] += d.by[k]; });
    // by month: a stacked bar per month, sitting under that month's weeks
    const keys = hmOnly === 'all' ? Object.keys(SRC) : [hmOnly];
    const months = Array.from({ length: 12 }, (_, m) => {
      const ds = hmDays.filter(d => d.month === m), by = Object.fromEntries(keys.map(k => [k, ds.reduce((s, d) => s + d.by[k], 0)]));
      return { m, c0: ds[0].col, c1: ds.at(-1).col + 1, by, sum: keys.reduce((s, k) => s + by[k], 0) };
    });
    const mmax = Math.max(1, ...months.map(x => x.sum));
    setT('hm-mbars', months.map(x => `<div class="mb" style="--l:${x.c0};--w:${x.c1 - x.c0};--k:${x.m}" title="${MON[x.m]}: ${fmt(x.sum)}">${keys.map(k => `<i style="--h:${(x.by[k] / mmax).toFixed(4)};--c:${SRC[k].color}"></i>`).join('')}<b>${x.sum ? fmt(x.sum) : ''}</b></div>`).join(''));
    setT('hm-stats', `
      <div><b>${fmt(st.total)}</b><span>${hmOnly === 'all' ? 'submissions + contributions' : hmOnly === 'gh' ? 'contributions' : 'submissions'}</span></div>
      <div><b>${st.active}</b><span>active days</span></div>
      <div><b>${st.streak}</b><span>longest streak</span></div>
      <div><b>${st.top ? `${st.top.total}` : '—'}</b><span>${st.top ? `busiest day, ${dayLabel(st.top)}` : 'busiest day'}</span></div>`);
    grid.setAttribute('aria-label', `${hmYear}: ${st.active} active days, longest streak ${st.streak} days. Codeforces ${all.cf} submissions, LeetCode ${all.lc} submissions, GitHub ${all.gh} contributions.`);
    $('.pf-hm').classList.remove('ripple'); void grid.offsetWidth; $('.pf-hm').classList.add('ripple');
  }
  $$('.pf-seg [data-year]').forEach(b => b.addEventListener('click', e => {
    e.stopPropagation(); hmYear = +b.dataset.year;
    $$('.pf-seg [data-year]').forEach(x => x.setAttribute('aria-selected', x === b));
    seat(); drawHeat();
  }));
  $$('.hm-filters [data-only]').forEach(b => b.addEventListener('click', e => {
    e.stopPropagation(); hmOnly = b.dataset.only;
    $$('.hm-filters [data-only]').forEach(x => x.setAttribute('aria-pressed', x === b));
    drawHeat();
  }));
  function seat() {   // slide the segmented control's thumb under the chosen year
    const seg = $('.pf-seg'), on = seg.querySelector('[aria-selected="true"]'), th = seg.querySelector('.pf-seg-thumb');
    th.style.width = `${on.offsetWidth}px`; th.style.transform = `translateX(${on.offsetLeft}px)`;
  }
  const hm = $('.hm'), tipH = $('.hm-tip'), hlC = $('.hm-hl-c'), hlR = $('.hm-hl-r');
  grid.addEventListener('pointermove', e => {
    const c = e.target.closest('.c'); if (!c || c.dataset.i === '') { hm.classList.remove('hov'); return; }
    const d = hmDays[+c.dataset.i], r = c.getBoundingClientRect(), hr = hm.getBoundingClientRect();
    hlC.style.transform = `translateX(${r.left - hr.left}px)`; hlC.style.width = `${r.width}px`;
    hlR.style.transform = `translateY(${r.top - hr.top}px)`; hlR.style.height = `${r.height}px`;
    tipH.innerHTML = `<b>${dayLabel(d)}, ${hmYear}</b>${d.future ? '<span>still to come</span>' : Object.entries(SRC).map(([k, v]) => `<span style="--c:${v.color}"><i></i>${v.name}<em>${d.by[k]}</em></span>`).join('')}`;
    tipH.style.left = `${r.left - hr.left + r.width / 2}px`; tipH.style.top = `${r.top - hr.top}px`;
    tipH.classList.toggle('flip', r.left - hr.left > hr.width * .72); tipH.classList.toggle('flipl', r.left - hr.left < hr.width * .2);
    hm.classList.add('hov');
  });
  grid.addEventListener('pointerleave', () => hm.classList.remove('hov'));

  /* ── where each number came from ── */
  function srcLabel(S, p, f) {
    const s = S.src?.[p]?.[f];
    if (s === 'live') return ['live', 'Live'];
    if (s === 'daily') return ['daily', S.meta?.dailyAt ? `Updated ${ago(S.meta.dailyAt)}` : 'Updated today'];
    return ['saved', S.meta?.savedAt ? `Saved ${ago(S.meta.savedAt)}` : 'Saved'];
  }
  const setSrc = (id, [kind, text]) => $$(`.pf-${id} [data-src]`).forEach(el => {
    if (el.textContent !== text) { el.textContent = text; el.dataset.kind = kind; el.classList.remove('ping'); void el.offsetWidth; el.classList.add('ping'); }
  });

  /* ── fill in (the saved numbers at once, again whenever fresher ones arrive) ── */
  function update(S) {
    S0 = S;
    const { cf = {}, lc = {}, cc = {}, gh = {} } = S;
    // Codeforces, the way its profile page says it
    const rk = cfRank(cf.rating ?? 0), mx = cfRank(cf.max ?? 0);
    $('.pf-cf').style.setProperty('--a', rk.color); $('.pf-cf').style.setProperty('--band', rk.band);
    setT('cf-rank', rk.title);
    setT('cf-line', `Contest rating: <b style="color:${rk.color}">${cf.rating ?? '—'}</b> (max. <span style="color:${mx.color}">${mx.title.toLowerCase()}, ${cf.max ?? '—'}</span>)`);
    if (rk.next && cf.rating) {   // how far through this rank, toward the next
      const lo = rk.floor, hi = rk.next[0];
      setT('cf-next', `${rk.title} → <span style="color:${rk.next[2]}">${rk.next[1]}</span>`);
      setT('cf-togo', `${hi - cf.rating} to go`);
      T('cf-meter').forEach(e => { e.style.setProperty('--f', ((cf.rating - lo) / (hi - lo)).toFixed(3)); e.style.setProperty('--c2', rk.next[2]); });
    }
    setO('cf-rating', cf.rating); setO('cf-max', cf.max); setO('cf-contests', cf.contests?.length); setO('cf-best', cf.bestRank); setO('cf-solved', cf.solved);
    chart('cf', $('[data-g="cf"]'), { key: cf.contests?.map(c => c.rating).join(), run(host, W, Hh) { const G = cfGraph(cf.contests, W, Hh); host.innerHTML = G.svg; cfPts = G.pts; cfW = W; cfH = Hh; } });
    const best = [...(cf.contests || [])].map((c, i, a) => ({ ...c, d: c.rating - (c.old ?? a[i - 1]?.rating ?? 0) })).sort((a, b) => a.rank - b.rank).slice(0, 3);
    setT('cf-best3', best.map(c => `<li><span>${esc(c.name)}</span><b>#${fmt(c.rank)}</b><em class="${c.d >= 0 ? 'up' : 'dn'}">${c.d >= 0 ? '+' : ''}${c.d}</em></li>`).join(''));
    const jumps = (cf.contests || []).map((c, i, a) => ({ ...c, d: i ? c.rating - a[i - 1].rating : 0 })), jump = jumps.reduce((a, b) => b.d > a.d ? b : a, { d: 0 });
    const first = cf.contests?.[0];
    setT('cf-facts', `<div class="pf-stat"><span class="pf-k">Biggest jump</span><span class="pf-v">+${jump.d}</span></div>
      <div class="pf-stat"><span class="pf-k">First rated</span><span class="pf-v">${first ? new Date(first.t * 1000).toLocaleDateString('en-GB', { month: 'short', year: 'numeric' }) : '—'}</span></div>
      <div class="pf-stat"><span class="pf-k">Started at</span><span class="pf-v">${first?.rating ?? '—'}</span></div>`);
    setSrc('cf', srcLabel(S, 'cf', 'rating'));

    // LeetCode
    const tot = lc.totals || {};
    setO('lc-all', lc.all); setO('lc-ranking', lc.ranking); setO('lc-streak', lc.streak); setO('lc-days', lc.activeDays);
    setT('lc-total', tot.all ? fmt(tot.all) : '—');
    for (const d of ['easy', 'medium', 'hard']) {
      setO(`lc-${d}`, lc[d]); setT(`lc-${d}-t`, tot[d] ? fmt(tot[d]) : '—');
      T(`lc-${d}-f`).forEach(e => e.style.setProperty('--f', tot[d] ? Math.min(1, (lc[d] || 0) / tot[d]).toFixed(4) : 0));
    }
    // the rating LeetCode's page shows; until it hands out a global ranking, say so
    setT('lc-crating', lc.contestRating ? fmt(lc.contestRating) : '—');
    setT('lc-cnote', lc.unrated === false && lc.contestRank ? `Top ${lc.top}% · global ${fmt(lc.contestRank)}` : '(currently unrated)');
    const bkey = (lc.badges || []).map(b => b.icon).join();
    if ($('[data-t="lc-coins"]').dataset.k !== bkey) {
      setT('lc-coins', (lc.badges || []).slice(0, 4).map((b, i) => coin(badgeSrc(b.icon), b.name, i)).join(''));
      T('lc-coins').forEach(e => { e.dataset.k = bkey; });
      syncSpins(section); bakeRims(section);
    }
    setT('lc-blist', (lc.badges || []).map(b => `<li><img src="${esc(badgeSrc(b.icon))}" alt="" width="28" height="28" loading="lazy">${esc(b.name)}</li>`).join(''));
    const yoy = YEARS.map(y => { const ds = Object.entries(lc.days || {}).filter(([k]) => k.startsWith(String(y))); return { y, subs: ds.reduce((s, x) => s + x[1], 0), days: ds.filter(x => x[1] > 0).length }; });
    const ymax = Math.max(1, ...yoy.map(v => v.subs));
    setT('lc-yoy', yoy.map(v => `<div class="yoy"><span>${v.y}</span><div class="yoy-bar"><i style="--f:${(v.subs / ymax).toFixed(3)}"></i></div><b>${fmt(v.subs)}</b><em>${v.days} days</em></div>`).join(''));
    setSrc('lc', srcLabel(S, 'lc', 'all'));

    // CodeChef, the way CodeChef shows it
    const st = ccStars(cc.rating ?? 0), scol = CC_COLORS[st];
    $('.pf-cc').style.setProperty('--sc', scol); $('.pf-cc').style.setProperty('--a', scol);
    setO('cc-rating', cc.rating); setO('cc-global', cc.globalRank); setO('cc-country', cc.countryRank);
    setT('cc-div', cc.div ? `(${esc(cc.div)})` : '');
    setT('cc-max', cc.max ?? '—');
    setT('cc-stars', Array.from({ length: st }, (_, i) => `<span style="--k:${i}">★</span>`).join(''));
    chart('cc', $('[data-g="cc"]'), { key: cc.contests?.map(c => c.rating).join(), run(host, W, Hh) { host.innerHTML = spark(cc.contests, W, Hh, scol); } });
    setT('cc-table', `<thead><tr><th>Contest</th><th>Rank</th><th>Rating</th></tr></thead><tbody>${(cc.contests || []).slice().reverse().map(c => `<tr><td>${esc(c.name)}</td><td>${fmt(c.rank)}</td><td>${c.rating}</td></tr>`).join('')}</tbody>`);
    setSrc('cc', srcLabel(S, 'cc', 'rating'));

    // HackerRank: fixed facts
    setO('hr-solved', HR.solved);

    // totals
    const parts = [
      { name: 'Codeforces', value: cf.solved || 0, color: '#1f8acb' }, { name: 'LeetCode', value: lc.all || 0, color: '#ffa116' },
      { name: 'HackerRank', value: HR.solved, color: '#1ba94c' }, { name: 'CodeChef', value: cc.solved || 0, color: '#5b4638' }];
    const solved = parts.reduce((s, p) => s + p.value, 0), contests = (cf.contests?.length || 0) + (cc.contests?.length || 0) + (lc.contests || 0);
    setO('tot-solved', solved); setO('tot-contests', contests);
    setT('tot-share', shareBar(parts));
    setT('tot-ratings', `<span style="--c:${rk.color}"><em>CF</em>${cf.rating ?? '—'}</span><span style="--c:${scol}"><em>CC</em>${cc.rating ?? '—'}</span><span style="--c:#ffa116"><em>LC</em>${lc.contestRating ?? '—'}</span>`);
    setT('tot-how', `<li>Problems: Codeforces (distinct accepted), LeetCode, CodeChef, HackerRank.</li>
      <li>Contests: Codeforces ${cf.contests?.length || 0} rated, CodeChef ${cc.contests?.length || 0}, LeetCode ${lc.contests || 0}.</li>
      <li>Numbers update live (Codeforces, GitHub) or every morning (the rest).</li>`);

    // GitHub
    // last 12 months, the last 30 days against the 30 before, and a bar per week
    const day = n => new Date(Date.now() - n * 864e5).toISOString().slice(0, 10);
    const ghd = gh.days || {}, sumDays = (a, b) => { let s = 0; for (let n = a; n < b; n++) s += ghd[day(n)] || 0; return s; };
    const year = Array.from({ length: 364 }, (_, n) => ghd[day(363 - n)] || 0);   // oldest → today, 52 whole weeks
    const last30 = sumDays(0, 30), prev30 = sumDays(30, 60), dl = last30 - prev30;
    setO('gh-contrib', sumDays(0, 365)); setO('gh-repos', gh.repos); setO('gh-active', year.filter(v => v > 0).length);
    setT('gh-delta', `<b class="${dl >= 0 ? 'up' : 'dn'}">${dl >= 0 ? '▲ +' : '▼ −'}${fmt(Math.abs(dl))}</b> last 30 days vs the 30 before`);
    const weeks = Array.from({ length: 52 }, (_, w) => year.slice(w * 7, w * 7 + 7).reduce((s, v) => s + v, 0)), wmax = Math.max(1, ...weeks);
    setT('gh-wbars', weeks.map((v, w) => `<i style="--h:${(v / wmax).toFixed(3)};--k:${w}" title="Week of ${day(363 - w * 7)}: ${v}"></i>`).join(''));
    const mon = n => MON[new Date(Date.now() - n * 864e5).getMonth()];
    setT('gh-wlab', `<span>${mon(363)}</span><span>${mon(182)}</span><span>${mon(0)}</span>`);
    const L = Object.entries(gh.langs || {}).sort((a, b) => b[1] - a[1]), ltot = L.reduce((s, x) => s + x[1], 0) || 1, top = L.slice(0, 4);
    const rest = ltot - top.reduce((s, x) => s + x[1], 0);
    setT('gh-langs', shareBar([...top.map(([nm, b]) => ({ name: nm, value: b, color: LANG_COLORS[nm] || '#8a90a3' })), ...(rest / ltot > .005 ? [{ name: 'Other', value: rest, color: '#c9cdd9' }] : [])]).replace(/<b>[^<]*<\/b>/g, ''));
    setT('gh-lang-all', L.map(([nm, b]) => `<li><i style="background:${LANG_COLORS[nm] || '#8a90a3'}"></i>${esc(nm)}<em>${(b / ltot * 100).toFixed(1)}%</em></li>`).join(''));
    setT('gh-recent', (gh.recent || []).map((r, i) => `<li style="--k:${i}"><a href="${esc(r.url)}" target="_blank" rel="noopener">
      <span class="pf-rn">${esc(r.name)}</span><span class="pf-rd">${esc(r.desc)}</span>
      <span class="pf-rm">${r.lang ? `<i style="background:${LANG_COLORS[r.lang] || '#8a90a3'}"></i>${esc(r.lang)} · ` : ''}pushed ${ago(r.pushed)}</span></a></li>`).join(''));
    setSrc('gh', srcLabel(S, 'gh', 'repos'));

    drawHeat();
  }

  /* ── Codeforces graph: hover a contest ── */
  const cfHost = $('[data-g="cf"]'), tip = $('.pf-cf .pf-tip');
  cfHost.addEventListener('pointermove', e => {
    if (!cfPts.length) return;
    const r = cfHost.getBoundingClientRect(), gx = (e.clientX - r.left) / r.width * cfW;
    const p = cfPts.reduce((a, b) => Math.abs(b.x - gx) < Math.abs(a.x - gx) ? b : a);
    const svg = cfHost.querySelector('svg'); if (!svg) return;
    const mark = svg.querySelector('.g-mark'), cross = svg.querySelector('.g-cross');
    mark.setAttribute('cx', p.x); mark.setAttribute('cy', p.y); cross.setAttribute('x1', p.x); cross.setAttribute('x2', p.x);
    const k = cfRank(p.rating);
    tip.innerHTML = `<b style="color:${k.color}">= ${p.rating}</b> <em class="${p.d >= 0 ? 'up' : 'dn'}">(${p.d >= 0 ? '+' : ''}${p.d})</em>, ${k.title}<span>Rank ${fmt(p.rank)}</span><span class="tn">${esc(p.name)}</span>`;
    const box = cfHost.closest('.pf-in').getBoundingClientRect();
    tip.style.left = `${r.left - box.left + p.x / cfW * r.width}px`; tip.style.top = `${r.top - box.top + p.y / cfH * r.height}px`;
    tip.classList.add('on'); tip.classList.toggle('flip', p.x / cfW > .66);
    cfHost.classList.add('hov');
  });
  cfHost.addEventListener('pointerleave', () => { tip.classList.remove('on'); cfHost.classList.remove('hov'); });

  /* ── LeetCode coins: a click whirls one ── */
  section.addEventListener('click', e => {
    const c = e.target.closest('.lc-coin'); if (!c) return;
    e.stopPropagation(); c.classList.remove('whirl'); void c.offsetWidth; c.classList.add('whirl');
  });

  /* ── flip: click a tile (not its links or controls), or its ⟲ button; Esc turns it back ── */
  function flip(el, on = !el.classList.contains('flipped')) {
    el.classList.toggle('flipped', on); onGrid(el);   // the face turning toward you resumes its sweep on the grid
    const [f, b] = el.querySelectorAll('.pf-front, .pf-back');
    f.toggleAttribute('inert', on); f.setAttribute('aria-hidden', on); b.toggleAttribute('inert', !on); b.setAttribute('aria-hidden', !on);
    el.querySelectorAll('.pf-flip').forEach(x => x.setAttribute('aria-pressed', on));
    const btn = (on ? b : f).querySelector('.pf-flip'); if (el.contains(document.activeElement)) btn?.focus({ preventScroll: true });
  }
  tiles.forEach(({ el }) => {
    el.addEventListener('click', e => {
      if (e.target.closest('a, .pf-seg, .hm-filters, .hm-grid, .lc-coin, .pf-graph') && !e.target.closest('.pf-flip')) return;
      if (getSelection()?.toString()) return;
      flip(el);
    });
  });
  addEventListener('keydown', e => { if (e.key === 'Escape') $$('.pf-tile.flipped').forEach(el => flip(el, false)); });

  /* ── hover: tilt, a light under the cursor, a border glow that follows it ── */
  tiles.forEach(({ el }) => {
    const card = el.querySelector('.pf-card');
    el.addEventListener('pointermove', e => {
      const r = el.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
      el.style.setProperty('--mx', `${(x * 100).toFixed(1)}%`); el.style.setProperty('--my', `${(y * 100).toFixed(1)}%`);
      if (!reduced) { card.style.setProperty('--ry', `${((x - .5) * 6).toFixed(2)}deg`); card.style.setProperty('--rx', `${((.5 - y) * 5).toFixed(2)}deg`); }
    });
    el.addEventListener('pointerleave', () => { card.style.setProperty('--ry', '0deg'); card.style.setProperty('--rx', '0deg'); });
  });

  /* ── a tile's entrance: in (charts draw, numbers roll) or reset ── */
  const timers = new Map();
  function setIn(t, on, delay = 0) {
    const el = t.el;
    if (on === el.classList.contains('is-in')) return;
    clearTimeout(timers.get(el));
    if (on) {
      el.style.setProperty('--d', `${delay}ms`); el.classList.add('is-in');
      timers.set(el, setTimeout(() => t.odos.forEach(o => o.show()), reduced ? 0 : 250 + delay));
      if (el.dataset.id === 'hm') { $('.pf-hm').classList.remove('ripple'); void grid.offsetWidth; $('.pf-hm').classList.add('ripple'); }
    } else { el.classList.remove('is-in'); t.odos.forEach(o => o.hide()); }
  }

  /* ── wide screens: the camera flies through the tiles, then they collect into the grid (flight.js) ── */
  const flight = cameraFlight({ fly: $('.pf-fly'), stick: $('.pf-stick'), panel, grid: $('.pf-grid'), glass, hud: $('.pf-hud'),
    tiles: tiles.map(t => ({ ...t, id: t.el.dataset.id })), setIn });

  /* ── otherwise: a tile plays its entrance once it's on screen, staggered by position; resets once it's back below the fold ── */
  const enter = new IntersectionObserver(entries => entries.forEach(en => {
    if (flight.on) return;
    const T0 = tiles.find(t => t.el === en.target);
    if (en.isIntersecting) {
      const r = en.boundingClientRect, gr = $('.pf-grid').getBoundingClientRect();
      setIn(T0, true, reduced ? 0 : Math.round(((r.left - gr.left) / gr.width) * 160 + Math.max(0, r.top - en.rootBounds.top - en.rootBounds.height * .5) * .1));
    } else if (en.boundingClientRect.top > en.rootBounds.bottom) setIn(T0, false);
  }), { threshold: 0.12 });
  tiles.forEach(t => enter.observe(t.el));

  // fetch only when the section is getting close
  let started = false;
  const io = new IntersectionObserver(([en]) => { if (en.isIntersecting && !started) { started = true; loadStats(SAVED, update); } }, { rootMargin: '600px 0px' });
  io.observe(section);
  update({ ...SAVED, src: {} });
  [$('[data-g="cf"]'), $('[data-g="cc"]')].forEach(h => ro.observe(h));
  requestAnimationFrame(seat); addEventListener('resize', seat);
}
