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
