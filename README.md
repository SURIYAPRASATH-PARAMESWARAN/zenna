# Zenna

*From A to Z, one day at a time.*

For people who want it from the heart but never quite start. Zenna is a gamified daily habit tracker styled like a game's system window. Clear your daily quests to light a floor of the Tower, earn XP and level up.

**Live app:** runs as a Claude artifact. Data syncs between phone and laptop through the signed-in owner's private Claude storage.

## Features

- Daily quest card: push-ups, sit-ups, steps, study ✓, No-Fap ✓, plus any custom quests
- Month table with one row per day and an expandable journal cell
- Streaks (current and best) for every tick quest and for "full clear" days
- XP, levels, titles (Unawakened → Sovereign) and attributes (STR / AGI / INT / WIL)
- The Tower: one floor per day of the month, lit when fully cleared
- Bar chart of push-ups, sit-ups or steps against your target
- Editable daily targets, CSV export to the clipboard

## How it's built

A single file, `index.html`, with no build step and no framework.

| Piece | How |
|---|---|
| Storage | `claude.use("db")`, collection `data/users/<id>`: one doc per day (`d-YYYY-MM-DD`) plus `cfg` |
| Sync | per-doc last-write-wins on the `u` timestamp; a localStorage copy for offline use |
| Charts | hand-drawn SVG, redrawn by a `ResizeObserver` |

Day document shape:

```json
{ "pu": 50, "su": 40, "st": 8200, "study": 1, "nf": 1, "c": { "h1abc": 1 }, "j": "journal text", "u": 1765300000000 }
```

## Running it

- **Inside Claude (full sync):** publish `index.html` as the artifact.
- **Anywhere else (open the file, GitHub Pages):** it works but saves only in that browser, because `claude.use` exists only inside Claude.

## Ideas / roadmap

- [ ] Penalty quest: a missed day adds extra push-ups to the next target
- [ ] Weekly boss: a weekly total target
- [ ] Rank-up animation on level change
