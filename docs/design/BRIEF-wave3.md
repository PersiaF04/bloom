# Bloom wave 3: a 3D garden world you build by focusing (product-grade)

Repo: PersiaF04/bloom (public, React 19 + Vite + R3F/drei, Tailwind v4 tokens, Vitest, Playwright). Live:
https://bloom-focus-pink.vercel.app. Read DESIGN.md (direction B: cosy garden-game HUD, Lilita One + Rubik, pond-green
ground, coin-yellow), docs/design/direction-b/, docs/contracts.md and docs/architecture/ first. Wave 2 already ships:
plant3dSpec + stable placement (src/garden3d/spec.ts, placement.ts), instanced chunky plants, grow/sway motion, coin
pins, IslandScene + Garden3D, 2D/3D policy, GardenViewport, StatsBar, SessionLog, WeekGrid, abandoned-attempt store,
PNG compositor, seed tray. Build on those; don't rewrite them without a reason stated in the PR.

Persia (2026-11-30): "a top down ... base-builder like view, with previous growth of previous sessions, it should be
3d through and through ... every app should be product worthy." Ambition is the requirement: no minimal demo.

## The product
Bloom is a focus app where your focus builds a living 3D garden world. Every finished session plants something; the
world grows and changes over weeks. You open it to start a session and to look at what you've built.

## 1. The world (the main screen, 3D through and through)
- **Top-down isometric world camera**, base-builder style (original art, our own look; no assets, names or UI copied
  from any existing game): an angled orthographic/perspective camera looking down on a tiled garden plot that you
  pan (drag / WASD / arrows), zoom (wheel / pinch, clamped) and tap. Smooth damped camera, edge limits, a "home"
  button that frames everything.
- **The plot grows with you**: it starts as a small island of tiles; every N plants (or each new week) unlocks a
  new ring of tiles that rises out of the water with a little animation. The world is the history: sessions are laid
  out in districts by week (newest district nearest the start view), each with a wooden sign showing the week.
- **Every past session is a plant that kept growing**: a plant's size/stage comes from its session length and its
  age (seedling → young → mature over days), deterministic from the session (reuse plant3dSpec + hashId). Abandoned
  sessions are wilted stems. Long streaks add paths, fences and lanterns between plants; a milestone (e.g. 10 hours)
  adds a landmark (a pond, a greenhouse, a windmill) to the plot.
- **Life**: day-night lighting following the real local time, soft shadows, water with gentle waves around the
  plot, drifting clouds, a few ambient creatures (bees near flowers, butterflies, a bird) with simple low-poly
  animation, swaying grass. Cute and chunky, warm palette tuned to the tokens.
- **Tap a plant**: it bounces, a 3D-anchored card shows the task name, date, length and growth stage; the session
  log scrolls to it.
- **Time-lapse**: a scrubber on the HUD replays the world's growth from the first session to today (plants pop in
  with the grow bounce in order). Great for sharing.

## 2. Focusing happens in the world
- Start focusing from the seed tray (15 flower / 25 bush / 50 tree; keep the debug 1-min length behind ?debug):
  the camera glides to an empty tile, a seed drops in, and the sprout grows live with the timer (progress drives
  the plant's growth stage); the HUD shows the countdown and a give-up button. Finishing plays the full bloom with
  the squash-and-stretch bounce and a small particle burst; giving up wilts it in place.
- Leaving the tab keeps time correctly (the existing timer reducer); returning shows the right growth.

## 3. HUD and product polish (direction B)
- Top bar: stat chips (plants, time focused, day streak, level). A simple **level/XP** from focus minutes with a
  level-up toast that unlocks a new species or decoration (a clear, documented table; no currency, no payments).
- Session log as a collapsible side panel; week grid as a panel; settings panel (sound on/off, reduced motion
  override, 2D view, reset garden with confirm, export/import JSON backup).
- **Onboarding**: first visit shows a sample world labelled "Sample garden" and a 3-step coach mark (start a
  session, watch it grow, look around); the first real session replaces the sample.
- **Sound**: soft ambient loop and small UI sounds (planting, bloom, level up), off by default until the first
  interaction, toggle in settings; royalty-free or generated (WebAudio), credited.
- **PWA**: installable (manifest, icons), offline after first load (service worker), works on mobile; touch
  controls (one-finger pan, pinch zoom).
- **Share**: PNG of the world from the home view (reuse the compositor), and the time-lapse as a short WebM if the
  browser supports MediaRecorder on the canvas (fallback: PNG).
- **Performance budget**: 60 fps on a mid laptop with 500 plants (instancing, LOD for distant plants, frustum
  culling, DPR capped at 2), first load under 2.5 s on fast 4G with the 3D chunk lazy-loaded behind a branded
  loading screen; measured in a Playwright perf test and documented.
- **Accessibility**: everything reachable by keyboard (focusable plants via a list mirror, camera keys), screen
  reader text for the world (a summary and the session list), contrast AA, reduced motion freezes ambient motion
  and uses fades; the 2D garden stays as the fallback for no-WebGL and weak devices only.

## Acceptance (the plan must include contracts that prove these)
- e2e "primary": start a debug session from the seed tray, see the sprout grow on the world, finish, a new plant
  stands on a tile, the log and stats update.
- e2e "wow": with a seeded 60-session history, the world shows districts by week, the time-lapse plays from empty
  to full, and the camera pans/zooms/taps a plant to show its card.
- Perf test with 500 plants meets the budget; Lighthouse PWA installable; axe clean; reduced-motion run.
- README and architecture model updated (new boxes: world, camera, progression, audio, PWA), demo screenshots and a
  GIF of the time-lapse from the real app.

## Constraints
Kind stays **hack** in .harness/project.json: no sign-in, no backend, no payments, no analytics. Small PRs
(50-150 authored lines, never over 200; lockfiles and generated assets don't count), each green alone; modules
under 300 lines. Original art only.

## Tone (Persia, 2026-11-30): less feminine, more like the prototype
"Fun and somewhat cute" means a cosy **game**, not a pretty one. Follow the direction-B prototype
(docs/design/direction-b/): pond-green ground, coin-yellow actions, chunky Lilita One, a sturdy game HUD.
- The world reads as a garden **island you build**: trees, bushes, rocks, wood and stone, paths, fences, a
  windmill or greenhouse as landmarks. Flowers are one species among many, never the theme.
- No pink-first palette, no hearts, sparkles, petals drifting across the screen, script type or "dear"/"spell" copy.
  Accents stay coin-yellow and warm greens; the one bloom colour comes from the plant spec.
- Effects are punchy and physical (drop, bounce, dust puff, leaves), not glittery.
- Copy is plain and confident: "Start focusing", "Plant grown", "Level 4: Sunflower unlocked".

## Lo-fi radio and ambient vibe (Persia, 2026-11-30)
Two extra contracts; world-canvas and world-screen mount them.
- **lofi-radio** (`src/audio/lofi/**`, `src/hud/Radio.tsx`): a generative lo-fi player built on the WebAudio
  engine (src/audio/engine.ts): jazzy 7th/9th chord progressions on a soft electric-piano voice, a lazy boom-bap
  beat (kick, snare, swung hats), vinyl crackle and gentle tape wobble, 70-85 BPM; three "stations" (Morning,
  Rainy, Night) with different keys/tempos/textures and a seeded generator so each play differs. HUD control in
  direction B: play/pause, station name, next, volume; remembered in preferences; silent until a user gesture;
  ducks under plant/bloom/level SFX; keeps playing during focus. No samples or third-party audio.
- **ambient-vibe** (`src/world/ambience/**`, `src/audio/ambience.ts`): pollen motes and the odd drifting leaf by
  day, fireflies at dusk/night (instanced points, cheap), soft distance fog and a subtle glow on lanterns and
  fireflies, a warm sky gradient keyed to local time; a quiet nature bed (birdsong by day, crickets at night,
  water lapping) synthesized in WebAudio, under its own toggle. Cosy and grounded: no fairies, sparkles or hearts.
  Reduced motion: particles freeze or hide, sounds unchanged unless sound is off.

## Shared team island (Persia, 2026-11-30)
Bloom's distinctive feature: a team's focus grows one shared island, live.
- **Teams without sign-in:** "Create a team island" returns a short invite code/link (high entropy, e.g. 10
  chars); "Join" takes the code and a display name. Membership is a random member id kept in localStorage.
- **What is shared:** per finished session only `{ memberId, displayName, sessionId, minutes, species, hue, at }`;
  task names stay private unless the member turns on "share task names". Abandoned attempts are not shared.
- **API (Vercel Functions, `api/team/*`):** `POST /api/team` -> `{ code }`; `POST /api/team/:code/join` ->
  `{ memberId }`; `POST /api/team/:code/plants` (append); `GET /api/team/:code/plants?since=<cursor>` -> new plants
  plus members. Storage is behind a `TeamStore` interface (`src/team/store.ts`): an in-memory/test store now, the
  real store (Vercel Blob or Upstash Redis, pending Persia's go-ahead) behind the same interface.
- **World:** a Team toggle switches the island to the team view: each member gets a district with a coloured banner
  and name sign; new teammate plants arrive with the drop-and-bounce and a small HUD toast ("Sam grew a tree, 50
  min"); a member list in the HUD with today's focus minutes. Polls every 10 s while visible (SSE later).
- **Offline:** your plants queue locally and post when back online; your own island keeps working without the team.
- Tone as above: a cosy game, not cutesy.

## Creature behaviour (Persia, 2026-11-30: "the creatures should move")
Make the wildlife feel alive, not orbiting: bees flit flower to flower and hover; butterflies meander, flutter and
land; birds fly in from the edge, land on trees/fences, hop, and take off when the camera nears; a few ground critters
(rabbit, hedgehog, frog) wander paths and hop away when tapped. Chunky low-poly models (not boxes), colours from the
warm palette (no pink). Instanced, poses written in useFrame, capped counts; reduced motion freezes them in place.
