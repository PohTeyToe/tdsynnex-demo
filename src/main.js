import { add, between, check, iso, parse, reportOn, show, windows } from './dates.js';
import { dayAt, drawRoad, REACH } from './road.js';
import { drawCarton } from './carton.js';
import { mailbox } from './mail.js';

const $ = (id) => document.getElementById(id);
const still = matchMedia('(prefers-reduced-motion: reduce)');
const wide = matchMedia('(min-width: 720px)');
const form = $('own'), road = $('road');

// The recorded email this page opens on.
const BOX = { invoice: parse('2027-01-11'), trip: 3, ordered: 10, received: 8, price: 1199 };
const s = { ...BOX, report: 7, choice: null };
const v = { shown: 3, now: 0, terms: 0, seal: 0, saw: 1, playing: !still.matches };
let cam, w, drag = null;

const money = (n) => n.toLocaleString('en-CA', { style: 'currency', currency: 'CAD', minimumFractionDigits: 0, maximumFractionDigits: n % 1 ? 2 : 0 }).replace('CA', '');
const units = (n) => `${n.toLocaleString('en-CA')} ${n === 1 ? 'unit' : 'units'}`;
const day = (n) => `${n} ${n === 1 ? 'day' : 'days'}`;
const missing = () => money((s.ordered - s.received) * s.price);

function drawTrip() {
  // The door is redrawn every frame, so keyboard focus has to be handed to the new one.
  const held = document.activeElement?.id === 'door';
  cam = drawRoad(road, { ...s, money: missing(), shown: v.shown, now: v.now, terms: v.terms }, wide.matches);
  if (held) $('door').focus({ preventScroll: true });
}

function text() {
  w = windows(s.invoice, add(s.invoice, s.trip));
  const landed = add(s.invoice, s.trip), on = add(s.invoice, s.report), r = reportOn(on, w);
  const left = w.termsLeft > 0 ? `${day(w.termsLeft)} left` : w.termsLeft === 0 ? 'last day is today' : `closed ${day(-w.termsLeft)} earlier`;
  const own = Object.keys(BOX).some((k) => s[k] !== BOX[k]);
  $('back').hidden = !own;
  $('panel').classList.toggle('stale', own);
  $('lands').innerHTML = !own ? '' : `Box lands ${show(landed)}. <b class="t">Terms: ${left}.</b> <b class="g">Guide: ${day(w.guideLeft)} left.</b>`
    + (w.apart > 0 ? ` Reported ${show(w.guideLast).slice(4)}, the terms call it “an acceptance in full”: ${missing()} missing at ${s.price === BOX.price ? 'an example' : 'your'} price.` : '');
  note();

  const lost = s.ordered - s.received;
  $('ga').textContent = `${r.guide ? 'Open until' : 'Closed'} ${show(w.guideLast)}`;
  $('ta').textContent = `${r.terms ? 'Open until' : 'Closed'} ${show(w.termsLast)}`;
  $('act').textContent = r.guide ? 'Trust the yes and report it' : 'Report it anyway';

  const out = $('out');
  if (!s.choice) out.innerHTML = `<p><b>${missing()}</b> of missing units, box still open.</p>`;
  else if (s.choice === 'hand' && r.agree) out.innerHTML = `<div class="slip"><b>Nothing to settle here</b><p>${r.terms ? `Both pages leave time on ${show(on)}` : `Both pages had closed by ${show(on)}`}, so the assistant can answer.</p></div>`;
  else if (s.choice === 'hand') out.innerHTML = `<div class="slip"><b>For a person to decide</b><p>${units(lost)}, ${missing()}. Reported ${show(on)}.</p>
    <p>Guide: until ${show(w.guideLast)}. Terms: until ${show(w.termsLast)}.</p>
    <p>The terms add: “No other agreement, statement or promise modifies these Terms and Conditions unless it is in writing and signed by both parties.” Their order of precedence doesn't list the guide.</p>
    <p>Your <a href="https://www.tdsynnex.com/na/ca/td-synnex-customer-care/wp-content/uploads/sites/146/2025/07/Customer-Batch-Request-Create-Template.xlsx">request template</a> files this as a stock shortage, quantity ordered not received. It asks for the manufacturer label and packing slip.</p></div>`;
  else if (r.terms) out.innerHTML = `<p><b>${missing()}</b> reported in time under ${r.guide ? 'both documents' : 'the terms'}.</p>`;
  else out.innerHTML = `<p><b>${missing()} taped shut.</b> ${r.guide ? 'On time by the guide. ' : ''}Under the terms, missing the ${show(w.termsLast)} notice “is deemed an acceptance in full of any such delivery”.</p>`;
  $('hand').setAttribute('aria-pressed', s.choice === 'hand');
  $('act').setAttribute('aria-pressed', s.choice === 'act');
  $('carton').setAttribute('aria-label', `Carton with ${s.received} of ${s.ordered} units. ${sealed() ? 'Taped shut.' : 'Open.'}`);

  const last = Math.max(s.trip + 5, 6);
  $('days').innerHTML = '<span>Customer reports it</span>' + Array.from({ length: last - s.trip + 1 }, (_, i) => {
    const n = s.trip + i, a = reportOn(add(s.invoice, n), w), [wd, mo, d] = show(add(s.invoice, n)).split(' ');
    return `<button role="radio" aria-checked="${n === s.report}" tabindex="${n === s.report ? 0 : -1}" data-n="${n}" aria-label="${wd} ${mo} ${d}, day ${n}">${wd}<b>${d}</b><i class="${a.terms ? 't' : ''}"></i><i class="${a.guide ? 'g' : ''}"></i></button>`;
  }).join('');
}

const sealed = () => s.choice === 'act' && !reportOn(add(s.invoice, s.report), w).terms;
const carton = () => drawCarton($('carton'), { ...s, money: missing(), t: v.seal });

function fill() {
  form.invoice.value = iso(s.invoice);
  form.delivery.value = iso(add(s.invoice, s.trip));
  for (const k of ['ordered', 'received', 'price']) form[k].value = s[k];
}

const end = () => Math.max(s.trip + 5, 6);
const near = (from, to, step) => from + Math.max(-step, Math.min(step, to - from));
let last = 0, frame = 0;
function tick(t) {
  const dt = Math.min(50, last ? t - last : 16) / 1000;
  last = t; frame = 0;
  const goal = sealed() ? 2 : 0;
  if (still.matches) { v.playing = false; v.shown = s.trip; v.now = end(); v.seal = goal; v.terms = v.saw === 2 ? 6 : 0; carton(); }
  v.shown += (s.trip - v.shown) * Math.min(1, dt * 14);
  if (Math.abs(s.trip - v.shown) < 0.004) v.shown = s.trip;
  // The trip plays with only the claim guide in view, then the second page arrives.
  if (v.playing) {
    if (v.now < end()) v.now = Math.min(end(), v.now + dt * 3);
    else { v.rest += dt; if (v.rest > 0.9) see(2); }
    if (v.saw === 2 && v.terms >= 6) v.playing = false;
  }
  const want = v.saw === 2 ? 6 : 0;
  v.terms = near(v.terms, want, dt * 4.5);
  const before = v.seal;
  v.seal = near(v.seal, goal, dt * (goal ? 1.5 : 3));
  drawTrip();
  if (before !== v.seal || !$('carton').firstChild) carton();
  controls();
  if (v.playing || v.shown !== s.trip || v.seal !== goal || (!paused && v.terms !== want)) wake();
  else last = 0;
}
let paused = false;
// With reduced motion there is nothing to play; the page button shows both answers.
const controls = () => { $('play').hidden = still.matches; $('play').textContent = v.playing ? 'Pause' : paused ? 'Play' : 'Replay'; };
function see(n) {
  v.saw = n;
  $('panel').dataset.saw = n;
  $('pull').textContent = n === 2 ? 'Pull away' : 'Put back';
  $('pull').setAttribute('aria-label', n === 2 ? 'Pull away the terms of sale' : 'Put back the terms of sale');
  note();
}
function note() {
  $('note').textContent = $('panel').classList.contains('stale') ? 'Recorded for the Jan 14 box'
    : v.saw === 1 ? 'Recorded. I took the terms out on purpose, but plain search missed them for this email too: 3 of 3 runs said yes.' : 'Made-up emails, 3 recorded runs each';
}
// Any change by hand ends the opening animation and shows the finished picture.
function settle() { if ((v.playing || paused) && v.saw === 1) see(2); v.playing = false; paused = false; v.now = end(); }
function wake() { if (!frame) frame = requestAnimationFrame(tick); }

function update() { text(); carton(); wake(); }

function moveTo(n) {
  n = Math.max(0, Math.min(Math.max(REACH, s.trip), n));
  if (n === s.trip) return;
  s.trip = n; settle(); s.report = n + 4; s.choice = null;
  $('err').textContent = '';
  fill(); update();
}

road.addEventListener('pointerdown', (e) => {
  if (!e.target.closest('#door')) return;
  e.preventDefault();
  drag = { id: e.pointerId, off: dayAt(road, cam, e.clientX, e.clientY) - s.trip };
  road.setPointerCapture(e.pointerId);
  road.classList.add('dragging');
});
// touch-action on a shape inside an svg isn't enough to stop the page scrolling mid-drag.
road.addEventListener('touchstart', (e) => { if (e.target.closest('#door')) e.preventDefault(); }, { passive: false });
road.addEventListener('pointermove', (e) => { if (drag?.id === e.pointerId) moveTo(Math.round(dayAt(road, cam, e.clientX, e.clientY, drag.off))); });
for (const k of ['pointerup', 'pointercancel']) road.addEventListener(k, () => { drag = null; road.classList.remove('dragging'); });
road.addEventListener('keydown', (e) => {
  const by = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key];
  if (!by && e.key !== 'Home' && e.key !== 'End') return;
  e.preventDefault();
  moveTo(e.key === 'Home' ? 0 : e.key === 'End' ? REACH : s.trip + by);
});

$('play').onclick = () => {
  if (v.playing) { v.playing = false; paused = true; }
  else if (paused) { v.playing = true; paused = false; }
  else { v.now = 0; v.terms = 0; v.rest = 0; v.playing = true; see(1); }
  last = 0; controls(); wake();
};
$('pull').onclick = () => {
  const n = v.saw === 2 ? 1 : 2;
  settle(); see(n); last = 0; wake();
  $('flip').textContent = [...$('panel').querySelector(n === 1 ? '.one' : '.two').children].map((e) => e.textContent.replace(/\.$/, '')).join('. ');
};
$('back').onclick = () => { Object.assign(s, BOX, { report: 7, choice: null }); $('err').textContent = ''; settle(); see(2); fill(); update(); $(still.matches ? 'pull' : 'play').focus({ preventScroll: true }); };

form.addEventListener('submit', (e) => e.preventDefault());
form.addEventListener('input', () => {
  const raw = Object.fromEntries(new FormData(form));
  const next = { invoice: raw.invoice, delivery: raw.delivery, ordered: raw.ordered === '' ? NaN : +raw.ordered, received: raw.received === '' ? NaN : +raw.received, price: raw.price === '' ? NaN : +raw.price };
  const bad = check(next);
  $('err').textContent = bad ? `${bad} Still showing the last complete delivery.` : '';
  if (bad) return;
  const invoice = parse(next.invoice), trip = between(invoice, parse(next.delivery));
  const moved = trip !== s.trip || invoice !== s.invoice;
  Object.assign(s, { invoice, trip, ordered: next.ordered, received: next.received, price: next.price, choice: null });
  if (moved) { s.report = trip + 4; settle(); }
  update();
});

const pick = (n) => { s.report = n; s.choice = null; update(); $('days').querySelector('[aria-checked=true]').focus({ preventScroll: true }); };
$('days').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) pick(+b.dataset.n); });
$('days').addEventListener('keydown', (e) => {
  const by = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
  if (!by) return;
  e.preventDefault();
  const all = [...$('days').querySelectorAll('button')].map((b) => +b.dataset.n);
  pick(Math.max(all[0], Math.min(all.at(-1), s.report + by)));
});
$('act').onclick = () => { s.choice = 'act'; last = 0; update(); };
$('hand').onclick = () => { s.choice = 'hand'; last = 0; update(); };
wide.addEventListener('change', wake);
still.addEventListener('change', wake);

v.rest = 0;
see(still.matches ? 2 : 1);
fill(); update();
fetch('src/recorded.json').then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); })
  .then(({ opening, emails }) => {
    for (const b of document.querySelectorAll('[data-total]')) b.textContent = opening[b.dataset.total] === opening.of ? `All ${opening.of}` : `${opening[b.dataset.total]} of ${opening.of}`;
    mailbox(emails, still);
  })
  .catch(() => { $('learn').textContent = 'The recorded emails did not load. Refresh to try again.'; });
