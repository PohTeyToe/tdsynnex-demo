// Packs the recorded runs for the page. Usage: node eval/page-data.js
import { readFileSync, writeFileSync } from 'node:fs';
import { emails, grade, read } from './score.js';
import { retrieve } from './retrieve.js';

const at = (p) => new URL(p, import.meta.url);
export function build() {
  // The two totals on the opening screen: arm A on the split emails, terms passage removed and present.
  const split = emails.filter((e) => e.kind === 'split'), text = (dir, id, n) => JSON.parse(readFileSync(at(`./${dir}/${id}-a-${n}.json`), 'utf8')).text;
  const total = (dir, want) => split.flatMap((e) => [1, 2, 3].map((n) => grade(e, 'a', text(dir, e.id, n)).said)).filter((x) => x === want).length;
  const opening = { runs: split.length * 3, one: total('runs-removed', 'yes'), two: total('runs', 'person') };
  return JSON.stringify({ opening, emails: emails.map((e) => {
    const out = { id: e.id, kind: e.kind, body: e.body, today: e.today, invoice: e.invoice ?? null, delivery: e.delivery ?? null, units: e.units ?? null, runs: {} };
    for (const [search, dir] of [['both', 'runs'], ['plain', 'runs-plain']]) {
      const found = retrieve(e.body, { plain: search === 'plain' }), ids = found.map((p) => p.id);
      out.runs[search] = { terms: ids.includes('terms-8'), guide: ids.includes('claims-2') };
      for (const arm of ['a', 'b']) out.runs[search][arm] = [1, 2, 3].map((n) => {
        const { text } = JSON.parse(readFileSync(at(`./${dir}/${e.id}-${arm}-${n}.json`), 'utf8'));
        const g = grade(e, arm, text, found);
        return { said: g.said, ok: g.pass_on_reading, last: g.last_day, model: g.model_said, reply: read(text)?.reply ?? text };
      });
    }
    return out;
  }) }) + '\n';
}
if (process.argv[1]?.endsWith('page-data.js')) writeFileSync(at('../src/recorded.json'), build());
