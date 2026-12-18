/* ═════════════════════════════════════════════════════════════
   05 · What's in the book. Everything here comes from the resume.
   Chapters run in this order (strongest first). `stack` uses the keyboard's key names
   (04-keyboard/skills.js), so turning to a chapter presses exactly those keys.
   `repo`: set it once the repository is public; until then the button goes to the GitHub profile.
   ═════════════════════════════════════════════════════════════ */
export const GITHUB = 'https://github.com/AayushBadoni18';

export const BOOK = {
  eyebrow: 'Projects // 02',
  title: 'Things I’ve built',
  cover: { title: 'Projects', sub: 'Things I’ve built', vol: 'Vol. 01 · 2026', author: 'Aayush Badoni' },
  hint: 'Scroll to turn the page',
  hints: { cover: 'Scroll to open the book', page: 'Scroll to turn the page', end: 'Scroll on to keep going' },
};

export const CHAPTERS = [
  {
    id: 'agniview', name: 'AgniView', date: 'Sep 2026',
    pitch: 'Wildfire or chimney? Asking a satellite, every hour.',
    intro: 'NASA’s FIRMS satellites flag thousands of heat sources a day, and many of them are factories, not fires. AgniView learns which hot spots are regulars, so a new flare-up stands out.',
    story: [
      'A geospatial backend with scheduled workers that pull fresh FIRMS data every hour.',
      'Persistent thermal-source profiles in PostgreSQL + PostGIS, matched spatially and re-classified only when an anomaly appears.',
      'A validated Flask REST API with parameterized SQL, behind a Next.js + Mapbox dashboard.',
    ],
    numbers: [['65+', 'backend tests'], ['1 h', 'satellite refresh'], ['CI', 'on a live PostGIS DB']],
    stack: ['Python', 'Flask', 'PostgreSQL', 'PostGIS', 'SQL', 'Next.js', 'Docker', 'GitHub Actions', 'pytest'],
    repo: 'https://github.com/AayushBadoni18/AgniView',
    reel: 'agniview',   // public/reels/agniview.html, played by reel.js
    theme: { dark: '#2a0f0a', mid: '#a8321a', light: '#ff8a4c', glow: '#ff6a2b', accent: '#d94a17', paper: '#fdf3ea', ink: '#2b140c' },
  },
  {
    id: 'forex', name: 'Forex Hover Pro', date: 'Nov 2026',
    pitch: 'Every price on the web, in your currency, right where it stands.',
    intro: 'A browser extension that spots prices in any page’s live text and converts them in place, across 57 currencies.',
    story: [
      'A locale-aware parser for European, Indian and Swiss formats, even when one price is split across DOM nodes.',
      'It works out what an ambiguous “$” means from the site, the page’s language and its domain.',
      'Offline with zero API keys: a fault-tolerant cache with fallback providers and timeouts, refreshed every 6 hours.',
    ],
    numbers: [['57', 'currencies'], ['25', 'unit tests + E2E'], ['0', 'API keys needed']],
    stack: ['TypeScript', 'Chrome Extensions', 'Puppeteer'],
    repo: 'https://github.com/AayushBadoni18/Forex-Hover',
    reel: 'forex',   // public/reels/forex.html, played by reel.js
    theme: { dark: '#0c332b', mid: '#14795a', light: '#5fe0ad', glow: '#3fd29b', accent: '#11805a', paper: '#eff8f2', ink: '#0d2a22' },
  },
  {
    id: 'accessbridge', name: 'AccessBridge AI', date: 'Mar 2026',
    pitch: 'Dense pages, made readable in place.',
    intro: 'An extension with five AI reading tools, from a text simplifier with three reading levels to an image describer built on a vision model.',
    story: [
      'Multimodal LLM APIs, through OpenRouter, simplify text and describe images on the page.',
      'Jargon tooltips come from a built-in dictionary: zero API calls.',
      'All injected UI lives in a closed Shadow DOM; single-page apps are rescanned with a debounced MutationObserver.',
    ],
    numbers: [['5', 'AI reading tools'], ['3', 'reading levels'], ['0', 'API calls for tooltips']],
    stack: ['JavaScript', 'Chrome Extensions', 'OpenRouter'],
    repo: 'https://github.com/AayushBadoni18/AccessBridge-AI',
    reel: 'accessbridge',   // public/reels/accessbridge.html, played by reel.js
    theme: { dark: '#1a1544', mid: '#4b3bc4', light: '#a898ff', glow: '#8d7bff', accent: '#5a44e0', paper: '#f3f1fd', ink: '#1b1640' },
  },
  {
    id: 'portfolio', name: 'This Portfolio', date: 'Dec 2026',
    pitch: 'The site you’re scrolling, built one layer at a time.',
    intro: 'A highly animated portfolio, hand-built in plain JavaScript and Three.js with no UI framework.',
    story: [
      'A highly animated portfolio, hand-built in plain JavaScript and Three.js, with no UI framework.',
      'Every section is its own piece of motion: canvas animation, real-time 3D and scroll-driven storytelling.',
      'Still growing, one layer at a time, with more sections on the way.',
    ],
    numbers: [['0', 'UI frameworks'], ['2', 'Three.js scenes'], ['100%', 'hand-built']],
    stack: ['JavaScript', 'Three.js', 'HTML5', 'CSS', 'Git'],
    repo: null,
    theme: { dark: '#3a0f2c', mid: '#a8326e', light: '#ff9ccf', glow: '#ff6fb5', accent: '#d23c84', paper: '#fdf0f6', ink: '#2c0d20' },
  },
];

/* the spreads, in order. Each is a scroll step; its dot sits under the book. */
export const SPREADS = [
  { id: 'cover', label: 'Cover', color: '#e6c07a', keys: [] },
  { id: 'contents', label: 'Contents', color: '#e8a54b', keys: [] },
  ...CHAPTERS.map((c, i) => ({ id: c.id, label: c.name, color: c.theme.glow, keys: c.stack, chapter: i })),
  { id: 'epilogue', label: 'Next chapter', color: '#8c9dff', keys: ['CSS', 'JavaScript', 'HTML5'] },
];
