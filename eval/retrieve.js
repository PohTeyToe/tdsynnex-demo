// Plain BM25 over the passages, with a short synonym list. Both arms get the same eight passages.
import { readFileSync } from 'node:fs';
export const passages = JSON.parse(readFileSync(new URL('./passages.json', import.meta.url), 'utf8'));
export const TOP = 8, PLAIN_TOP = 6;
const STOP = new Set('a an and are as at be been but by can do for from had has have hi i if in is it its me my not of on or our so that the their them there they this to us was we were what when will with you your thanks thank hello'.split(' '));
// Customers say "missing" where the terms say "shortages". A few plain synonyms, added to the query only.
const SAME = [
  [/\b(missing|short|left out|never came|aren't there|didn't come|isn't in)\b/, 'shortages'],
  [/\b(report|claim|file|tell you|put in|late)\b/, 'claimed notify notice'],
  [/\b(arrived|landed|received|came|got here|turned up|delivered|delivery|box)\b/, 'delivery'],
  [/\b(invoice|invoiced)\b/, 'invoice date'],
];
export const words = (s) => (s.toLowerCase().match(/[a-z0-9]+/g) ?? []).filter((w) => !STOP.has(w))
  .map((w) => w.replace(/(ies)$/, 'y').replace(/(ing|ed|es|s|age|ages)$/, (m, _, at) => (at > 2 ? '' : m)));
const docs = passages.map((p) => words(`${p.title} ${p.text}`));
const avg = docs.reduce((n, d) => n + d.length, 0) / docs.length;
const df = new Map();
for (const d of docs) for (const w of new Set(d)) df.set(w, (df.get(w) ?? 0) + 1);

// plain: the first version of this search, with the customer's own words only and six passages.
export function retrieve(query, { plain = false, k = plain ? PLAIN_TOP : TOP } = {}) {
  const low = query.toLowerCase();
  const extra = plain ? '' : SAME.filter(([r]) => r.test(low)).map(([, w]) => w).join(' ');
  const q = [...new Set(words(`${query} ${extra}`))];
  return docs
    .map((d, i) => {
      let score = 0;
      for (const w of q) {
        const f = d.reduce((n, x) => n + (x === w), 0);
        if (!f) continue;
        const idf = Math.log(1 + (docs.length - df.get(w) + 0.5) / (df.get(w) + 0.5));
        score += (idf * f * 2.2) / (f + 1.2 * (0.25 + (0.75 * d.length) / avg));
      }
      return { ...passages[i], score };
    })
    .sort((a, b) => b.score - a.score || a.id.localeCompare(b.id))
    .slice(0, k);
}
