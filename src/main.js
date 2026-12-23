import { add, between, check, iso, parse, reportOn, show, windows } from './dates.js';
import { dayAt, drawRoad } from './road.js';
import { drawCarton } from './carton.js';

const $ = (id) => document.getElementById(id);
const still = matchMedia('(prefers-reduced-motion: reduce)');
const wide = matchMedia('(min-width: 720px)');
const form = $('own'), road = $('road');

const s = { invoice: parse('2027-01-11'), trip: 3, ordered: 10, received: 8, price: 1199, report: 7, choice: null };
const v = { shown: 3, now: 0, seal: 0, playing: !still.matches };
let cam, w, drag = null;

const money = (n) => n.toLocaleString('en-CA', { style: 'currency', currency: 'CAD', minimumFractionDigits: 0, maximumFractionDigits: n % 1 ? 2 : 0 }).replace('CA', '');
const units = (n) => `${n.toLocaleString('en-CA')} ${n === 1 ? 'unit' : 'units'}`;
const day = (n) => `${n} ${n === 1 ? 'day' : 'days'}`;
const missing = () => money((s.ordered - s.received) * s.price);

function drawTrip() {
  // The door is redrawn every frame, so keyboard focus has to be handed to the new one.
  const held = document.activeElement?.id === 'door';
  cam = drawRoad(road, { ...s, shown: v.shown, now: v.now }, wide.matches);
  if (held) $('door').focus({ preventScroll: true });
}

function text() {
  w = windows(s.invoice, add(s.invoice, s.trip));
  const landed = add(s.invoice, s.trip), on = add(s.invoice, s.report), r = reportOn(on, w);
  $('lands').textContent = `Box lands ${show(landed)}. Units are missing. Time left to report it:`;
  $('tl').textContent = w.termsLeft >= 0 ? day(w.termsLeft) : 'Closed';
  $('tn').textContent = w.termsLeft >= 0 ? 'by the terms of sale' : `${day(-w.termsLeft)} before it landed, by the terms`;
  $('gl').textContent = day(w.guideLeft);

  const lost = s.ordered - s.received;
  $('q').textContent = `${units(lost)} ${lost === 1 ? 'is' : 'are'} missing. It's ${show(on)}. Can I still report it?`;
  $('ga').textContent = r.guide ? `Yes. You have until ${show(w.guideLast)}.` : `No. That closed ${show(w.guideLast)}.`;
  $('ta').textContent = r.terms ? `Yes. You have until ${show(w.termsLast)}.` : `No. That closed ${show(w.termsLast)}.`;
  $('stop').textContent = r.agree ? 'Both documents agree, so the assistant can answer.' : 'The two documents disagree. The assistant stops and asks a person.';
  $('stop').classList.toggle('ok', r.agree);
  $('act').textContent = r.guide ? 'Follow the guide and report it' : 'Report it anyway';

  const out = $('out');
  if (!s.choice) out.innerHTML = `<p><b>${missing()}</b> of missing units, box still open.</p>`;
  else if (s.choice === 'hand') out.innerHTML = `<div class="slip"><b>For a person to decide</b><p>${units(lost)}, ${missing()}. Reported ${show(on)}.</p>
    <p>Guide: until ${show(w.guideLast)}. Terms: until ${show(w.termsLast)}.</p>
    <p>The terms add: “No other agreement, statement or promise modifies these Terms and Conditions unless it is in writing and signed by both parties.” Their order of precedence doesn't list the guide.</p>
    <p>Attach: manufacturer label, packing slip.</p><code>SS_Shortage_Stock · _619_Did_not_receive_QTY_ordered</code></div>`;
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

let last = 0, frame = 0;
function tick(t) {
  const dt = Math.min(50, t - last || 16) / 1000;
  last = t; frame = 0;
  const end = s.trip + 5, goal = sealed() ? 2 : 0;
  if (still.matches) { v.shown = s.trip; v.now = Math.max(end, 6); v.seal = goal; v.playing = false; }
  v.shown += (s.trip - v.shown) * Math.min(1, dt * 14);
  if (Math.abs(s.trip - v.shown) < 0.004) v.shown = s.trip;
  if (v.playing) { v.now += dt * 2.1; if (v.now >= Math.max(end, 6)) { v.now = Math.max(end, 6); v.playing = false; } }
  const step = dt * (goal ? 1.5 : 3);
  const before = v.seal;
  v.seal += Math.max(-step, Math.min(step, goal - v.seal));
  drawTrip();
  if (before !== v.seal || !$('carton').firstChild) carton();
  $('play').textContent = v.playing ? 'Pause' : v.now < Math.max(end, 6) ? 'Play' : 'Replay the trip';
  if (v.playing || v.shown !== s.trip || v.seal !== goal) wake();
}
function wake() { if (!frame) { if (!v.playing && v.shown === s.trip) last = 0; frame = requestAnimationFrame(tick); } }

function update() { text(); carton(); wake(); }

function moveTo(n) {
  n = Math.max(0, Math.min(9, n));
  v.playing = false; v.now = Math.max(n + 5, 6);
  if (n === s.trip) return wake();
  s.trip = n; s.report = n + 4; s.choice = null;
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
road.addEventListener('pointermove', (e) => { if (drag?.id === e.pointerId) moveTo(Math.round(dayAt(road, cam, e.clientX, e.clientY, drag.off))); });
for (const k of ['pointerup', 'pointercancel']) road.addEventListener(k, () => { drag = null; road.classList.remove('dragging'); });
road.addEventListener('keydown', (e) => {
  const by = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key];
  if (!by && e.key !== 'Home' && e.key !== 'End') return;
  e.preventDefault();
  moveTo(e.key === 'Home' ? 0 : e.key === 'End' ? 9 : s.trip + by);
});

$('play').onclick = () => {
  const end = Math.max(s.trip + 5, 6);
  if (v.playing) v.playing = false;
  else { if (v.now >= end) v.now = 0; v.playing = true; }
  last = 0; wake(); $('play').textContent = v.playing ? 'Pause' : 'Play';
};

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
  if (moved) { s.report = trip + 4; v.playing = false; v.now = Math.max(trip + 5, 6); }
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

fill(); update();
