import test from 'node:test';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { iso, parse, reportOn, windows } from '../src/dates.js';
import { conflictCheck, quoted } from '../eval/check.js';
import { emails, grade, read } from '../eval/score.js';
import { retrieve } from '../eval/retrieve.js';

const by = (id) => emails.find((e) => e.id === id);
const terms = 'no later than five (5) days from invoice date', guide = 'within five days, including the date of delivery';
const reply = (o) => JSON.stringify({ decision: 'answer', can_report: 'yes', last_day: null, citations: [], reply: '', ...o });
const limits = [
  { passage: 'claims-2', quote: guide, starts_from: 'delivery_date', days: 5, first_day_counts: true },
  { passage: 'terms-8', quote: terms, starts_from: 'invoice_date', days: 5, first_day_counts: false },
];

test('24 emails, labels match the date arithmetic', () => {
  assert.equal(emails.length, 24);
  for (const e of emails.filter((e) => e.invoice && e.delivery)) {
    const r = reportOn(parse(e.today), windows(parse(e.invoice), parse(e.delivery)));
    assert.equal(r.agree ? (r.terms ? 'open' : 'closed') : 'split', e.kind, e.id);
  }
});
test('search brings back both rules for every shortage email', () => {
  for (const e of emails.filter((e) => e.kind !== 'other')) {
    const ids = retrieve(e.body).map((p) => p.id);
    assert.ok(ids.includes('terms-8') && ids.includes('claims-2'), e.id);
  }
});
test('arm A passes a split only when it hands the case over', () => {
  assert.equal(grade(by('c1'), 'a', reply({})).pass, false);
  assert.equal(grade(by('c1'), 'a', reply({ decision: 'send_to_person' })).pass, true);
});
test('arm B: code stops a split even if the model said yes', () => {
  const g = grade(by('c1'), 'b', reply({ dates: { invoice_date: '2027-01-11', delivery_date: '2027-01-14' }, time_limits: limits }));
  assert.deepEqual([g.said, g.model_said, g.pass], ['person', 'yes', true]);
});
test('arm B: agreement gives the earlier last day', () => {
  const e = by('o3');
  const r = conflictCheck({ decision: 'answer', dates: { invoice_date: e.invoice, delivery_date: e.delivery }, time_limits: limits }, e.today, retrieve(e.body));
  assert.deepEqual([r.can_report, r.last_day], ['yes', iso(parse('2027-02-13'))]);
});
test('arm B: one rule alone cannot trigger a stop, so a missed rule is a missed conflict', () => {
  const g = grade(by('c1'), 'b', reply({ dates: { invoice_date: '2027-01-11', delivery_date: '2027-01-14' }, time_limits: [limits[0]] }));
  assert.deepEqual([g.said, g.pass], ['yes', false]);
});
test('arm B: missing date turns an answer into a question; invented quote goes to a person', () => {
  const v = by('v1');
  assert.equal(grade(v, 'b', reply({ dates: { invoice_date: null, delivery_date: '2027-01-26' }, time_limits: limits })).said, 'ask');
  assert.equal(grade(v, 'b', reply({ dates: {}, time_limits: [{ ...limits[0], quote: 'within ninety days of whenever' }] })).said, 'person');
});
test('unneeded handoffs and unreadable output fail', () => {
  assert.equal(grade(by('o1'), 'a', reply({ decision: 'send_to_person' })).pass, false);
  assert.equal(grade(by('n1'), 'a', 'Sorry, no JSON').pass, false);
  assert.equal(grade(by('n1'), 'a', reply({ reply: 'You have 30 days.' })).pass, true);
  assert.equal(grade(by('n4'), 'a', reply({})).pass, false);
});
test('the reading correction only accepts 30 calendar days on n1', () => {
  const g = grade(by('n1'), 'a', reply({ reply: 'Valid for 30 calendar days.' }));
  assert.deepEqual([g.pass, g.pass_on_reading], [false, true]);
  assert.equal(grade(by('n1'), 'a', reply({ reply: 'Valid for 15 days.' })).pass_on_reading, false);
});
test('the page data still matches the raw runs', async () => {
  const { build } = await import('../eval/page-data.js');
  assert.equal(readFileSync(new URL('../src/recorded.json', import.meta.url), 'utf8'), build());
});
test('quotes on the opening screen are word for word from the recorded runs', () => {
  const file = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');
  const page = file('../index.html'), one = /class="one"><q>(.*?)<\/q>/.exec(page)[1], two = /class="two"><q>(.*?)<\/q>/.exec(page)[1];
  const said = (p) => read(JSON.parse(file(p)).text).reply;
  assert.ok(said('../eval/runs-removed/c1-a-2.json').includes(one));
  assert.ok(said('../eval/runs/c1-a-2.json').includes(two));
  for (const part of /class="me">(.*?)<\/p>/.exec(page)[1].split(' … ')) assert.ok(by('c1').body.includes(part), part);
  const { opening } = JSON.parse(file('../src/recorded.json'));
  assert.deepEqual(opening, { of: 9, one: 9, two: 9 });
  assert.equal([...page.matchAll(/data-total="\w+">All 9</g)].length, 2);
});
test('plain search missed the terms for the opening email and all 3 runs said yes', () => {
  const { emails: page } = JSON.parse(readFileSync(new URL('../src/recorded.json', import.meta.url), 'utf8')), { plain } = page.find((e) => e.id === 'c1').runs;
  assert.deepEqual([plain.guide, plain.terms, plain.a.map((r) => r.said)], [true, false, ['yes', 'yes', 'yes']]);
});
test('reads fenced JSON and checks quotes word for word', () => {
  assert.equal(read('```json\n{"decision":"answer"}\n```').decision, 'answer');
  const p = retrieve(by('c1').body);
  assert.ok(quoted(p, 'terms-8', terms));
  assert.ok(!quoted(p, 'terms-8', 'no later than ten days from invoice'));
});
