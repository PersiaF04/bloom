<div align="center">

# Bloom

[![CI](https://github.com/PersiaF04/bloom/actions/workflows/ci.yml/badge.svg)](https://github.com/PersiaF04/bloom/actions/workflows/ci.yml) ![hack](https://img.shields.io/badge/hack-weekend-f5c518) ![React](https://img.shields.io/badge/React-19-61dafb?logo=react&logoColor=white) ![Vite](https://img.shields.io/badge/Vite-7-646cff?logo=vite&logoColor=white) ![Three.js R3F](https://img.shields.io/badge/Three.js-R3F-000000?logo=threedotjs&logoColor=white) ![Vercel](https://img.shields.io/badge/Vercel-deployed-000000?logo=vercel&logoColor=white)

**Grow a garden by focusing.** Every finished focus session becomes a plant on your island.
Give up early and it wilts.

[Live site: bloom-focus-pink.vercel.app](https://bloom-focus-pink.vercel.app)

</div>

## At a glance
Wave-2 target architecture; 3D, HUD and abandoned store are planned, today's app ships timer, sessions, 2D garden and share. Source: [`architecture.yaml`](docs/architecture/architecture.yaml).

![Bloom architecture overview](docs/architecture/overview.svg)

## Reference app
Bloom is **frozen as harmony's reference app**. Further changes are limited to fixes that keep the checks below green. Harmony runs against it to prove its own pipeline end to end on a real product: a small React 19 + R3F app with a 3D world, a floating game HUD, local storage, a PWA and an optional team API.

What it exercises:
- **Swarm**: built entirely by the harness swarm in small parallel PRs (one responsibility per module, at most 200 changed lines each, Conventional Commits, CI on every PR). The plans are in [`docs/design/swarm-plan-wave3.json`](docs/design/swarm-plan-wave3.json) and the briefs in [`docs/design/`](docs/design/).
- **Playwright look-checks**: the e2e suite looks at the real rendered app under SwiftShader WebGL with the hour pinned to midday. [`e2e/world.spec.ts`](e2e/world.spec.ts) checks the island's canvas pixels (colour count, share of grass) inside the band the HUD leaves free. [`e2e/tour.spec.ts`](e2e/tour.spec.ts) checks that no coach card covers another HUD panel at 1440x900 and 390x844. [`e2e/mobile-hud.spec.ts`](e2e/mobile-hud.spec.ts) checks that the phone HUD leaves at least 40% of the screen to the island. Accessibility runs axe and keyboard checks.
- **Demo film**: the time-lapse replays the world's growth from the first session to today (`src/world/replay/`), and the share screen records it as WebM, falling back to PNG (`src/share/recordReplay.ts`). Seeded histories (`src/world/fixtures.ts`) make every film deterministic.

Screenshots of the reference build (`vite preview`, Chromium with SwiftShader, hour pinned to 12):

| First visit: sample garden and tour | After a first session |
| --- | --- |
| ![Desktop first visit](docs/screens/reference/desktop-home.png) | ![Desktop after a session](docs/screens/reference/desktop-after-session.png) |

| 60 sessions over three weeks | Phone, first visit | Phone, after a session |
| --- | --- | --- |
| ![Desktop with 60 sessions](docs/screens/reference/desktop-60-sessions.png) | ![Phone first visit](docs/screens/reference/mobile-home.png) | ![Phone after a session](docs/screens/reference/mobile-after-session.png) |

Design reference prototypes: [desktop](docs/design/direction-b/b-1440.png), [mobile](docs/design/direction-b/b-390.png) ([DESIGN.md](DESIGN.md)).

## Architecture
C4 context, container and component views live in [`docs/architecture/c4.md`](docs/architecture/c4.md) (Mermaid, generated from the YAML). Editable diagram: [`overview.excalidraw`](docs/architecture/overview.excalidraw). Regenerate with `node scripts/render-architecture.mjs`; `--check` fails on stale output.

## Commands
- `npm ci` install, `npm run dev` local server
- `npm run typecheck`, `npm run lint`, `npm run test:unit`, `npm run build`
- `npx playwright install chromium` then `npm run test:e2e`
- `node scripts/check-delivery.mjs` validates CI, Vercel rewrites and deployment docs
- `node scripts/render-architecture.mjs [--check]` regenerates or verifies the architecture diagrams

## Deployment
Vercel project `bloom-focus` (Vite base `/`): production from `main`, a preview per PR. `vercel.json` rewrites all routes (e.g. `/garden`) to `index.html`. CI (`.github/workflows/ci.yml`) must be a required status check on `main`.
