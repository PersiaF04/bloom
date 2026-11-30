# Bloom wave 2: README standard, architecture model, and the 3D garden

Repo: PersiaF04/bloom (Vite + React 19 + Tailwind 4, TypeScript, Vitest, Playwright). Live: https://bloom-focus-pink.vercel.app
(production from main; a preview per PR). Read BRIEF.md, AGENTS.md, CLAUDE.md and docs/decisions.md first.

Rules for every task: small PRs (50-150 changed lines, never over 200; tests count, lockfiles and generated files don't),
each green on its own; keep the 2D garden working; keep the README standard and architecture model up to date in the
same PR as any new box or arrow (add to them, never replace them with a plain README).

## Part A: README standard and architecture model (do first, they are cheap and other parts update them)
1. `docs/architecture/architecture.yaml`: the app's model (people, the web app, its components: timer, session store
   in localStorage, 2D garden, the new 3D garden, share/export; Vercel hosting; CI), and C4 views (context, container,
   component) rendered as Mermaid in `docs/architecture/c4.md`.
2. Excalidraw overview: `docs/architecture/overview.excalidraw` and a rendered `docs/architecture/overview.svg`
   (generate from architecture.yaml with a small script in scripts/, committed with its output).
3. README: a centred badge row (CI status for `.github/workflows/ci.yml`, a "hack" badge, stack badges: React, Vite,
   Three.js/R3F, Vercel), an "At a glance" section showing overview.svg, the idea in two lines, the live link, a
   Demo section (a GIF or screenshots from Playwright of a session growing a plant, 2D and 3D), the C4 views, and the
   existing Commands/Deployment sections.

Acceptance: README renders the badge row and overview.svg on GitHub; architecture.yaml parses (a unit test loads it
and checks every view references known elements); `node scripts/check-delivery.mjs` still passes.

## Part B: the 3D garden (issue #3, closes it)
A low-poly island with React Three Fiber + @react-three/drei where every finished focus session is a procedurally grown
plant: species, height and colour from session length and time of day (a pure, unit-tested function from session to
plant spec, deterministic per session id). Orbit controls with limits, gentle sway, time-of-day lighting, and a 3D grow
animation when a session finishes. Share exports the canvas to PNG (preserveDrawingBuffer or toDataURL on demand).
- Fallback: keep the existing 2D garden when `prefers-reduced-motion`, no WebGL, or a low-end device
  (hardwareConcurrency <= 2 or deviceMemory <= 2); a visible toggle 2D/3D, remembered in localStorage.
- Performance: instanced meshes per species, DPR capped at 2 (`dpr={[1, 2]}`), lazy-load the 3D bundle (React.lazy)
  so the first screen and the timer stay fast; frames under 16 ms on a mid laptop.
- e2e (Playwright, chromium): the 3D canvas renders; a finished session (use a test hook or a short-duration debug
  query param) adds a plant; with WebGL disabled the 2D fallback shows; axe has no serious violations.
Split it into stacked-safe parts, for example: plant-spec function + tests; island scene + lazy load + toggle +
fallback; instanced plants + grow animation; share PNG; e2e.

## Part C: quality pass on the live site (after A and B merge)
- The 10-second test (docs or hack playbook: a fresh visitor understands what Bloom is and how to start in 10 s):
  first screen states the action and the start button is the obvious primary action.
- Slop check: no violet gradients, no emoji icons, no default-font look, no hero + 3 cards; contrast AA; reduced
  motion respected; mobile reflow at 375 px. Fix what fails in small PRs.

## Wow moment
Finishing a session makes a new plant grow on the 3D island in front of you; Share gives a PNG of your garden.

## Out of scope
Sign-in, a backend, payments, analytics.

## Art direction (Persia picked it, 2026-11-30): B, the garden-game HUD. Fun and somewhat cute.
Concept: the page behaves like a cosy farming-game HUD because Bloom turns minutes of focus into something you
collect. Signature: a fixed isometric low-poly island with a numbered pin on every plant, wired to a session log
beside it; the timer is a seed tray of three packets (15 flower, 25 bush, 50 tree) under the island, like a game's
action bar, with one big "Start focusing" button. Stat chips in the top bar (plants, time focused, day streak),
computed from the user's real sessions (a clearly labelled sample garden until the first session). Second section:
a week grid (day x time of day). Abandoned session = wilted stem. Finishing drops a plant with a squash-and-stretch
bounce; reduced motion stops sway, water, grow.

The working prototype is in C:\Users\persi\OneDrive\bloom-review\handoff\ (direction-b.html, direction-b-island.js,
screenshots b-1440.png and b-390.png). The FIRST contract copies them into the repo under docs/design/direction-b/
and writes DESIGN.md at the root (concept, tokens, references linear-2026, pudding-2019, robinhood-2018, states,
requirements list) so every later worker, including cloud ones, reads it from the repo. Port it to React + R3F; don't
ship the prototype's three.js r128 CDN script.

Tokens (Tailwind v4 @theme, clear the defaults): ground oklch(0.4 0.075 170); panel oklch(0.97 0.02 120);
ink oklch(0.25 0.04 170); ink-on-ground oklch(0.97 0.02 120); rule oklch(0.86 0.03 150); coin (button, pins)
oklch(0.87 0.16 92), pressed oklch(0.72 0.15 80), on-coin oklch(0.24 0.05 70); focus ring oklch(0.92 0.17 105).
Radii 8/16/24. Easing out cubic-bezier(0.05,0.7,0.1,1), bounce cubic-bezier(0.34,1.56,0.64,1). Type: Lilita One
(display) + Rubik 400/500/600 (text), self-hosted or Google Fonts, both OFL.

Fix what the blind judge flagged: it must not read as a dashboard (fewer, bigger log rows, the island dominant, the log
collapsible on narrow screens); the island needs its own look (warmer greens tuned to the pond-green ground, a
grounding base/shadow, chunkier rounded plants), not a stock low-poly render.

Remove everything from the old look: emoji icons, Satisfy/Playfair/Lora, cream card, sparkles, "spell"/"dear" copy.
Keep the lo-fi radio only if it fits the HUD as a small control; otherwise drop it and say so in the PR.
Mobile (390 px): island first, the seed tray as a sticky bottom bar, the log below.
Part C's checks run against this direction; the slop-check gate is
`node C:\Users\persi\.claude\skills\web-design\scripts\slop-check.mjs <url>` (local workers only).
