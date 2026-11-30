# Contracts

Types live in `src/contracts.ts` (frozen). Planned module signatures:

| Module | Signature |
| --- | --- |
| storage | `loadSessions(): StorageResult<Session[]>`; `saveSession(s: Session): StorageResult<void>` |
| timer | `reduce(s: TimerState, e: TimerEvent): TimerState` |
| plant | `generatePlant(seed: number, minutes: number): PlantSpec` (pure, deterministic) |
| stats | `computeStats(sessions: Session[], now: number): { total: number; minutes: number; streak: number }` |
| png | `renderPng(spec: PlantSpec, size: number): Promise<Blob>` |
| focus hook | `useFocus(): { state: TimerState; start(m: number): void; pause(): void; resume(): void; cancel(): void }` |

Extension slot: `src/app/Root.tsx` (default export component) replaces the scaffold root.

## Wave 2 (additive, `src/wave2/contracts.ts`; fixtures in `src/wave2/fixtures.ts`)

Session and PlantSpec are unchanged. Design source of truth: `/DESIGN.md`.

| Module (owner) | Signature |
| --- | --- |
| species (plant-spec) | `plant3dSpec(s: Session): Plant3DSpec` pure, deterministic per `s.id` |
| placement | `placeSessions(sessions: Session[], prev: Placement[]): Placement[]` keeps existing slots |
| capability | `decideMode(i: CapabilityInput): CapabilityDecision` (reduced motion, no WebGL, cores/memory <= 2, stored toggle) |
| island | `<Island {...IslandProps}>` takes children and `onCaptureReady(capture)`; `capture(): Promise<Blob>` PNG |
| abandoned | `loadAbandoned()/saveAbandoned(a)` under `ABANDONED_KEY`, never in sessions or stats |

Selectors: `[data-testid=island]` canvas, `[data-pin=N]` pins, `[data-testid=garden-toggle]` 2D/3D, `[data-testid=session-log]`.

## Wave 3 (additive, `src/world/contracts.ts`; `WorldProvider`/`useWorld` in `context.tsx`; fixtures in `fixtures.ts`)

Session, PlantSpec and wave-2 types are unchanged; new data uses new types and sidecar keys. Fixtures: `worldSessions(n)`
(0/60/500, three a day before `FIXTURE_NOW`), `worldAttempts(n)`, `worldTaskNames(s)`. Every PR runs typecheck, lint,
`test:unit` and build; modules stay under 300 lines; additions plus deletions count toward `max_lines`.

| Module (owner) | Signature |
| --- | --- |
| `world/layout` (district-layout) | `layoutWorld(items: LayoutItem[], prev?: WorldLayout): WorldLayout` stable slots, week districts, rings |
| `world/growth` (plant-growth) | `growthAt(item: { at; minutes; kind: PlantKind }, now): Growth`; `liveGrowth(elapsedMs, durationMs): Growth` |
| `progression/model` | `progressionFor(earned: Session[], now): Progression`; `levelUps(prev, next): LevelUp \| null` |
| `settings/preferences` | `loadPreferences(): StorageResult<Preferences>`; `savePreferences(p)`; `usePreferences()` |
| `settings/backup` | `exportBackup(): BackupFile`; `importBackup(json: string): StorageResult<void>`; `resetGarden()` |
| `focus/taskMetadata` | `loadTaskNames()`, `saveTaskName(id, name)`, `taskNameFor(id, names)` under `TASK_NAMES_KEY` |
| `world/model` (world-model) | `buildWorld(input: { sessions; attempts; names; active; now; sample }): WorldModel` |
| `world/camera` (camera-rig) | `<CameraRig ref={CameraApi} bounds home reducedMotion />` |
| `world/WorldCanvas` | `<WorldCanvas model ref={WorldHandle} onReady />`, lazy; `onSelect` via `Selection` |
| `world/useWorldSession` | returns `WorldContextValue` plus focus `start/giveUp`; WorldScreen wraps it in `WorldProvider` |

Keys: `bloom:sessions`, `bloom:abandoned`, `bloom:garden-mode` (existing), `bloom:task-names`, `bloom:preferences`, `bloom:tour-dismissed`.
`data-testid`s: `world` canvas (`data-ready=true` after first frame), `world-home`, `world-replay`, `plant-card`, `level-toast`,
`settings-panel`, `coach-mark`, `world-summary`, `share-world`; log rows `[data-session-id=ID]`. Ownership: `owned_paths` in the plan JSON.
