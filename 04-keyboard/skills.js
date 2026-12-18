/* ═════════════════════════════════════════════════════════════
   04 · The keys: every tool from the resume, where it sits on the keyboard,
   and what the readout shows when you hover it.
   k(name, category, role, line, usedIn, icon, extra)
     role   = the outlined pill under the name (e.g. PRIMARY LANGUAGE)
     line   = the sentence about it
     usedIn = where it shows up in my work (the meta row)
   w = width in key units (1u = a normal key) · icon = Simple Icons logo (or none: the key gets lettering)
   ═════════════════════════════════════════════════════════════ */
import {
  siCplusplus, siC, siOpenjdk, siPython, siJavascript, siTypescript, siHtml5,
  siReact, siNextdotjs, siTailwindcss, siCss, siGooglechrome, siNodedotjs, siExpress,
  siFlask, siPostgresql, siMongodb, siDocker, siGit,
  siGithubactions, siLinux, siPytest, siPuppeteer, siOpenrouter,
} from 'simple-icons';

export const CATEGORIES = {
  lang:  { label: 'Language',            color: '#3287ff' },
  front: { label: 'Frontend',            color: '#965fff' },
  back:  { label: 'Backend & Databases', color: '#12a594' },
  ops:   { label: 'DevOps & Testing',    color: '#f08c2e' },
  ai:    { label: 'AI & LLMs',           color: '#e5487c' },
  core:  { label: 'Core CS',             color: '#7cc43a' },
};

const k = (name, cat, role, desc, used, icon = null, extra = {}) => ({ name, cat, role, desc, used, icon, w: 1, ...extra });
const mod = (label, w, extra = {}) => ({ mod: true, label, w, ...extra });

// five rows, each 10 units wide, like a compact keyboard
export const ROWS = [
  [mod('esc', 1),
    k('C++', 'lang', 'Primary language', 'My competitive programming language: Codeforces Specialist and ICPC 2026 Regionalist.', 'Competitive programming', siCplusplus),
    k('C', 'lang', 'Systems fundamentals', 'Pointers, memory, and how things really run.', 'Core CS coursework', siC),
    k('Java', 'lang', 'Object-oriented programming', 'OOP from my core CS coursework.', 'Core CS coursework', siOpenjdk),
    k('Python', 'lang', 'Backend & data', 'AgniView’s backend: a Flask API and hourly data-ingestion workers.', 'AgniView', siPython),
    k('JavaScript', 'lang', 'Web & extensions', 'A browser extension with five AI reading tools.', 'AccessBridge AI', siJavascript),
    k('TypeScript', 'lang', 'Typed frontend', 'Strict TypeScript for a Manifest V3 extension.', 'Forex Hover Pro', siTypescript),
    k('SQL', 'lang', 'Data queries', 'Parameterized queries and spatial matching in PostgreSQL.', 'AgniView', null, { text: 'SQL' }),
    k('HTML5', 'front', 'Markup', 'Semantic markup for everything I ship on the web.', 'Every web project', siHtml5),
    mod('del', 1)],
  [mod('tab', 1.5),
    k('React', 'front', 'UI library', 'Component-driven frontends.', 'Web frontends', siReact),
    k('Next.js', 'front', 'Web framework', 'AgniView’s Next.js + Mapbox dashboard.', 'AgniView', siNextdotjs),
    k('Tailwind CSS', 'front', 'Styling', 'Fast, consistent styling for my frontends.', 'Web frontends', siTailwindcss, { short: 'Tailwind' }),
    k('CSS', 'front', 'Styling & motion', 'Layouts, motion and the glass on this very site.', 'This portfolio', siCss),
    k('Chrome Extensions', 'front', 'Browser platform', 'Manifest V3 extensions.', 'Forex Hover Pro · AccessBridge AI', siGooglechrome, { short: 'Extensions' }),
    k('Node.js', 'back', 'Server runtime', 'JavaScript on the server, with Express.', 'Node.js apps', siNodedotjs),
    k('Express.js', 'back', 'REST APIs', 'REST APIs on Node.js.', 'Node.js apps', siExpress, { short: 'Express' }),
    mod('\\', 1.5)],
  [mod('caps', 1.75),
    k('Flask', 'back', 'API framework', 'A validated REST API, covered by 65+ backend tests.', 'AgniView', siFlask),
    k('PostgreSQL', 'back', 'Database', 'Persistent thermal-source profiles.', 'AgniView', siPostgresql, { short: 'Postgres' }),
    k('PostGIS', 'back', 'Spatial database', 'Spatial matching of satellite heat sources.', 'AgniView', null, { text: 'GIS' }),
    k('MongoDB', 'back', 'Document database', 'Document storage for Node.js apps.', 'Node.js apps', siMongodb),
    k('Docker', 'ops', 'Containers', 'Containerised services with Docker Compose.', 'AgniView', siDocker),
    k('Git', 'ops', 'Version control', 'Version control for every project.', 'Every project', siGit),
    mod('enter', 2.25, { accent: true })],
  [mod('shift', 2.25),
    k('GitHub Actions', 'ops', 'Continuous integration', 'CI that runs the tests against a live PostGIS database.', 'AgniView', siGithubactions, { short: 'Actions' }),
    k('Linux', 'ops', 'Command line', 'The command line, servers and tooling.', 'Servers & tooling', siLinux),
    k('pytest', 'ops', 'Backend testing', '65+ backend tests.', 'AgniView', siPytest),
    k('Playwright', 'ops', 'End-to-end testing', 'End-to-end browser testing.', 'Browser testing', null, { text: 'PW' }),
    k('Puppeteer', 'ops', 'End-to-end testing', 'The extension’s end-to-end test.', 'Forex Hover Pro', siPuppeteer),
    mod('shift', 2.75)],
  [mod('ctrl', 1.25),
    k('OpenAI API', 'ai', 'LLM API', 'LLM APIs for text and vision features.', 'AI features', null, { text: 'AI', w: 1.25, short: 'OpenAI' }),
    k('Data Structures & Algorithms', 'core', 'Problem solving', '1,000+ problems solved across Codeforces, LeetCode, CodeChef and more.', 'Competitive programming', null, { w: 5, space: true, short: 'DSA' }),
    k('OpenRouter', 'ai', 'Model gateway', 'Multimodal model access.', 'AccessBridge AI', siOpenrouter, { w: 1.25 }),
    mod('fn', 1.25)],
];
