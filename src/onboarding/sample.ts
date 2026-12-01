import type { Session } from '../contracts'

/**
 * Sample garden for first-time users: never saved or counted. All plants sit in one week (last week, so the
 * district never shares a cell with the first real session) and every one is mature at any `now` in this week,
 * so the island is as compact as a real one with the same plants and they read at the home zoom.
 * [day offset from last Monday, hour, minutes]: a 50-min tree needs 3 days to mature, a 25-min bush 2, a flower 1.6.
 */
const PLAN: [number, number, number][] = [[0, 9, 50], [1, 10, 25], [1, 15, 15], [2, 9, 50], [2, 14, 25], [3, 10, 25], [3, 16, 15], [4, 11, 15]]

export function sampleSessions(now: number): Session[] {
  const monday = new Date(now); monday.setHours(0, 0, 0, 0); monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7) - 7)
  return PLAN.map(([day, hour, minutes], i) => {
    const start = new Date(monday); start.setDate(monday.getDate() + day); start.setHours(hour)
    return { id: `sample-${i + 1}`, minutes, startedAt: +start, finishedAt: +start + minutes * 6e4, seed: 9000 + i }
  })
}
