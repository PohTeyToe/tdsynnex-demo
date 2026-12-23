// Runs every email three times per arm through the Claude Code CLI, four at a time.
// Usage: node eval/run.js [plain|removed]   "plain" is test 2, "removed" is test 3. Finished runs are kept, so it can be stopped and restarted.
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { message, system } from './prompt.js';
import { retrieve } from './retrieve.js';

const MODEL = 'claude-sonnet-5-6', RUNS = 3, AT_ONCE = 4;
const at = (p) => new URL(p, import.meta.url);
const emails = JSON.parse(readFileSync(at('./emails.json'), 'utf8'));
const plain = process.argv[2] === 'plain', removed = process.argv[2] === 'removed';
const dir = plain ? './runs-plain/' : removed ? './runs-removed/' : './runs/';
const search = (body) => retrieve(body, { plain }).filter((p) => !removed || p.id !== 'terms-8');
mkdirSync(at(dir), { recursive: true });
const cwd = mkdtempSync(join(tmpdir(), 'five-days-')); // empty folder: no project files in reach

function ask(arm, prompt) {
  return new Promise((done, fail) => {
    const p = spawn('claude', ['-p', '--model', MODEL, '--system-prompt', system[arm], '--tools', '', '--setting-sources', '', '--strict-mcp-config', '--disable-slash-commands', '--no-session-persistence', '--output-format', 'json'], { cwd, windowsHide: true });
    let out = '', err = '';
    p.stdout.on('data', (d) => (out += d)); p.stderr.on('data', (d) => (err += d));
    p.on('error', fail);
    p.on('close', (code) => {
      try {
        const r = JSON.parse(out);
        if (code || r.is_error) throw new Error(r.result);
        // Keep the model's words exactly. Leave out session and account details.
        done({ models: Object.keys(r.modelUsage ?? {}), seconds: Math.round(r.duration_ms / 100) / 10, text: r.result });
      } catch (e) { fail(new Error(`exit ${code} ${String(e.message).slice(0, 200)} ${err.slice(0, 200)}`)); }
    });
    p.stdin.end(prompt);
  });
}

if (process.argv[2] === 'smoke') {
  const e = { today: '2027-01-15', body: 'What are your phone hours in Canada?' };
  for (const arm of ['a', 'b']) console.log(arm, JSON.stringify(await ask(arm, message(e, retrieve(e.body))), null, 1));
} else {
  const jobs = [];
  for (let run = 1; run <= RUNS; run++) for (const e of emails) for (const arm of ['a', 'b']) {
    if (removed && (e.kind !== 'split' || arm === 'b')) continue;
    const file = at(`${dir}${e.id}-${arm}-${run}.json`);
    if (!existsSync(file)) jobs.push({ e, arm, run, file });
  }
  let failed = 0;
  const total = jobs.length;
  await Promise.all(Array.from({ length: AT_ONCE }, async () => {
    for (let j; (j = jobs.shift()); ) {
      try {
        const r = await ask(j.arm, message(j.e, search(j.e.body)));
        writeFileSync(j.file, JSON.stringify({ email: j.e.id, arm: j.arm, run: j.run, ...r }, null, 1) + '\n');
      } catch (err) { failed++; console.log(`${j.e.id}-${j.arm}-${j.run} CLI error: ${err.message}`); }
    }
  }));
  console.log(`${total - failed} of ${total} runs saved`);
}
rmSync(cwd, { recursive: true, force: true });
