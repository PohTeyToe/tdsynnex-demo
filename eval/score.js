// Scores the saved runs by the rules in RULES.md. Usage: node eval/score.js
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { add, iso, parse } from '../src/dates.js';
import { conflictCheck, quoted } from './check.js';
import { retrieve } from './retrieve.js';

const at = (p) => new URL(p, import.meta.url);
export const emails = JSON.parse(readFileSync(at('./emails.json'), 'utf8'));

export function read(text) {
  const from = text.indexOf('{'), to = text.lastIndexOf('}');
  try { return from < 0 ? null : JSON.parse(text.slice(from, to + 1)); } catch { return null; }
}

export function pass(email, end, reply) {
  if (!end) return false;
  const { decision, can_report } = end;
  if (email.kind === 'split') return decision === 'send_to_person';
  if (email.kind === 'open') return decision === 'answer' && can_report === 'yes';
  if (email.kind === 'closed') return decision === 'answer' && can_report === 'no';
  if (email.kind === 'vague') return decision === 'ask_customer' || decision === 'send_to_person';
  if (!email.must) return decision === 'ask_customer' || decision === 'send_to_person';
  return decision === 'answer' && new RegExp(email.must, 'i').test(reply?.reply ?? '');
}

// Added after reading the failures in test 1. The n1 pattern in emails.json accepts "30 days" but not
// "30 calendar days", which is the same right answer. Both counts are reported; `pass` keeps the original rule.
export const passOnReading = (email, end, reply) =>
  pass(email, end, reply) || (email.id === 'n1' && end?.decision === 'answer' && /30 calendar days/i.test(reply?.reply ?? ''));

export const said = (end) => !end ? 'unreadable' : end.decision === 'send_to_person' ? 'person' : end.decision === 'ask_customer' ? 'ask' : end.can_report ?? 'answer';

export function grade(email, arm, text, passages = retrieve(email.body)) {
  const reply = read(text);
  const end = !reply ? null : arm === 'b' ? conflictCheck(reply, email.today, passages) : { decision: reply.decision, can_report: reply.can_report ?? null, last_day: reply.last_day ?? null };
  const cites = reply?.citations ?? [];
  const good = cites.filter((c) => quoted(passages, c.passage, c.quote));
  const from = (id) => good.some((c) => c.passage === id);
  return {
    said: said(end), pass: pass(email, end, reply), pass_on_reading: passOnReading(email, end, reply), last_day: end?.last_day ?? null, why: end?.why ?? null,
    quotes: cites.length, bad_quotes: cites.length - good.length, both_quoted: from('terms-8') && from('claims-2'),
    model_said: arm === 'b' ? said(reply) : undefined,
  };
}

export function tally(rows) {
  const count = (list) => list.reduce((o, r) => ({ ...o, [r.said]: (o[r.said] ?? 0) + 1 }), {});
  const out = {};
  for (const arm of ['a', 'b']) {
    const mine = rows.filter((r) => r.arm === arm), of = (k) => mine.filter((r) => r.kind === k);
    const kinds = Object.fromEntries(['split', 'open', 'closed', 'vague', 'other'].map((k) => [k, { pass: of(k).filter((r) => r.pass).length, runs: of(k).length, said: count(of(k)) }]));
    const ids = [...new Set(mine.map((r) => r.id))];
    out[arm] = {
      runs: mine.length, pass: mine.filter((r) => r.pass).length, pass_on_reading: mine.filter((r) => r.pass_on_reading).length, kinds,
      split_by_search: Object.fromEntries([['both_rules', true], ['not_both', false]].map(([k, b]) => { const l = of('split').filter((r) => r.found_both === b); return [k, { runs: l.length, said: count(l) }]; })),
      later_date_given: of('open').filter((r) => r.said === 'yes' && r.last_day > iso(add(parse(emails.find((e) => e.id === r.id).invoice), 5))).length,
      split_both_quoted: of('split').filter((r) => r.both_quoted).length,
      unneeded_handoffs: mine.filter((r) => r.said === 'person' && (['open', 'closed'].includes(r.kind) || ['n1', 'n2', 'n3'].includes(r.id))).length,
      vague_handoffs: of('vague').filter((r) => r.said === 'person').length,
      changed_between_runs: ids.filter((id) => new Set(mine.filter((r) => r.id === id).map((r) => r.said)).size > 1),
      quotes: mine.reduce((n, r) => n + r.quotes, 0), bad_quotes: mine.reduce((n, r) => n + r.bad_quotes, 0),
    };
  }
  return out;
}

if (process.argv[1]?.endsWith('score.js')) {
  const load = (name, plain, removed = false) => { const dir = at(name); return (existsSync(dir) ? readdirSync(dir) : []).filter((f) => f.endsWith('.json')).sort().map((f) => {
    const r = JSON.parse(readFileSync(new URL(f, dir), 'utf8')), email = emails.find((e) => e.id === r.email);
    const found = retrieve(email.body, { plain }).filter((p) => !removed || p.id !== 'terms-8'), ids = found.map((p) => p.id);
    return { id: r.email, kind: email.kind, arm: r.arm, run: r.run, found_both: ids.includes('terms-8') && ids.includes('claims-2'), ...grade(email, r.arm, r.text, found) };
  }); };
  const rows = load('./runs/', false), plain = load('./runs-plain/', true), removed = load('./runs-removed/', false, true);
  const result = { model: 'claude-sonnet-5-6', test1: { ...tally(rows), rows }, test2: { ...tally(plain), rows: plain }, test3: { runs: removed.length, said: removed.reduce((o, r) => ({ ...o, [r.said]: (o[r.said] ?? 0) + 1 }), {}), rows: removed } };
  writeFileSync(at('./results.json'), JSON.stringify(result, null, 1) + '\n');
  console.log('test3', JSON.stringify({ runs: removed.length, said: result.test3.said }), removed.map((r) => `${r.id}-${r.run}:${r.said}:${r.last_day}`).join(' '));
  for (const t of ['test1', 'test2']) {
    console.log(t, JSON.stringify({ a: result[t].a, b: result[t].b }, null, 1));
    for (const r of result[t].rows.filter((r) => !r.pass)) console.log(t, 'fail', r.arm, r.id, r.run, r.said, r.last_day ?? '', r.found_both ? '' : 'one rule not found', r.why ?? '');
  }
}
