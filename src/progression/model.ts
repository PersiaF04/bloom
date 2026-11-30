import type { Session } from '../contracts'
import { computeStats } from '../garden/stats'
import type { DecorationKind, LevelUp, Progression, Unlock } from '../world/contracts'

/** 1 XP/min; cumulative XP at which level index+1 starts (docs/progression.md). */
export const LEVEL_XP = [0, 15, 40, 80, 130, 190, 260, 340, 460, 600] as const
export const STREAK_DAYS: Readonly<Record<'path' | 'fence' | 'lantern', number>> = { path: 3, fence: 7, lantern: 14 }
export const POND_MINUTES = 600
export const UNLOCKS: readonly Unlock[] = [
  { level: 2, kind: 'species', label: 'Tulip' }, { level: 3, kind: 'path', label: 'Stepping-stone path' },
  { level: 4, kind: 'species', label: 'Sunflower' }, { level: 5, kind: 'fence', label: 'Picket fence' },
  { level: 6, kind: 'species', label: 'Lavender' }, { level: 7, kind: 'lantern', label: 'Garden lantern' },
  { level: 8, kind: 'species', label: 'Hydrangea' }, { level: 10, kind: 'pond', label: 'Pond landmark' },
]

/** Cumulative XP at which `level` starts. */
export function xpForLevel(level: number): number {
  if (level <= 1) return 0
  if (level <= LEVEL_XP.length) return LEVEL_XP[level - 1]
  return LEVEL_XP[LEVEL_XP.length - 1] + (level - LEVEL_XP.length) * 200
}

/** Pass earned sessions only (never samples, imports-as-new, or abandoned attempts). Invalid rows are ignored. */
export function progressionFor(earned: Session[], now: number): Progression {
  const valid = earned.filter((s) => Number.isFinite(s.minutes) && s.minutes > 0)
  const minutes = valid.reduce((sum, s) => sum + s.minutes, 0)
  const xp = Math.floor(minutes)
  let level = 1
  while (xp >= xpForLevel(level + 1)) level++
  const unlocked = UNLOCKS.filter((u) => u.level <= level)
  return {
    minutes, xp, level, xpIntoLevel: xp - xpForLevel(level), xpForNext: xpForLevel(level + 1) - xpForLevel(level),
    streak: computeStats(valid, now).streak, unlocked, next: UNLOCKS.find((u) => u.level > level) ?? null,
  }
}

/** Decorations the plot may show: level-unlocked AND earned by streak (pond: by minutes). */
export function decorationsUnlocked(p: Progression): DecorationKind[] {
  const out: DecorationKind[] = []
  const has = (k: DecorationKind) => p.unlocked.some((u) => u.kind === k)
  for (const k of ['path', 'fence', 'lantern'] as const) if (has(k) && p.streak >= STREAK_DAYS[k]) out.push(k)
  return has('pond') && p.minutes >= POND_MINUTES ? [...out, 'pond'] : out
}

/** A level-up toast only for real growth. `prev` null = initial hydration/import: never a level-up. */
export function levelUps(prev: Progression | null, next: Progression): LevelUp | null {
  if (!prev || next.level <= prev.level) return null
  return { from: prev.level, to: next.level, unlocked: UNLOCKS.filter((u) => u.level > prev.level && u.level <= next.level) }
}
