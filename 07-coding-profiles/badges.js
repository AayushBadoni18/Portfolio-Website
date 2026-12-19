/* ═════════════════════════════════════════════════════════════
   07 · Badges, as the platforms draw them.
     hrBadge({ track, stars, level })   HackerRank's own badge: their rounded hexagon, level gradient and edge,
                                        track icon, title and stars (#39424e), from the markup of the profile page
     coin(src, name, i)                 a LeetCode badge as a 3D coin: the badge art stacked in depth, darker
                                        layers in the middle make the rim, so it has real thickness when it turns
   ═════════════════════════════════════════════════════════════ */
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

const HEX = 'M90.3892 44.9106L90.3893 44.914C90.5873 51.9976 90.3892 59.5788 89.8948 65.4581L89.8947 65.4581L89.894 65.4684C89.7459 67.8071 89.5241 69.8644 89.2548 71.4803C88.9812 73.1224 88.6689 74.2376 88.3726 74.7495L88.3684 74.7569L88.3644 74.7644C88.2249 75.0255 87.9549 75.366 87.5388 75.7853C87.1279 76.1994 86.5969 76.6683 85.9594 77.1872C84.6848 78.2247 83.011 79.4407 81.0792 80.7886C76.1371 84.1752 69.4065 88.1657 62.9661 91.6605L62.9645 91.6614C58.9514 93.8584 55.1183 95.8269 51.996 97.2447C50.4343 97.9539 49.0577 98.522 47.9293 98.9118C46.7841 99.3074 45.9476 99.5 45.4429 99.5C44.8368 99.5 43.7518 99.219 42.2485 98.6583C40.7685 98.1063 38.9475 97.3088 36.9015 96.3316C32.811 94.3779 27.849 91.7188 22.9696 88.9044C18.0901 86.09 13.3015 83.125 9.55688 80.5609C7.68397 79.2784 6.07847 78.1005 4.85537 77.0948C3.6188 76.0781 2.82774 75.2805 2.51554 74.7536C2.28519 74.3275 2.0493 73.5182 1.82917 72.3438C1.61115 71.1807 1.41751 69.7122 1.25082 68.0137C0.917563 64.6178 0.694767 60.3313 0.595718 55.7891L0.595639 55.7862C0.39748 48.597 0.496929 40.7167 0.991039 34.7412L0.991144 34.7412L0.991781 34.7309C1.13992 32.3423 1.36172 30.2598 1.63112 28.6185C1.90193 26.9685 2.21232 25.8224 2.51467 25.2483C2.86854 24.6758 3.67611 23.8504 4.9172 22.8226C6.15287 21.7992 7.77552 20.6094 9.70207 19.315L9.70402 19.3137C14.5518 16.0235 21.0868 12.0319 27.3246 8.63924L27.3247 8.63927L27.3296 8.63653C31.4393 6.34112 35.4202 4.29812 38.6657 2.83059C40.2891 2.09658 41.7217 1.5096 42.8908 1.10715C44.0779 0.698497 44.9386 0.5 45.4429 0.5C45.8599 0.5 46.5131 0.630344 47.3938 0.904038C48.2627 1.17405 49.3131 1.57058 50.508 2.07336C52.8947 3.07763 55.8302 4.49415 58.9957 6.13884L76.0424 15.9271C79.2093 17.9719 82.072 19.9123 84.2641 21.5505C85.3617 22.3708 86.285 23.1108 86.9918 23.7467C87.708 24.391 88.1652 24.8965 88.372 25.2495C88.6251 25.6975 88.8797 26.5434 89.1143 27.7675C89.346 28.9765 89.5489 30.5006 89.7217 32.2614C90.0674 35.7817 90.2902 40.2179 90.3892 44.9106Z';
const STAR = 'M55.51425,77.01983l-1.89417-.275-.84833-1.7175a.299.299,0,0,0-.27167-.16917.3245.3245,0,0,0-.2725.16917l-.305.61833-.5425,1.09916-.51417.075-1.38.2a.30333.30333,0,0,0-.18583.10083.33411.33411,0,0,0-.045.06833.35631.35631,0,0,0-.02417.07667.34087.34087,0,0,0-.005.04083.3038.3038,0,0,0,.02417.13417.33341.33341,0,0,0,.06667.0975l1.37167,1.33667-.2875,1.67167-.03667.21417c-.00167.01-.00167.02-.0025.02917l-.00167.0175a.26453.26453,0,0,0,.00167.04417.30489.30489,0,0,0,.44417.22917l1.69417-.89,1.69416.89a.30352.30352,0,0,0,.44084-.32L54.31175,78.874l1.37083-1.33667a.30339.30339,0,0,0-.16833-.5175';
const LEVEL = { gold: ['#f9d641', '#f8bc36', '#b78c00'], silver: ['#e8e8e8', '#c2c2c2', '#8a8a8a'], bronze: ['#ffc5ab', '#ffa38a', '#bd6e52'] };
// track icons from HackerRank's badge assets (hrcdn.net/fcore/assets/badges), the dark #39424e parts
const ICON = {
  'Problem Solving': { vb: '0 0 95.41041 98.75', d: ['M34.19473,54.707l14.995,8.52015.24338.1507a.82079.82079,0,0,0,.28583.146c.05757.01623.10758-.02312.16492-.01956a.74976.74976,0,0,0,.409-.04845c.01845-.00889.03823-.00556.056-.01578.07224-.02889.15381-.01134.218-.06223l.25027-.1547,15.20615-8.63973c.38674-.31206.36407-.36407.36407-.72837.00022-.54611-.246-.66569-.61012-.87129L50.58556,44.1513h0l-.22138-.12869h-.09335a.75833.75833,0,0,0-.52388,0h-.11113l-.178.10358h-.00022L34.11227,53.048a.81609.81609,0,0,0-.49966.80705C33.61261,54.21909,33.70908,54.428,34.19473,54.707Zm16.53353,7.15943V46.20748l13.8381,7.64731Z', 'M97.7052,53.85479c0-.36407.00489-.605-.3643-.72815L62.18855,32.09044l4.19862-2.27023c.42142-.18737.3643-.36407.3643-.72837V10.88376c0-.07668-.01578-.13758-.01911-.21071a1.21385,1.21385,0,0,0,.01911-.15336c0-.3643,0-.72837-.3643-.72837L51.21191.7584a.94806.94806,0,0,0-.96153-.00489L34.70527,9.79132a.68617.68617,0,0,0-.29495.337.60869.60869,0,0,0-.03067.08246,2.3798,2.3798,0,0,0-.03867.673V28.79689a.65773.65773,0,0,0,.3643.65924l3.981,2.30513L2.65887,52.39828c-.36407.36407-.36407.36407-.36407.72837,0,.07668.01578.13758.01911.21071a1.21385,1.21385,0,0,0-.01911.15336v17.844c0,.36407,0,.52988.36407.72815L49.99989,99.375a1.71436,1.71436,0,0,0,.65813-.33407l.07024-.03L97.3409,72.42717c.3643,0,.3643-.36407.3643-.72837V54.21909l-.01378-.01378A2.62317,2.62317,0,0,0,97.7052,53.85479ZM50.67536,1.968,65.144,10.36121l-14.64626,8.5526-.03245-.01889L35.98864,10.47857ZM35.79772,11.86884,47.70143,18.6322,49.65426,19.784c-.00311.07113-.01845.1298-.01845.20382V36.26994l-8.3021-4.64159-5.536-3.26487ZM47.60919,36.92741l1.96128,1.18579A1.19688,1.19688,0,0,0,50.682,38.287h.04623l.05957-.03223.01623-.00867,9.42366-5.09546L95.5201,53.85479l-45.03633,25.941c-.04512-.02312-.05134-.08535-.11958-.08535L4.33476,53.30579,40.41819,32.76391Zm1.66255,60.62678L3.75153,71.33473V54.94745L49.27174,81.16692Z'], t: 'translate(-2.2948 -0.625)' },
  'C++': { vb: '0 0 98.75 55.61658', d: ['M48.06011,70.63542a28.88006,28.88006,0,0,1-19.01352,7.17286C13.375,77.80829.625,65.31921.625,49.96766c0-15.31586,12.75-27.77595,28.42159-27.77595A28.74016,28.74016,0,0,1,47.996,29.3038a5.198,5.198,0,1,1-6.85059,7.81962,18.35021,18.35021,0,0,0-12.0988-4.53566c-9.93941,0-18.02554,7.7962-18.02554,17.3799,0,9.61827,8.08612,17.44346,18.02554,17.44346a18.48653,18.48653,0,0,0,12.16682-4.60034,5.19861,5.19861,0,0,1,6.84669,7.82464Z', 'M71.22979,53.96176H65.573v5.657a2.80715,2.80715,0,0,1-5.6143,0v-5.657H54.30231a2.80685,2.80685,0,1,1,0-5.61369h5.65644V42.69133a2.80715,2.80715,0,0,1,5.6143,0v5.65674h5.65674a2.80685,2.80685,0,1,1,0,5.61369Z', 'M96.56785,53.96176H90.91111v5.657a2.80715,2.80715,0,0,1-5.6143,0v-5.657H79.64037a2.80685,2.80685,0,1,1,0-5.61369h5.65644V42.69133a2.80715,2.80715,0,0,1,5.6143,0v5.65674h5.65674a2.80685,2.80685,0,1,1,0,5.61369Z'], t: 'translate(-0.625 -22.19171)' },
};

let uid = 0;
export function hrBadge({ track, stars, level = 'gold' }) {
  const [c0, c1, edge] = LEVEL[level], id = `hrg${uid++}`, ic = ICON[track];
  const w = 9 * stars - 2, x0 = 45.5 - w / 2;
  return `<svg xmlns="http://www.w3.org/2000/svg" class="hr-badge" viewBox="0 0 91 100" role="img" aria-label="HackerRank ${esc(track)} badge, ${stars} stars, ${level}">
    <defs><linearGradient id="${id}" x1="52.5" y1="2.5" x2="52.5" y2="102.5" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="${c0}"/><stop offset="1" stop-color="${c1}"/></linearGradient>
      <linearGradient id="${id}s" x1="0" x2="1" y1="0" y2="0"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".5" stop-color="#fff" stop-opacity=".75"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
      <clipPath id="${id}c"><path d="${HEX}"/></clipPath></defs>
    <path d="${HEX}" fill="url(#${id})" stroke="${edge}"/>
    <g clip-path="url(#${id}c)"><rect class="hr-shine" x="-60" y="-10" width="34" height="130" fill="url(#${id}s)" transform="skewX(-18)"/></g>
    ${ic ? `<svg x="32" y="22" width="27" height="27" viewBox="${ic.vb}"><g transform="${ic.t}" fill="#39424e">${ic.d.map(d => `<path d="${d}"/>`).join('')}</g></svg>` : ''}
    <text class="hr-title" x="45.5" y="65.5" font-size="10" text-anchor="middle" fill="#39424e">${esc(track)}</text>
    ${Array.from({ length: stars }, (_, i) => `<svg class="hr-star" style="--k:${i}" x="${(x0 + 9 * i).toFixed(2)}" y="72" width="7" height="6.7" viewBox="0 0 6.54904 6.25825"><path d="${STAR}" transform="translate(-49.22548 -74.85817)" fill="#39424e"/></svg>`).join('')}
  </svg>`;
}

const LAYERS = 18;   // .5px apart (bento.css): an 8.5px-thick coin whose rim layers are a solid band
export function coin(src, name, i, cls = '') {
  const layers = Array.from({ length: LAYERS }, (_, z) => {
    // the front layer faces you; the rearmost one is turned round, so from behind it reads the right way, not mirrored
    const cls = z === 0 ? ' class="back"' : z === LAYERS - 1 ? '' : ' class="rim"';
    return `<img src="${esc(src)}" alt="" draggable="false" loading="lazy" decoding="async" style="--z:${z - (LAYERS - 1) / 2}"${cls}>`;
  }).join('');
  return `<button class="lc-coin ${cls}" type="button" style="--k:${i}" aria-label="${esc(name)}: spin it">
    <span class="coin-turn"><span class="coin-spin">${layers}</span></span><span class="coin-name">${esc(name)}</span></button>`;
}

/** HackerRank's badge as the same 3D coin (its SVG turned into an image, so it can be stacked in depth) */
export function hrCoin(b, i) {
  const src = URL.createObjectURL(new Blob([hrBadge(b)], { type: 'image/svg+xml' }));
  return coin(src, `${b.track} · ${b.stars}★ ${b.level[0].toUpperCase()}${b.level.slice(1)}`, i, 'hr-coin');
}

/* the rim layers are one flat colour (bento.css: filter on img.rim). As a CSS filter that was a GPU pass per layer, every
   frame: 16 layers a coin. So once a badge has loaded, the colour is baked into a copy of its image (same filter, run once
   on a canvas) and the rims show that copy with the filter off: the same pixels. If the image can't be read, the filter stays */
const RIM = 'brightness(0) invert(.46) sepia(.3)', baked = new Map();
const bake = src => {
  if (!baked.has(src)) baked.set(src, (async () => {
    const im = new Image(); im.crossOrigin = 'anonymous'; im.src = src; await im.decode();
    // a photo badge keeps its own pixels (resampled, its edge would soften); the SVG one is drawn big enough to stay crisp
    const k = src.startsWith('blob:') ? 256 / Math.max(im.naturalWidth, im.naturalHeight) : 1;
    const c = document.createElement('canvas'); c.width = Math.round(im.naturalWidth * k); c.height = Math.round(im.naturalHeight * k);
    const x = c.getContext('2d'); x.filter = RIM; x.drawImage(im, 0, 0, c.width, c.height);
    const url = URL.createObjectURL(await new Promise((ok, no) => c.toBlob(b => (b ? ok(b) : no()))));
    const pre = new Image(); pre.src = url; await pre.decode();   // decoded first, so the swap below is instant
    return url;
  })());
  return baked.get(src);
};
export const bakeRims = root => root.querySelectorAll('.coin-spin').forEach(sp => {
  const face = sp.querySelector('img:not(.rim):not(.back)');
  if (face && !sp.querySelector('img.rim.baked')) bake(face.src).then(url => sp.querySelectorAll('img.rim').forEach(r => { r.src = url; r.classList.add('baked'); })).catch(() => {});
});

/** every coin on one clock: same turn, same moment, whenever it was added */
export const syncSpins = root => root.querySelectorAll('.coin-spin').forEach(e => e.getAnimations().forEach(a => { a.startTime = 0; }));
