/** Frozen shared types. Times are epoch ms. */
export interface Session { id: string; minutes: number; startedAt: number; finishedAt: number; seed: number }

export type TimerStatus = 'idle' | 'running' | 'paused' | 'done'
export interface TimerState { status: TimerStatus; minutes: number; startedAt: number | null; elapsed: number }
export type TimerEvent =
  | { type: 'start'; at: number; minutes: number }
  | { type: 'pause'; at: number }
  | { type: 'resume'; at: number }
  | { type: 'tick'; at: number }
  | { type: 'finish'; at: number }
  | { type: 'cancel'; at: number }

export type StorageError = 'unavailable' | 'quota' | 'corrupt'
export type StorageResult<T> = { ok: true; value: T } | { ok: false; error: StorageError; message: string }

export interface PlantSpec { seed: number; minutes: number; stems: number; hue: number; petals: number; height: number }

export interface TimerProps { state: TimerState; onStart: (minutes: number) => void; onCancel: () => void }
export interface GardenProps { sessions: Session[] }
export interface PlantProps { spec: PlantSpec; size?: number }
export interface StatsProps { sessions: Session[]; now: number }
