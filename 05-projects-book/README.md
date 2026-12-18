# 05-projects-book

Scroll-driven projects book with page dots.

## What it does

- **A square board book** in plain Three.js: seven thick, rigid boards with rounded outer corners (cover, contents, four chapters including this portfolio, epilogue, back). It sits hard left with a soft drop shadow, and has page arrows on its left and right edges.
- **The art drifts on its own:** each of its three layers floats on a slow loop (the front one most), on top of the cursor parallax.
- **A live layer of moving parts** on the open spread (redrawn ~30 fps, for that spread only): a satellite crossing the top margin with its scan beam, a flickering fire with embers and heat rings (AgniView); dollar bills and coins tumbling through the page, a dot riding the rate chart (Forex); pulses running along a node network and a lens magnifying the document (AccessBridge); twinkling stars, shooting stars, clouds and birds elsewhere.
- **Chapter 04 (This Portfolio) is the site's own night:** the real butterfly background (01) in its dark theme (grid, twinkling stars, blue pixel butterflies) runs behind that chapter only, and only while it's open.
- **Art style:** flat and crisp: faceted ridges with lit faces, halftone dots, hard-edged shapes. No soft blobs.
- **Polaroids on every chapter**: one to three prints, taped on and tilted, linking to the project on GitHub (see below).
- **"See what it does"** (AgniView, Forex, AccessBridge): the chapter's showreel plays in a frosted liquid-glass panel (`reel.js`, `reel.css`). Nothing loads until it's clicked.
  - It opens as a circle growing from the button.
  - It plays once and closes itself down to a point.
  - A glass cross (top right), Esc or a click outside closes it early.
  - There's no timeline, timer or pause.
  - The reels are `public/reels/<id>.html`. Each was patched so `?host` lets the player drive `window.__R.render(t)`, and `?t=12.5` holds a single frame (used for stills).
- **Scroll turns the page.** Each scroll step turns one whole board on its hinge. It lifts off the pile, stands up and lands on the left, casting a shadow on the page beneath. There's no corner curl.
- **Open, it's one sheet.** Both piles keep their top faces level, so the open spread reads as one big rounded rectangle with no spine. Each spread is designed as one 2:1 canvas and cut down the middle.
- **The keyboard (04) comes with you.** It leaves its panel and follows on a soft spring (it trails, overshoots a little and settles), with its cord in a loose S. It waits beside the closed book and drops to the open book's lower-right corner. Each chapter makes it type that project's stack.
- **The bar under the book** (liquid glass, `02-navigation/glass.js`, dark ink on the milky middle): a "scroll to turn the page" hint with a scrolling-mouse icon, and the page dots. The current dot opens into a labelled pill. Hovering a dot writes its page's name round it, turning slowly.
- **A dot matrix** (blue into purple) behind the book: always faintly there, swelling round the cursor.
- **The keyboard** rests large and nearly face-on by the book's lower-right corner, so the lit stack keys read. It floats slowly and hops each time a chapter opens.
- The section is light (no `data-theme="dark"`), so it flows on from its neighbours.

## Files

| File | What |
| --- | --- |
| `projects.js` | The content: chapters (from the resume), spreads, hints, colours. |
| `pages.js` | Draws every face into canvases: cover, contents, chapters, epilogue, back. Loads your art if present. |
| `art.js` | Placeholder art (three parallax layers per spread) and the live layer (`drawLive`). |
| `book.js` | `mountBook(section, { keyboard })`: the 3D book, scroll steps, flip, links, bar, dot matrix, keyboard dock. |
| `book.css` | Panel, bar, dots, links. |
| `reel.js`, `reel.css` | `openReel(id, { title, from, accent })`: the showreel player. |
## Your art (drop-in)

Put files in `05-projects-book/art/<id>/` and they replace the placeholders on the next load. No code change is needed.

| id | Files | Shape |
| --- | --- | --- |
| `cover` | `bg.png` (+ optional `mid.png`, `fg.png`) | square, e.g. 2048 × 2048 |
| `contents`, `agniview`, `forex`, `accessbridge`, `portfolio`, `epilogue` | `bg.png` (opaque), `mid.png`, `fg.png` (transparent PNG) | 2:1, e.g. 4096 × 2048, one picture across both pages |

- `bg` is the back layer, `mid` the middle and `fg` the front. They drift on their own and shift against each other as the cursor moves. Each is cropped about 6% at the edges to make room for that movement, so keep anything important away from the edges.
- Leave space for the words:
  - **Chapters:** top-left for the name and pitch, bottom-left for "Built with", and the whole right half for "What I built". The middle-left is the hero spot.
  - **Contents:** the right half.
  - **Epilogue:** the left half.
- Keep the bottom-right corner quiet: the keyboard rests there.
- `.webp` and `.jpg` work too. Art layers are drawn at 768 px per page on desktop and 512 on phones (`PAGE.art` in `pages.js`).

**Project screenshots (the Polaroids):** `photo1`, `photo2`, `photo3` (`.png` / `.jpg` / `.webp`) in `art/<chapter id>/`. One to three prints are fanned out, cropped to a landscape window from the top. Forex and AccessBridge use screenshots pulled from their GitHub READMEs. AgniView uses three stills from its showreel, and This Portfolio uses the hero page. A chapter with no photos shows a crop of its art. The prints link to the chapter's `repo` in `projects.js`. They're stored as 640 px wide WebP (a print is drawn ~265 px wide on a 1024 px page, so more is wasted); the full-size originals are in `_src-photos/` (outside `art/`, so they don't ship).

**Showreel posters:** `public/reels/<id>-poster.webp` is each reel's first frame, shown under the spinner while the reel loads.

## Type

Fraunces (display: titles set as big as the page allows, wrapping onto two lines when that makes them bigger, plus the italic pitch), Inter Tight (body and labels) and Bricolage Grotesque 800 (the big numbers). All load from Google Fonts in the root `index.html`.
