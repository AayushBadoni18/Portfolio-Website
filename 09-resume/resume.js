/* ═════════════════════════════════════════════════════════════
   09 + 10 · Resume & Contact, one section.
   A pinned stage with the floating laptop (laptop.js). Two beats, scrubbed by the scroll:
     1 Resume   the laptop floats centre-right, its screen shows the resume; Preview / Download / Open on the left
     2 Contact  the laptop glides left, its screen becomes a mail window; the form on the right types onto it live
   Below 1100px: no pin, everything stacked, the laptop above the resume buttons.
   mountResume(section)
   ═════════════════════════════════════════════════════════════ */
import './resume.css';
import '../02-navigation/glass.css';
import { liquidGlass } from '../02-navigation/glass.js';
import { sectionHeading, playHeading } from '../02-navigation/heading.js';
import { makeLaptop } from './laptop.js';
import { makeScreen } from './screen.js';
import { carryLaptop } from './carry.js';
import { ZONES } from '../01-background/zones.js';
import { schedule } from '../shared/frame.js';

// fill these in: the PDF goes in public/resume/, the key comes free from web3forms.com (made with the Gmail it should send to)
export const CONTACT = {
  resume: `${import.meta.env.BASE_URL}resume/Aayush-Badoni-Resume.pdf`,
  updated: 'December 2026',
  web3formsKey: 'f73c0e80-4f07-4d94-841f-5d68c1e7b7e8',   // public by design: it can only deliver to his inbox
  email: 'iamaayushbadoni1@gmail.com',   // shown here only, in the contact section
  linkedin: 'https://www.linkedin.com/in/aayushbadoni/',
  github: 'https://github.com/AayushBadoni18',
};
const RS = {
  step: 2.1,            // screen heights of scroll the pinned stage holds for (both beats)
  swap: [.4, .62],      // where in that scroll beat 1 turns into beat 2
  // where on the stage (share of its width), its extra turn, and how big it's framed;
  // beat 2 frames it smaller so its float sway clears the form column
  beat1: { at: .7, ry: -.16, zoom: 1.12 },
  beat2: { at: .28, ry: .2, zoom: 1 },
};
const ICON = {
  eye: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>',
  down: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v11M7 10l5 5 5-5M5 20h14"/></svg>',
  out: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/></svg>',
  in: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9h4v11H4zM6 4.5a2 2 0 1 1 0 .01M11 9h4v1.6c.6-1 1.8-1.9 3.6-1.9 3 0 3.4 2 3.4 4.6V20h-4v-5.6c0-1.3-.1-2.6-1.7-2.6S15 13 15 14.4V20h-4z"/></svg>',
  gh: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.5a9.5 9.5 0 0 0-3 18.5c.5.1.7-.2.7-.5v-1.7c-2.7.6-3.2-1.2-3.2-1.2-.5-1.1-1.1-1.4-1.1-1.4-.9-.6.1-.6.1-.6 1 .1 1.5 1 1.5 1 .9 1.5 2.3 1.1 2.9.8.1-.6.3-1.1.6-1.3-2.1-.2-4.4-1.1-4.4-4.7 0-1 .4-1.9 1-2.6-.1-.2-.4-1.2.1-2.5 0 0 .8-.3 2.6 1a9 9 0 0 1 4.8 0c1.8-1.3 2.6-1 2.6-1 .5 1.3.2 2.3.1 2.5.6.7 1 1.6 1 2.6 0 3.7-2.3 4.5-4.4 4.7.3.3.6.9.6 1.8v2.7c0 .3.2.6.7.5A9.5 9.5 0 0 0 12 2.5z"/></svg>',
  mail: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3.5 6.5 12 13l8.5-6.5"/></svg>',
  x: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>',
};
const TOPICS = ['Internship', 'Collaboration', 'Project', 'Hackathon team', 'Just saying hi'];
const smooth = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

export function mountResume(section, { deck } = {}) {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches, wideQ = matchMedia('(min-width: 1100px)');
  section.classList.add('rs');
  section.innerHTML = `
    <div class="rs-track"><div class="rs-dark" data-theme="dark" aria-hidden="true"></div><div class="rs-stage">
      <div class="rs-wash" aria-hidden="true"></div>
      <div class="rs-glw"><canvas class="rs-gl" aria-label="A laptop showing the resume. Click it to open the resume." role="img"></canvas></div>
      <div class="rs-col rs-cv">
        ${sectionHeading({ eyebrow: 'Resume // 06', title: 'Resume' }, 'rs-head')}
        <div class="rs-body">
          <p class="rs-line">One page: what I've built, what I've won and what I work with.</p>
          <div class="rs-actions">
            <button class="rs-btn rs-primary" type="button" data-act="view">${ICON.eye}<span>Preview</span></button>
            <a class="rs-btn" data-act="down" href="${CONTACT.resume}" download="Aayush-Badoni-Resume.pdf">${ICON.down}<span>Download PDF</span></a>
            <a class="rs-btn" data-act="open" href="${CONTACT.resume}" target="_blank" rel="noopener">${ICON.out}<span>Open in a new tab</span></a>
          </div>
          <p class="rs-meta">PDF · Updated ${CONTACT.updated}</p>
        </div>
      </div>
      <div class="rs-col rs-ct" id="contact">
        ${sectionHeading({ eyebrow: 'Contact // 07', title: 'Let’s talk' }, 'rs-head')}
        <p class="rs-open"><i aria-hidden="true"></i>Open to internships, collaborations and projects</p>
        <p class="rs-line">Got a role, an idea worth building, or a hackathon that needs one more? Tell me about it. It lands straight in my inbox and I reply myself.</p>
        <div class="rs-card">
          <form class="rs-form" novalidate>
            <fieldset class="rs-topics"><legend>What's it about?</legend>
              ${TOPICS.map((tp, i) => `<label class="rs-chip"><input type="radio" name="topic" value="${tp}"${i ? '' : ' checked'}><span>${tp}</span></label>`).join('')}
            </fieldset>
            <label><span>Name</span><input name="name" autocomplete="name" required maxlength="80" placeholder="Your name"></label>
            <label><span>Email</span><input name="email" type="email" autocomplete="email" required maxlength="120" placeholder="you@example.com"></label>
            <label><span>Message</span><textarea name="message" rows="4" required minlength="10" maxlength="3000" placeholder="What's on your mind?"></textarea></label>
            <input class="rs-bot" type="checkbox" name="botcheck" tabindex="-1" autocomplete="off" aria-hidden="true">
            <div class="rs-send-row"><button class="rs-btn rs-primary rs-send" type="submit"><span>Send message</span></button><p class="rs-note" role="status" aria-live="polite"></p></div>
          </form>
          <div class="rs-thanks" hidden>
            <p class="rs-thanks-t">Thank you for writing.</p>
            <p class="rs-thanks-s">It's on its way to my inbox. I'll get back to you soon.</p>
            <button class="rs-link" type="button" data-act="again">Write another</button>
          </div>
        </div>
        <p class="rs-direct">or write to me directly <a href="mailto:${CONTACT.email}">${ICON.mail}<span>${CONTACT.email}</span></a></p>
        <div class="rs-social">
          <a class="rs-btn" href="${CONTACT.linkedin}" target="_blank" rel="noopener">${ICON.in}<span>LinkedIn</span></a>
          <a class="rs-btn" href="${CONTACT.github}" target="_blank" rel="noopener">${ICON.gh}<span>GitHub</span></a>
        </div>
      </div>
    </div></div>
    <dialog class="rs-view" aria-label="Resume preview">
      <div class="rs-view-bar"><p>Aayush-Badoni-Resume.pdf</p><a class="rs-btn" href="${CONTACT.resume}" download="Aayush-Badoni-Resume.pdf">${ICON.down}<span>Download</span></a><button class="rs-x" type="button" aria-label="Close">${ICON.x}</button></div>
      <iframe class="rs-pdf" title="Resume"></iframe>
    </dialog>`;
  const $ = s => section.querySelector(s);
  section.querySelectorAll('.rs-head').forEach(h => playHeading(h, { from: 0.85, to: 0.35 }));
  section.querySelectorAll('.rs-btn:not(.rs-primary), .rs-x').forEach(b => liquidGlass(b, { bezel: 6, scale: 22 }));

  const track = $('.rs-track'), dark = $('.rs-dark'), stage = $('.rs-stage'), cv = $('.rs-cv'), ct = $('.rs-ct'), gl = $('.rs-gl');
  const screen = makeScreen();
  let L = null, b = 0, wide = wideQ.matches;

  // ── the resume file: if it isn't there yet, the buttons say so instead of leading nowhere
  let hasPdf = false;
  fetch(CONTACT.resume, { method: 'HEAD' }).then(r => { hasPdf = r.ok && (r.headers.get('content-type') || '').includes('pdf'); }).catch(() => {}).finally(() => {
    if (hasPdf) return;
    section.querySelectorAll('[data-act="view"], [data-act="down"], [data-act="open"]').forEach(el => { el.setAttribute('aria-disabled', 'true'); el.removeAttribute('href'); });
    $('.rs-meta').textContent = 'Resume coming soon';
  });
  const view = $('.rs-view'), pdf = $('.rs-pdf');
  function preview() {
    if (!hasPdf) return;
    if (matchMedia('(max-width: 767px), (pointer: coarse)').matches) { open(CONTACT.resume, '_blank', 'noopener'); return; }   // phones show PDFs better on their own
    if (!pdf.src) pdf.src = `${CONTACT.resume}#view=FitH`;
    view.showModal();
  }
  $('[data-act="view"]').addEventListener('click', preview);
  section.querySelectorAll('[aria-disabled="true"]').forEach(a => a.addEventListener('click', e => e.preventDefault()));
  section.addEventListener('click', e => { if (e.target.closest('[aria-disabled="true"]')) e.preventDefault(); });
  $('.rs-x').addEventListener('click', () => view.close());
  view.addEventListener('click', e => { if (e.target === view) view.close(); });

  // ── the stage: pinned on wide screens, the scroll scrubs beat 1 → beat 2
  const size = () => {
    wide = wideQ.matches;
    track.style.height = wide ? `${Math.round(innerHeight * (1 + RS.step))}px` : '';
    // the Resume beat is a dark zone (01-background/zones.js turns the page dark while it covers the screen):
    // wide, it runs until the beats swap, ending where zones.js reads that as half dark; stacked, until the contact column
    const swapAt = (RS.swap[0] + RS.swap[1]) / 2, half = (ZONES.from + ZONES.full) / 2;
    dark.style.height = `${Math.round(wide ? innerHeight * (RS.step * swapAt + half) : ct.offsetTop)}px`;
    if (L) L.resize();
    update();
  };
  const zoomAt = () => wide ? RS.beat1.zoom + (RS.beat2.zoom - RS.beat1.zoom) * b : 1.9;
  const measure = () => ({ tr: track.getBoundingClientRect(), gr: gl.getBoundingClientRect() });
  const progress = (r = track.getBoundingClientRect()) => { const span = r.height - innerHeight; return span > 0 ? Math.min(1, Math.max(0, -r.top / span)) : 0; };
  const stageX = (at, r) => {   // a share of the stage's width → the laptop's x, at the depth it floats (r: gl's rect)
    const half = Math.tan(17.5 * Math.PI / 180) * 30 * (r.width / Math.max(1, r.height)) / zoomAt();
    return (at - .5) * 2 * half;
  };
  let ctSeen = false;
  function update(m = measure()) {   // m: the rects, measured before anything wrote this frame
    if (wide) {
      b = reduced ? (progress(m.tr) > (RS.swap[0] + RS.swap[1]) / 2 ? 1 : 0) : smooth(RS.swap[0], RS.swap[1], progress(m.tr));
      stage.style.setProperty('--b', b.toFixed(3));
      cv.inert = b > .5; ct.inert = b < .5;
      if (L) { L.zoom(zoomAt()); L.pose({ x: stageX(RS.beat1.at + (RS.beat2.at - RS.beat1.at) * b, m.gr), ry: RS.beat1.ry + (RS.beat2.ry - RS.beat1.ry) * b }); }
      screen.set({ mode: b > .5 ? 1 : 0 });
    } else {
      cv.inert = ct.inert = false; stage.style.removeProperty('--b');
      if (L) { L.zoom(zoomAt()); L.pose({ x: 0, ry: 0 }); }
      screen.set({ mode: ctSeen ? 1 : 0 });
    }
    // the lid: open while the stage is on screen, shut once you've left it (either way)
    const r = wide ? m.tr : m.gr;
    if (L) L.setOpen(r.top < innerHeight * .6 && r.bottom > innerHeight * .4, m.gr);
  }
  const job = { read: measure, write: (now, m) => update(m) };
  // only while the section is near (below): far away, every scroll measured it and re-posed the laptop and its screen for
  // nothing, a good part of each frame of the keyboard's and the book's scroll transitions on a phone
  addEventListener('scroll', () => { if (near) schedule(job); }, { passive: true }); addEventListener('resize', size);
  // on a narrow screen the screen turns into the mail window once the form is in view
  new IntersectionObserver(([en]) => { ctSeen = en.isIntersecting; update(); }, { threshold: .25 }).observe(ct);

  // nav: "Resume" lands on beat 1 settled, "Contact" on beat 2
  const at = p => track.getBoundingClientRect().top + scrollY + (track.offsetHeight - innerHeight) * p;
  section.navY = () => wide ? at(.12) : null;
  ct.navY = () => wide ? at(.82) : null;

  // ── the laptop: built when the section is near, running only while it's on screen
  let near = false;
  const build = () => {
    if (L) return;
    try { L = makeLaptop(gl, { screen: screen.canvas }); }
    catch { section.classList.add('rs-nogl'); return; }
    if (import.meta.env.DEV) section.laptop = L;   // for poking at it from the console
    L.onFrame(t => { if (screen.draw(t)) L.screenDirty(); });
    L.onPick(where => {
      if (where === 'screen') { if (screen.state.mode) section.querySelector('.rs-form [name="name"]').focus({ preventScroll: true }); else preview(); }
      else L.setOpen(!L.open);   // the original's click: open / shut
    });
    L.ready.then(() => { section.classList.add('rs-ready'); size(); }).catch(() => section.classList.add('rs-nogl'));
    size();
    if (near) L.start();
  };
  // `near` is kept even before the laptop exists: on a busy first load both observers can report in the same batch,
  // in either order, so build() starts it if it's already near (otherwise it sat frozen, screen dark, until you left)
  new IntersectionObserver(es => { if (es[es.length - 1].isIntersecting) build(); }, { rootMargin: '800px 0px' }).observe(track);
  new IntersectionObserver(es => { near = es[es.length - 1].isIntersecting; if (near) schedule(job); if (L) near ? L.start() : L.stop(); }, { rootMargin: '100px 0px' }).observe(track);

  // ── the form: typed onto the laptop's screen as you go, sent through Web3Forms to the inbox
  const form = $('.rs-form'), note = $('.rs-note'), send = $('.rs-send'), thanks = $('.rs-thanks');
  const val = n => form.elements[n].value;
  const mirror = () => screen.set({ topic: val('topic'), name: val('name').trim(), email: val('email').trim(), msg: val('message'), valid: form.checkValidity() });
  form.addEventListener('input', mirror);
  form.addEventListener('focusin', e => screen.set({ focus: { name: 'name', email: 'email', message: 'msg' }[e.target.name] || null }));
  form.addEventListener('focusout', () => screen.set({ focus: null }));
  form.addEventListener('submit', async e => {
    e.preventDefault(); note.textContent = ''; note.classList.remove('err');
    if (!form.reportValidity()) return;
    if (form.elements.botcheck.checked) return;   // a bot filled the hidden box
    if (!CONTACT.web3formsKey || CONTACT.web3formsKey.startsWith('YOUR_')) {
      note.classList.add('err'); note.innerHTML = `The form isn't connected yet. Email me directly at <a href="mailto:${CONTACT.email}">${CONTACT.email}</a>.`; return;
    }
    const name = val('name').trim(), email = val('email').trim(), topic = val('topic');
    send.disabled = true; send.classList.add('busy'); screen.set({ sending: true });
    try {
      const res = await fetch('https://api.web3forms.com/submit', {
        method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ access_key: CONTACT.web3formsKey, subject: `[Portfolio] ${topic} · ${name}`, from_name: 'Portfolio',
          replyto: email, name, email, topic, message: val('message'), botcheck: '' }),
      });
      const out = await res.json().catch(() => ({}));
      if (!res.ok || out.success === false) throw new Error(out.message || res.status);
      screen.fly(); L?.hop();
      form.hidden = true; thanks.hidden = false; thanks.querySelector('.rs-thanks-t').focus?.();
    } catch {
      note.classList.add('err'); note.innerHTML = `Couldn't send that. Email me directly at <a href="mailto:${CONTACT.email}">${CONTACT.email}</a>.`;
    } finally { send.disabled = false; send.classList.remove('busy'); screen.set({ sending: false }); }
  });
  mirror();
  $('[data-act="again"]').addEventListener('click', () => { form.reset(); screen.reset(); mirror(); thanks.hidden = true; form.hidden = false; form.elements.name.focus(); });

  size();

  // ── the hackathon card's laptop is carried down and lands here (carry.js); this one fades in as it lands
  if (deck) carryLaptop(deck, () => ({
    screen: screen.canvas, laptop: L,
    y: wide ? track.getBoundingClientRect().top + scrollY : gl.getBoundingClientRect().top + scrollY - innerHeight * .15,
    at: () => {
      const r = L?.rect(); if (r) return r;
      const g = gl.getBoundingClientRect();
      return { x: g.left + g.width * (wide ? RS.beat1.at : .5), y: g.top + g.height * .5, w: g.width * .3 };
    },
  }), a => section.style.setProperty('--arrive', a.toFixed(3)));
}
