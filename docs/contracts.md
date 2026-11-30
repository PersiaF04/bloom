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
