import { readFileSync } from 'node:fs';
import process from 'node:process';

const read = (p) => readFileSync(p, 'utf8');
const errors = [];
const need = (ok, msg) => { if (!ok) errors.push(msg); };

const ci = read('.github/workflows/ci.yml');
need(/runs-on:\s*ubuntu-latest/.test(ci), 'ci: ubuntu-latest');
need(/pull_request:/.test(ci) && /branches:\s*\[main\]/.test(ci), 'ci: PR and main triggers');
const cmds = ['npm ci', 'npm run typecheck', 'npm run lint', 'npm run test:unit', 'npm run build',
  'npx playwright install --with-deps chromium', 'npm run test:e2e'];
let last = -1;
for (const c of cmds) {
  const i = ci.indexOf(`run: ${c}\n`);
  need(i > last, `ci: missing or misordered "${c}"`);
  last = i;
}
need(/upload-artifact/.test(ci) && /failure\(\)/.test(ci), 'ci: failure artifacts');
need(!/pass-with-no-tests|--if-present/.test(ci), 'ci: no skipped tests');

const v = JSON.parse(read('vercel.json'));
need(v.name === 'bloom-focus', 'vercel: name bloom-focus');
need(v.rewrites?.some((r) => r.source === '/(.*)' && r.destination === '/index.html'), 'vercel: SPA rewrite');
need(/base:\s*'\/'/.test(read('vite.config.ts')), "vite: base '/'");

for (const f of ['BRIEF.md', 'docs/decisions.md']) {
  const t = read(f);
  need(!/github pages|github\.io|gh-pages/i.test(t), `${f}: obsolete GitHub Pages reference`);
  need(/vercel/i.test(t), `${f}: mentions Vercel`);
}
need(/npm run test:e2e/.test(read('README.md')), 'README: commands');

if (errors.length) { process.stderr.write(errors.join('\n') + '\n'); process.exit(1); }
process.stdout.write('delivery check passed\n');
