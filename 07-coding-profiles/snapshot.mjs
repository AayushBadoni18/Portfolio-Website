// Saves the current numbers as fallback.json: what the section shows before, or without, a network,
// plus what browsers can't fetch at all (LeetCode calendar + contests, CodeChef ranks, GitHub calendars by year).
// Run: node 07-coding-profiles/snapshot.mjs
import { writeFileSync, readFileSync } from 'node:fs';
import { H } from './profiles.js';
import { daily, mapDaily, dailyAt, cfLive, ghLive, merge } from './data.js';

// the daily file through the GitHub API, for when raw.githubusercontent.com won't answer
async function dailyApi() {
  const r = await fetch(`https://api.github.com/repos/${H.gh}/${H.gh}/contents/assets/data.json`, { signal: AbortSignal.timeout(20000) });
  if (!r.ok) throw new Error(`${r.status} contents API`);
  return mapDaily(JSON.parse(Buffer.from((await r.json()).content, 'base64').toString()));
}

const YEARS = [2025, 2026];
const text = (url, init) => fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0' }, ...init }).then(r => { if (!r.ok) throw new Error(`${r.status} ${url}`); return r.text(); });
const num = s => +String(s).replace(/[^\d]/g, '');

async function leetcode() {
  const cal = YEARS.map(y => `y${y}: userCalendar(year:${y}){ submissionCalendar }`).join(' ');
  const q = `{ matchedUser(username:"${H.lc}"){ ${cal} profile{ ranking } }
    allQuestionsCount{ difficulty count }
    userContestRanking(username:"${H.lc}"){ attendedContestsCount rating globalRanking topPercentage }
    userContestRankingHistory(username:"${H.lc}"){ attended rating } }`;
  const r = JSON.parse(await text('https://leetcode.com/graphql', { method: 'POST', headers: { 'Content-Type': 'application/json', Referer: 'https://leetcode.com' }, body: JSON.stringify({ query: q }) }));
  const u = r.data.matchedUser, days = {};
  for (const y of YEARS) for (const [t, n] of Object.entries(JSON.parse(u[`y${y}`]?.submissionCalendar || '{}'))) days[new Date(t * 1000).toISOString().slice(0, 10)] = n;
  const tot = Object.fromEntries(r.data.allQuestionsCount.map(x => [x.difficulty.toLowerCase(), x.count]));
  // before LeetCode gives a global rating it still keeps one in the contest history: show that, marked unrated
  const cr = r.data.userContestRanking, hist = (r.data.userContestRankingHistory || []).filter(h => h.attended);
  return { lc: { days, ranking: u.profile.ranking, totals: tot,
    contests: cr?.attendedContestsCount ?? hist.length,
    contestRating: cr ? Math.round(cr.rating) : hist.length ? Math.round(hist.at(-1).rating) : null, unrated: !cr,
    contestRank: cr?.globalRanking ?? null, top: cr?.topPercentage ?? null } };
}

async function codechef() {
  const page = await text(`https://www.codechef.com/users/${H.cc}`);
  const ranks = page.match(/class="rating-ranks"[\s\S]*?<strong>\s*([\d,]+)\s*<\/strong>[\s\S]*?Global Rank[\s\S]*?<strong>\s*([\d,]+)\s*<\/strong>[\s\S]*?Country Rank/);
  const div = page.match(/class="rating-number">[\s\S]*?<div>\s*\((Div[^)]*)\)/);
  return { cc: { globalRank: ranks ? num(ranks[1]) : null, countryRank: ranks ? num(ranks[2]) : null, div: div ? div[1].trim() : null } };
}

async function githubCalendars() {
  const days = {};
  for (const y of YEARS) {
    const page = await text(`https://github.com/users/${H.gh}/contributions?from=${y}-01-01&to=${y}-12-31`);
    const counts = Object.fromEntries([...page.matchAll(/<tool-tip[^>]*for="([^"]+)"[^>]*>([^<]+)/g)].map(m => [m[1], m[2].startsWith('No') ? 0 : num(m[2].split(' ')[0])]));
    for (const td of page.match(/<td[^>]*data-date[^>]*>/g) || []) {
      const a = Object.fromEntries([...td.matchAll(/([\w-]+)="([^"]*)"/g)].map(m => [m[1], m[2]]));
      if (a['data-date'].startsWith(String(y))) days[a['data-date']] = counts[a.id] ?? 0;
    }
  }
  return { gh: { days } };
}

// start from the last saved file, so a source that fails today can't blank a number
const S = { src: {} };
try { const old = JSON.parse(readFileSync(new URL('./fallback.json', import.meta.url), 'utf8')); delete old.meta; merge(S, old, 'saved'); } catch {}
for (const [job, src] of [[githubCalendars, 'saved'], [leetcode, 'saved'], [codechef, 'saved'], [daily, 'daily'], [dailyAt, 'daily'], [cfLive, 'live'], [ghLive, 'live']]) {
  try { merge(S, await job(), src); }
  catch (e) {
    if (job === daily) { try { merge(S, await dailyApi(), 'daily'); console.warn('daily: raw file timed out, used the GitHub API'); continue; } catch {} }
    console.warn('skipped', job.name, e.message);
  }
}
delete S.src;
S.meta = { ...S.meta, savedAt: new Date().toISOString() };
writeFileSync(new URL('./fallback.json', import.meta.url), JSON.stringify(S) + '\n');
console.log('saved: cf', S.cf.rating, `(${Object.keys(S.cf.days || {}).length} days)`, '· lc', S.lc.all, `(${Object.keys(S.lc.days || {}).length} days, rank ${S.lc.ranking}, contests ${S.lc.contests})`,
  '· cc', S.cc.rating, S.cc.div, 'global', S.cc.globalRank, 'country', S.cc.countryRank, '· gh', `${Object.keys(S.gh.days || {}).length} days, repos ${S.gh.repos}`);
