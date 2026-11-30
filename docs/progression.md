# Progression (wave 3)
Source: `src/progression/model.ts`. No currency or payments. Rewards come from **earned sessions only**: the sample
garden, abandoned attempts and hydrated/imported state never level up (`levelUps(null, next)` is always `null`).

**XP:** 1 per focused minute. Level starts at cumulative XP: L1 0, L2 15, L3 40, L4 80, L5 130, L6 190, L7 260,
L8 340, L9 460, L10 600, then +200 per level.

| Level | Unlock |
| --- | --- |
| 2 / 4 / 6 / 8 | Species: Tulip / Sunflower / Lavender / Hydrangea |
| 3 | Stepping-stone path |
| 5 | Picket fence |
| 7 | Garden lantern |
| 10 | Pond landmark |

A decoration shows when its level is unlocked **and** its streak is met (`decorationsUnlocked`): path 3 consecutive
local days, fence 7, lantern 14. The pond needs level 10, which is exactly 600 focused minutes.
