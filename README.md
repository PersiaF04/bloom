# Bloom

Grow a garden by focusing. Built by an agent swarm from BRIEF.md.

## Commands
- `npm ci` install, `npm run dev` local server
- `npm run typecheck`, `npm run lint`, `npm run test:unit`, `npm run build`
- `npx playwright install chromium` then `npm run test:e2e`
- `node scripts/check-delivery.mjs` validates CI, Vercel rewrites and deployment docs

## Deployment
Vercel project `bloom-focus` (Vite base `/`): production from `main`, a preview per PR. `vercel.json` rewrites all routes (e.g. `/garden`) to `index.html`. CI (`.github/workflows/ci.yml`) must be a required status check on `main`.
