# Bloom design: direction B, the garden-game HUD

Every later contract reads this file. Prototype and screenshots: `docs/design/direction-b/` (reference only; never import
its three.js r128 CDN script).

## Concept
The page behaves like a cosy farming-game HUD because Bloom turns minutes of focus into something you collect. Signature: a
fixed isometric low-poly island with a numbered pin on every plant, wired to a session log beside it; the timer is a seed
tray of three packets (15 flower, 25 bush, 50 tree) under the island, with one big "Start focusing" button.

## Tokens (Tailwind v4 `@theme`, clear the defaults)
| Token | Value |
| --- | --- |
| ground | oklch(0.4 0.075 170) |
| panel | oklch(0.97 0.02 120) |
| ink | oklch(0.25 0.04 170) |
| ink-on-ground | oklch(0.97 0.02 120) |
| rule | oklch(0.86 0.03 150) |
| coin (button, pins) | oklch(0.87 0.16 92); pressed oklch(0.72 0.15 80); on-coin oklch(0.24 0.05 70) |
| focus ring | oklch(0.92 0.17 105) |
| radii | 8 / 16 / 24 px |
| ease-out | cubic-bezier(0.05, 0.7, 0.1, 1) |
| ease-bounce | cubic-bezier(0.34, 1.56, 0.64, 1) |

## Fonts (both SIL OFL, self-hosted or Google Fonts)
Lilita One (display), Rubik 400/500/600 (text).

## References
- linear-2026: restraint, tight type, one accent.
- pudding-2019: the data is the picture; every number is counted from real sessions.
- robinhood-2018: big friendly stat chips and one unmistakable primary action.

## Layout
- Desktop (1440): top bar with brand and stat chips (plants, time focused, day streak); board 8fr/4fr: island dominant,
  session log beside it; seed tray under the island; second section is a week grid (day x time of day).
- Mobile (390): island first, seed tray as a sticky bottom bar, log below and collapsible. Reflow at 375 px, no horizontal scroll.
- Not a dashboard: fewer, bigger log rows; the island dominates.

## States
- Empty: a clearly labelled sample garden until the first real session; sample data never saved or counted.
- Running: tray swaps to a live status (`role=status`) with a give-up action.
- Abandoned: a wilted stem (pin greyed), stored apart from sessions.
- Finished: the plant drops with a squash-and-stretch bounce; reduced motion stops sway, water and grow.
- Error: storage unavailable/quota/corrupt shows plain copy and keeps the timer usable.
- Fallback: 2D garden for reduced motion, no WebGL, hardwareConcurrency <= 2 or deviceMemory <= 2; visible 2D/3D toggle remembered in localStorage.

## Requirements
1. Keep BRIEF-wave2.md scope; the 2D garden keeps working.
2. Island: warm greens tuned to the ground, grounding base and shadow, chunky rounded plants; instanced meshes per species; `dpr={[1, 2]}`; lazy-loaded 3D bundle.
3. Plant spec is a pure function of session (deterministic per id); orbit controls with limits; time-of-day lighting.
4. Share exports the canvas to PNG.
5. Remove emoji icons, Satisfy/Playfair/Lora, cream card, sparkles, "spell"/"dear" copy; lo-fi radio only if it fits as a small control.
6. One primary action per screen; contrast AA; visible focus; axe has no serious violations.
7. Modules under 300 lines; Conventional Commits; PRs 50-150 authored lines.
