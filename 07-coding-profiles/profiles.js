/* ═════════════════════════════════════════════════════════════
   07 · Coding profiles: handles, links and the facts that don't come from an API.
   Handles are the ones on the GitHub profile (AayushBadoni18/AayushBadoni18).
   ═════════════════════════════════════════════════════════════ */
export const PF = {
  eyebrow: 'Coding profiles // 04',
  title: 'Live scoreboard',
  sub: 'Let’s talk numbers',
};

export const H = { cf: 'AayushBadoni2005', lc: 'AayushBadoni2005', cc: 'aayushbadoni18', hr: 'AayushBadoni2005', gh: 'AayushBadoni18' };

export const LINK = {
  cf: `https://codeforces.com/profile/${H.cf}`,
  lc: `https://leetcode.com/u/${H.lc}/`,
  cc: `https://www.codechef.com/users/${H.cc}`,
  hr: `https://www.hackerrank.com/profile/${H.hr}`,
  gh: `https://github.com/${H.gh}`,
};

// HackerRank has no usable public API: fixed facts (problems = 1,062 total − the other three platforms, as of Dec 2026)
export const HR = { stars: 6, track: 'Problem Solving', level: 'Gold', solved: 200, more: [{ track: 'C++', stars: 2 }] };

// LeetCode gives a contest rating after this many rated contests
export const LC_RATED_AFTER = 4;

// rank names, text colours and rating-graph band colours, as Codeforces itself draws them
export const CF_RANKS = [
  [0, 'Newbie', '#808080', '#cccccc'], [1200, 'Pupil', '#008000', '#77ff77'], [1400, 'Specialist', '#03a89e', '#77ddbb'], [1600, 'Expert', '#0000ff', '#aaaaff'],
  [1900, 'Candidate Master', '#aa00aa', '#ff88ff'], [2100, 'Master', '#ff8c00', '#ffcc88'], [2300, 'International Master', '#ff8c00', '#ffbb55'],
  [2400, 'Grandmaster', '#ff0000', '#ff7777'], [2600, 'International Grandmaster', '#ff0000', '#ff3333'], [3000, 'Legendary Grandmaster', '#ff0000', '#aa0000'],
];
export const cfRank = r => { let i = 0; CF_RANKS.forEach((x, j) => { if (r >= x[0]) i = j; }); const k = CF_RANKS[i]; return { floor: k[0], title: k[1], color: k[2], band: k[3], next: CF_RANKS[i + 1] }; };
// CodeChef: stars by rating, and the colour of each star count
export const ccStars = r => r < 1400 ? 1 : r < 1600 ? 2 : r < 1800 ? 3 : r < 2000 ? 4 : r < 2200 ? 5 : r < 2500 ? 6 : 7;
export const CC_COLORS = ['#666666', '#666666', '#1e7d22', '#3366cc', '#684273', '#ffbf00', '#ff7f00', '#d0011b'];
// LeetCode's own difficulty colours
export const LC_COLORS = { easy: '#1cbaba', medium: '#ffb700', hard: '#f63737' };
// heatmap: one colour per platform for the filters, one warm ramp for "all"
export const SRC = { cf: { name: 'Codeforces', color: '#1f8acb' }, lc: { name: 'LeetCode', color: '#ffa116' }, gh: { name: 'GitHub', color: '#2da44e' } };

export const LANG_COLORS = { Python: '#3572A5', JavaScript: '#f1e05a', TypeScript: '#3178c6', 'C++': '#f34b7d', HTML: '#e34c26', CSS: '#663399', Java: '#b07219', Dockerfile: '#384d54', C: '#555555' };
