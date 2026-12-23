import test from 'node:test';
import assert from 'node:assert/strict';
import { parse, add, iso, windows, reportOn, check } from '../src/dates.js';
const w = (a, b) => windows(parse(a), parse(b));

test('three day trip: terms close two days before the guide', () => {
  const x = w('2027-01-11', '2027-01-14');
  assert.deepEqual([iso(x.termsLast), iso(x.guideLast), x.apart, x.termsLeft], ['2027-01-16', '2027-01-18', 2, 2]);
});
test('windows match on a one day trip and split on a two day trip', () => {
  assert.equal(w('2027-01-11', '2027-01-12').apart, 0);
  assert.equal(w('2027-01-11', '2027-01-13').apart, 1);
});
test('day five lands in time, day six has already closed', () => {
  assert.equal(w('2027-01-11', '2027-01-16').termsLeft, 0);
  assert.equal(w('2027-01-11', '2027-01-17').termsLeft, -1);
});
test('day seven is on time by the guide and late by the terms', () => {
  const x = w('2027-01-11', '2027-01-14');
  assert.deepEqual(reportOn(add(parse('2027-01-11'), 7), x), { terms: false, guide: true, agree: false });
});
test('leap day, year end and clock changes', () => {
  assert.equal(iso(w('2028-02-26', '2028-02-28').termsLast), '2028-03-02');
  assert.equal(iso(w('2026-12-30', '2027-01-02').guideLast), '2027-01-06');
  assert.equal(w('2027-03-12', '2027-03-16').trip, 4);
});
test('bad input is refused', () => {
  const ok = { invoice: '2027-01-11', delivery: '2027-01-14', ordered: 10, received: 8, price: 1199 };
  assert.equal(check(ok), null);
  for (const bad of [{ delivery: '2027-01-10' }, { invoice: '2027-02-30' }, { delivery: '2027-03-01' }, { received: 10 }, { ordered: 2.5 }, { price: NaN }, { received: NaN }])
    assert.ok(check({ ...ok, ...bad }), JSON.stringify(bad));
});
test('each bad value gets its own message', () => {
  const say = (o) => check({ invoice: '2027-01-11', delivery: '2027-01-14', ordered: 10, received: 8, price: 1199, ...o });
  assert.match(say({ received: NaN }), /how many units came/);
  for (const received of [-1, 2.5]) assert.match(say({ received }), /zero or more/);
  assert.match(say({ received: 10 }), /fewer than you ordered/);
  assert.match(say({ ordered: NaN }), /how many units you ordered/);
  assert.match(say({ price: 1000001 }), /up to \$1,000,000/);
  assert.match(say({ price: 0 }), /above zero/);
  assert.equal(say({ ordered: 9999, received: 0, price: 999999.99 }), null);
});
