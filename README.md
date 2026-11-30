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

## Demo
Prototype placeholders, not the shipped app; real screenshots will replace them at these paths. Design reference prototypes: [desktop](docs/design/direction-b/b-1440.png), [mobile](docs/design/direction-b/b-390.png) ([DESIGN.md](DESIGN.md)).

| 2D garden (prototype) | 3D garden (prototype) | Plant growing (prototype) |
| --- | --- | --- |
| ![2D garden prototype](docs/architecture/demo/garden-2d.png) | ![3D garden prototype](docs/architecture/demo/garden-3d.png) | ![Grow prototype](docs/architecture/demo/grow.png) |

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
