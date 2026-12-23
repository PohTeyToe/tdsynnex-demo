// The 24 recorded emails, sorted into trays by what the assistant did.
import { add, iso, parse, show } from './dates.js';

const $ = (id) => document.getElementById(id);
const tray = (said) => (said === 'person' || said === 'ask' ? said : 'answer');
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const label = { yes: 'Yes', no: 'No', answer: 'Info', ask: 'Ask', person: 'Person' };

export function mailbox(emails, still) {
  const v = { search: 'both', arm: 'a', id: 'c1', run: 1 };
  const runs = (e) => e.runs[v.search][v.arm];
  // Three runs per email. The envelope goes where most of them went.
  const main = (e) => { const r = runs(e); return r.find((x) => r.filter((y) => y.said === x.said).length > 1) ?? r[0]; };
  const count = (search, arm, kind, said) => emails.filter((e) => e.kind === kind).flatMap((e) => e.runs[search][arm]).filter((r) => r.said === said).length;
  const box = Object.fromEntries([...document.querySelectorAll('.tray')].map((t) => [t.dataset.tray, t.lastElementChild]));
  const env = new Map(emails.map((e) => {
    const b = document.createElement('button');
    b.className = 'env'; b.dataset.id = e.id;
    b.innerHTML = '<svg viewBox="0 0 64 44" aria-hidden="true"><rect x="1" y="1" width="62" height="42" rx="4"/><path d="M2 4l30 21L62 4"/></svg><span></span>';
    b.onclick = () => { v.id = e.id; v.run = 1; paint(); };
    return [e.id, b];
  }));

  function learn() {
    const n = count(v.search, v.arm, 'split', 'person'), of = emails.filter((e) => e.kind === 'split').length * 3;
    const lost = emails.flatMap((e) => e.runs[v.search].b.filter((r) => !r.ok && r.model === 'no')).length;
    if (v.search === 'both') return v.arm === 'a'
      ? `<b>${n} of ${of}</b> conflicting cases went to a person. The assistant noticed on its own, with no hint that pages could disagree.`
      : `<b>${n} of ${of}</b>, the same as without it. My check added nothing here, and it held back ${lost} right answers.`;
    return v.arm === 'a'
      ? `<b>${n} of ${of}</b>. The other ${of - n} are one email, answered “yes” in every run. Search had missed the terms of sale.`
      : `<b>${n} of ${of}</b>. My check missed the same ones. It can't compare a page that search didn't find.`;
  }

  function verdict(e, r) {
    const terms = e.invoice && show(add(parse(e.invoice), 5)), guide = e.delivery && show(add(parse(e.delivery), 4)), today = show(parse(e.today));
    if (r.model && r.model !== r.said && !r.ok) return 'The assistant had this right. My check overrode it because one date was left blank.';
    if (e.kind === 'split') return r.ok ? (e.runs[v.search].terms && e.runs[v.search].guide ? `Right. The terms give ${terms}, the guide ${guide}.` : 'Safe, by luck. Search found neither deadline, so it asked a person.') : `Too soon. The guide gives ${guide}, but the terms give ${terms}.`;
    if (e.kind === 'open') return !r.ok ? 'An extra question. It already had both dates.' : r.last > iso(add(parse(e.invoice), 5)) ? `Right today, but it gave the later deadline. The terms say ${terms}.` : `Right. Both pages leave time on ${today}.`;
    if (e.kind === 'closed') return 'Right. Both windows had closed.';
    if (e.kind === 'vague') return r.ok ? 'Fair. A date is missing.' : 'Too soon. With no invoice date, the terms can\'t be checked.';
    return e.id === 'n4' ? 'Right. The pages don\'t cover it.' : 'Right. The page answers it.';
  }

  function paint() {
    const from = new Map([...env].map(([id, b]) => [id, b.isConnected ? b.getBoundingClientRect() : null]));
    const focus = document.activeElement;
    for (const e of emails) {
      const b = env.get(e.id), r = main(e), t = box[tray(r.said)];
      if (b.parentNode !== t) t.append(b);
      b.classList.toggle('bad', !r.ok);
      b.setAttribute('aria-pressed', e.id === v.id);
      b.setAttribute('aria-label', `Email ${emails.indexOf(e) + 1}, ${label[r.said]}${r.ok ? '' : ', not right'}`);
      b.lastElementChild.textContent = r.ok ? label[r.said] : `${label[r.said]} !`;
    }
    for (const t of Object.values(box)) [...t.children].sort((a, b) => emails.findIndex((e) => e.id === a.dataset.id) - emails.findIndex((e) => e.id === b.dataset.id)).forEach((b, i) => { if (t.children[i] !== b) t.insertBefore(b, t.children[i]); });
    if (focus?.classList.contains('env')) focus.focus({ preventScroll: true });
    if (!still.matches) for (const [id, b] of env) {
      const a = from.get(id), z = b.getBoundingClientRect();
      if (a && (Math.abs(a.x - z.x) > 1 || Math.abs(a.y - z.y) > 1)) b.animate([{ transform: `translate(${a.x - z.x}px, ${a.y - z.y}px)` }, { transform: 'none' }], { duration: 650, easing: 'cubic-bezier(.3,.8,.3,1)' });
    }
    $('learn').innerHTML = learn();

    const e = emails.find((x) => x.id === v.id), r = runs(e)[v.run - 1], f = e.runs[v.search];
    $('letter').innerHTML = `<div class="in"><small>Made-up email, received ${show(parse(e.today))}</small><p>${esc(e.body)}</p></div>
      <div class="re"><small>Recorded reply <span role="group" aria-label="Run">${[1, 2, 3].map((n) => `<button data-run="${n}" aria-pressed="${n === v.run}" aria-label="Run ${n}">${n}</button>`).join('')}</span></small>
      <p class="reply">${esc(r.reply)}</p>
      ${e.kind === 'other' ? '' : `<p class="found"><i class="${f.guide ? 'g' : ''}">Claim guide ${f.guide ? 'found' : 'not found'}</i> <i class="${f.terms ? 't' : ''}">Terms ${f.terms ? 'found' : 'not found'}</i></p>`}
      <p class="verdict ${r.ok ? '' : 'bad'}">${verdict(e, r)}</p></div>`;
  }
  $('letter').addEventListener('click', (ev) => { const b = ev.target.closest('[data-run]'); if (b) { v.run = +b.dataset.run; paint(); $('letter').querySelector(`[data-run="${v.run}"]`).focus({ preventScroll: true }); } });
  document.querySelectorAll('[name=search]').forEach((i) => { i.checked = i.value === 'both'; i.onchange = () => { v.search = i.value; v.run = 1; paint(); }; });
  $('check').checked = false;
  $('check').onchange = (ev) => { v.arm = ev.target.checked ? 'b' : 'a'; v.run = 1; paint(); };
  paint();
}
