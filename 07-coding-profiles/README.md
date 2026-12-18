# 07-coding-profiles

Live bento grid of coding stats.

v3: a dark section with stars; the block is clear liquid glass with a cursor-reactive dot matrix (`02-navigation/dots.js`); all badge coins (LeetCode + both HackerRank badges) turn on one clock; "Let's talk numbers" under the heading; a denser GitHub tile; and on screens ≥768px a scroll-scrubbed camera flight (`flight.js`) through the tiles hung in 3D, ending as they collect into the grid. `document.querySelector('.pf-fly')._seek(0..1)` jumps to a shot from devtools.

Tiles (every grid cell filled at desktop, tablet and phone widths):
- **Codeforces:** rank title in Codeforces' colour and face, rating, "to the next rank" meter, and the rating graph the Codeforces way (rank bands, gold line). Hover shows each contest.
- **LeetCode:** solved of total, difficulty bars, global ranking, contest steps ("attend N more to get a rating"), and the badges as spinning 3D coins with a rim. Click a coin to whirl it.
- **CodeChef:** rating, division, stars as CodeChef draws them, highest rating, global and country rank, rating line.
- **HackerRank:** HackerRank's own badge markup (Problem Solving, gold 6★), 200 problems.
- **Across platforms:** 1,062 problems with a share bar, contests, current ratings.
- **Activity:** Codeforces + LeetCode + GitHub in one calendar, with a 2025 | 2026 toggle, platform filters, a by-month strip, hover tooltips and a row/column highlight.
- **GitHub:** contributions in the last year, repos, a language share bar, the latest pushes.

Click any tile (or its ⟲ button) to turn it over. Esc turns it back.

Numbers, freshest wins, never blanked:
- **live:** Codeforces API (rating, contests, every submission), GitHub REST (`data.js`).
- **daily:** `assets/data.json` in the GitHub profile repo.
- **saved:** `fallback.json`. This also holds what browsers can't fetch: the LeetCode calendar and contests, CodeChef ranks and the GitHub calendars by year. Refresh it with `node 07-coding-profiles/snapshot.mjs`.

Fixed facts (HackerRank, LeetCode's contests-before-rating) are in `profiles.js`.

Files: `bento.js` (markup, fill-in, flips, heatmap, motion), `viz.js` (graphs, share bars, heatmap maths), `badges.js` (HackerRank badge, LeetCode coins), `bento.css`, `data.js`, `snapshot.mjs`, `profiles.js`.
