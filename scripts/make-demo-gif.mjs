// Encodes the canvas frames captured by e2e/world-demo.spec.ts into docs/architecture/demo/timelapse.gif.
// Prerequisite: ffmpeg on PATH (external GIF encoder). Run the spec first, then: node scripts/make-demo-gif.mjs
import { execFileSync } from 'node:child_process';
import { readdirSync, statSync, writeFileSync } from 'node:fs';
import process from 'node:process';

const frames = 'test-results/demo-frames';
const out = 'docs/architecture/demo/timelapse.gif';
const files = readdirSync(frames).filter((f) => /^frame-\d+\.png$/.test(f));
if (files.length < 2) { console.error(`FAILED: ${files.length} frames in ${frames}; run e2e/world-demo.spec.ts first`); process.exit(1); }
try { execFileSync('ffmpeg', ['-version'], { stdio: 'ignore' }); }
catch { console.error('FAILED: ffmpeg is required to encode the GIF (install it and retry)'); process.exit(1); }
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', '6', '-i', `${frames}/frame-%03d.png`,
  '-vf', 'scale=720:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=128[p];[b][p]paletteuse', '-loop', '0', out]);
const bytes = statSync(out).size;
console.log(`frames=${files.length} gif=${out} bytes=${bytes}`);
writeFileSync('docs/architecture/demo/INDEX.md', `# Demo evidence

Generated from the real built app (60 seeded sessions, fixed clock). Reproduce:

\`\`\`
npx playwright install --with-deps chromium
npm run test:e2e -- e2e/world-demo.spec.ts   # screenshots + canvas frames
node scripts/make-demo-gif.mjs               # needs ffmpeg
\`\`\`

| Artifact | File |
| --- | --- |
| Desktop world | ![desktop](world-desktop.png) |
| Zoomed | ![zoomed](world-zoomed.png) |
| Mobile | ![mobile](world-mobile.png) |
| Time-lapse (${files.length} canvas frames) | ![timelapse](timelapse.gif) |

Related gates: \`e2e/primary\`, \`e2e/wow\` traces, performance, accessibility and Lighthouse specs under \`e2e/\`.
`);
