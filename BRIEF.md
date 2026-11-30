# Bloom: grow a garden by focusing

**Kind:** hack. **Time box:** 45 minutes of swarm build.

## The idea
A focus timer where every finished focus session grows a plant in your own garden. Abandon a session and the seedling wilts. The garden lives in the browser and can be shared as an image.

## Users and the moment
Students and remote workers who want a gentle, beautiful nudge to focus, opening it at the start of a work block.

## Primary action (one per screen)
**"Start focusing"**: pick a length (15 / 25 / 50 min; default 25), the timer runs with a calm progress ring, and a seedling sprouts in the pot as time passes. Finishing plants it in the garden with a short celebratory grow animation; giving up (with a confirm) wilts the seedling.

## Wow moment
**"Share my garden"**: renders the whole garden (each plant a different, procedurally varied species based on the session length and time of day) as a PNG card with the total focus time, downloadable and copyable to the clipboard.

## Screens
1. **Focus** (landing): the pot, the length picker, one big "Start focusing" button. Seeded with a small sample garden visible below so the first screen is never empty.
2. **Garden**: a grid/meadow of plants, each with a tooltip (date, length); stats strip: sessions, total focus time, current streak in days.
3. **Share**: the PNG preview and Download / Copy buttons.
Plus a designed 404 and a "storage unavailable" error state.

## Stack (decided at kickoff; see docs/decisions.md)
Vite + React + TypeScript, Tailwind v4 with custom tokens (no default palette), owned shadcn-style components restyled, Motion for transitions (with reduced-motion fallbacks), localStorage behind a small storage module, html-to-image or canvas for the PNG. Deployed on Vercel (project `bloom-focus`): production from main, a preview URL for every PR; Vite base path `/`.

## Acceptance checks
- Vitest unit tests: storage (save/load/corrupt data), timer state machine (start, tick, finish, abandon), plant generation (deterministic from a seed).
- Playwright e2e (real tests, never zero): start a 1-minute debug session (`?debug=1` makes minutes seconds), let it finish, a plant appears in the garden and survives a reload; abandon a session and it wilts; Share produces a PNG download.
- CI on ubuntu-latest: typecheck, lint, unit, build, Playwright; required on main.
- WCAG 2.2 AA, visible focus, keyboard-operable timer, reduced motion respected.
- First-run: lands on Focus with a sample garden; one obvious button; no tour.
