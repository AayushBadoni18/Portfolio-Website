/* ═════════════════════════════════════════════════════════════
   07 · The numbers, freshest first:
     live    Codeforces API (rating, contests, every submission) + GitHub REST (repos)
     daily   assets/data.json in the GitHub profile repo, rebuilt every morning by its own workflow
     saved   fallback.json, shipped with the site; snapshot.mjs fills it, including what browsers
             can't fetch (LeetCode calendar + contests, CodeChef ranks, GitHub calendars by year)
   loadStats(saved, onUpdate) draws the saved numbers at once, then calls onUpdate each time fresher ones land.
   A field is only replaced by an equal-or-fresher source, never by an empty value.
   Day maps ({ 'YYYY-MM-DD': count }) are merged, not replaced: the daily file only covers the last year.
   ═════════════════════════════════════════════════════════════ */
import { H } from './profiles.js';

const DAILY = `https://raw.githubusercontent.com/${H.gh}/${H.gh}/main/assets/data.json`;
const DAILY_AT = `https://api.github.com/repos/${H.gh}/${H.gh}/commits?path=assets/data.json&per_page=1`;
const CF = 'https://codeforces.com/api/';

export const get = (url, ms = 8000) => fetch(url, { signal: AbortSignal.timeout(ms) }).then(r => { if (!r.ok) throw new Error(`${r.status} ${url}`); return r.json(); });
// a day in India (where the work happens), from unix seconds
export const istDay = t => new Date((t + 19800) * 1000).toISOString().slice(0, 10);
// LeetCode's badges are 1080px / 1 MB+; the same small copy the profile repo uses, a little bigger for the 3D coins
export const badgeSrc = url => `https://wsrv.nl/?w=240&h=240&output=webp&url=${encodeURIComponent(url)}`;

/* each source → { platform: { field: value } } */
export async function daily() { return mapDaily(await get(DAILY)); }
export function mapDaily(d) {
  const T = d.lc.totals;
  return {
    cf: { solved: d.cf.solved, bestRank: d.cf.best_rank, rating: d.cf.rating, max: d.cf.max },
    lc: { all: d.lc.solved.All, easy: d.lc.solved.Easy, medium: d.lc.solved.Medium, hard: d.lc.solved.Hard,
      streak: d.lc.streak, activeDays: d.lc.active_days, badges: d.lc.badges.map(b => ({ name: b.name, icon: b.icon })),
      // added to the profile repo's build.py for this site (absent in older data.json, then the snapshot's stay)
      days: d.lc.calendar, ranking: d.lc.ranking, contests: d.lc.contests, contestRating: d.lc.contest_rating, contestRank: d.lc.contest_rank, top: d.lc.contest_top,
      totals: T && { all: T.All, easy: T.Easy, medium: T.Medium, hard: T.Hard } },
    cc: { rating: d.cc.rating, max: d.cc.max, solved: d.cc.solved, globalRank: d.cc.global_rank, countryRank: d.cc.country_rank, div: d.cc.division,
      contests: d.cc.contests.map(c => ({ name: c.code, rating: c.rating, rank: c.rank, t: Date.parse(c.date) / 1000 })) },
    gh: { langs: d.gh.langs, days: Object.fromEntries(d.gh.days.map(x => [x[0], x[2]])) },
  };
}
export async function dailyAt() { const c = await get(DAILY_AT); return { meta: { dailyAt: c[0].commit.committer.date } }; }
export async function cfLive() {
  const [info, hist, subs] = await Promise.all([get(`${CF}user.info?handles=${H.cf}`), get(`${CF}user.rating?handle=${H.cf}`), get(`${CF}user.status?handle=${H.cf}`, 12000)]);
  const u = info.result[0], cs = hist.result, days = {};
  for (const s of subs.result) { const k = istDay(s.creationTimeSeconds); days[k] = (days[k] || 0) + 1; }
  const solved = new Set(subs.result.filter(s => s.verdict === 'OK').map(s => `${s.problem.contestId}/${s.problem.index}`)).size;
  return { cf: { rating: u.rating, max: u.maxRating, solved, days,
    contests: cs.map(c => ({ name: c.contestName, rating: c.newRating, old: c.oldRating, rank: c.rank, t: c.ratingUpdateTimeSeconds })),
    bestRank: Math.min(...cs.map(c => c.rank)) } };
}
export async function ghLive() {
  const repos = (await get(`https://api.github.com/users/${H.gh}/repos?per_page=100&sort=pushed`)).filter(r => !r.fork && r.name !== H.gh);   // not the profile README repo
  return { gh: { repos: repos.length, stars: repos.reduce((s, r) => s + r.stargazers_count, 0),
    recent: repos.slice(0, 3).map(r => ({ name: r.name, url: r.html_url, desc: r.description || '', lang: r.language, stars: r.stargazers_count, pushed: r.pushed_at })) } };
}

const RANK = { saved: 0, daily: 1, live: 2 };
const isMap = v => v && typeof v === 'object' && !Array.isArray(v);
export function merge(S, part, src) {
  for (const [p, fields] of Object.entries(part)) {
    S[p] ||= {}; S.src[p] ||= {};
    for (const [f, v] of Object.entries(fields)) {
      if (v === null || v === undefined || (Array.isArray(v) && !v.length)) continue;   // never blank out a good number
      if (f === 'days' && isMap(v)) { S[p].days = { ...S[p].days, ...v }; S.src[p][f] = src; continue; }   // day maps add up
      if ((RANK[S.src[p][f]] ?? -1) > RANK[src]) continue;                             // never step back to an older source
      S[p][f] = v; S.src[p][f] = src;
    }
  }
}

export function loadStats(saved, onUpdate) {
  const S = { src: {} };
  merge(S, saved, 'saved');
  onUpdate(S);
  const run = (job, src) => job().then(part => { merge(S, part, src); onUpdate(S); }).catch(e => console.info('[profiles] kept older numbers:', e.message));
  run(daily, 'daily'); run(dailyAt, 'daily'); run(cfLive, 'live'); run(ghLive, 'live');
  return S;
}
