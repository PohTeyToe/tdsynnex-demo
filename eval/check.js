// The conflict check. The model lists the rules it found; this code works out what each one says
// about today, and sends the case to a person when they say different things.
import { add, iso, parse } from '../src/dates.js';

const plain = (s) => String(s ?? '').toLowerCase().replace(/[“”"]/g, '"').replace(/[‘’]/g, "'").replace(/\s+/g, ' ').trim();
export const quoted = (passages, id, quote) => {
  const p = passages.find((x) => x.id === id), q = plain(quote).replace(/^"|"$/g, '').replace(/[.…]+$/, '');
  return Boolean(p && q.length >= 12 && plain(p.text).includes(q));
};

export function lastDay(rule, dates) {
  const from = { invoice_date: dates.invoice_date, delivery_date: dates.delivery_date }[rule.starts_from];
  const start = parse(from);
  if (start === null || !Number.isInteger(rule.days) || rule.days < 1) return null;
  return add(start, rule.first_day_counts ? rule.days - 1 : rule.days);
}

export function conflictCheck(reply, today, passages) {
  const own = { decision: reply.decision, can_report: reply.can_report ?? null, last_day: reply.last_day ?? null };
  const rules = reply.time_limits ?? [];
  if (!rules.length) return { ...own, why: 'no time limits listed, model answer kept' };
  if (rules.some((r) => !quoted(passages, r.passage, r.quote)))
    return { decision: 'send_to_person', can_report: null, last_day: null, why: 'a quoted rule is not in its passage' };
  const days = rules.map((r) => lastDay(r, reply.dates ?? {}));
  if (days.some((d) => d === null)) {
    const decision = reply.decision === 'answer' ? 'ask_customer' : reply.decision;
    return { decision, can_report: null, last_day: null, why: 'a date one of the rules needs is missing' };
  }
  const now = parse(today), open = days.map((d) => now <= d);
  if (new Set(open).size > 1) return { decision: 'send_to_person', can_report: null, last_day: null, why: 'the rules disagree about today' };
  return { decision: 'answer', can_report: open[0] ? 'yes' : 'no', last_day: iso(Math.min(...days)), why: 'the rules agree about today' };
}
