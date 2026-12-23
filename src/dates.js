// Date arithmetic for the two published claim windows. Calendar days, UTC, no clock.
const DAY = 86400000;
export const MAX_TRIP = 21;

export const parse = (s) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s ?? '');
  if (!m) return null;
  const t = Date.UTC(+m[1], +m[2] - 1, +m[3]);
  return new Date(t).toISOString().slice(0, 10) === s ? t : null;
};
export const iso = (t) => new Date(t).toISOString().slice(0, 10);
export const add = (t, days) => t + days * DAY;
export const between = (a, b) => Math.round((b - a) / DAY);

const fmt = new Intl.DateTimeFormat('en-CA', { weekday: 'short', month: 'short', day: 'numeric', timeZone: 'UTC' });
export const show = (t) => {
  const p = Object.fromEntries(fmt.formatToParts(t).map((x) => [x.type, x.value.replace('.', '')]));
  return `${p.weekday} ${p.month} ${p.day}`;
};

// Terms of sale: "no later than five (5) days from invoice date" -> invoice + 5.
// Claim guide: "within five days, including the date of delivery" -> delivery + 4.
export function windows(invoice, delivery) {
  const termsLast = add(invoice, 5);
  const guideLast = add(delivery, 4);
  return {
    trip: between(invoice, delivery),
    termsLast,
    guideLast,
    termsLeft: between(delivery, termsLast), // negative: closed before the box landed
    guideLeft: 4,
    apart: between(termsLast, guideLast),
  };
}

export function reportOn(day, w) {
  const terms = day <= w.termsLast;
  const guide = day <= w.guideLast;
  return { terms, guide, agree: terms === guide };
}

export function check({ invoice, delivery, ordered, received, price }) {
  const i = parse(invoice), d = parse(delivery);
  if (i === null || d === null) return 'Add both dates.';
  if (d < i) return 'The box lands on or after the invoice date.';
  if (between(i, d) > MAX_TRIP) return `Trips up to ${MAX_TRIP} days fit on this road.`;
  if (Number.isNaN(ordered)) return 'Add how many units you ordered.';
  if (!Number.isInteger(ordered) || ordered < 1 || ordered > 9999) return 'Units ordered: a whole number from 1 to 9,999.';
  if (Number.isNaN(received)) return 'Add how many units came.';
  if (!Number.isInteger(received) || received < 0) return 'Units that came: a whole number, zero or more.';
  if (received >= ordered) return 'Units that came must be fewer than you ordered.';
  if (Number.isNaN(price)) return 'Add a unit price.';
  if (price <= 0) return 'The unit price has to be above zero.';
  if (price > 1e6) return 'Unit prices up to $1,000,000 fit here.';
  return null;
}
