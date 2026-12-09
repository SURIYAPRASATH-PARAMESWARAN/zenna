# Zenna

*From A to Z, one day at a time.*

For people who want it from the heart but never quite start. Zenna is a gamified daily habit tracker styled like a game's system window. Clear your daily quests to light a floor of the Tower, earn XP and level up.

**Live app:** runs as a Claude artifact. Data syncs between phone and laptop through the signed-in owner's private Claude storage.

## Features

- Daily quest card: push-ups, sit-ups, back rows, steps, study ✓, No-Fap ✓, plus any custom quests
- Month calendar heatmap; tap any day to edit it in a slide-up sheet
- Streaks (current and best) for every tick quest and for "full clear" days
- XP, levels, titles (Unawakened → Sovereign) and attributes (STR / AGI / INT / WIL)
- Today's ring: one arc per quest, filling as you log
- Trend chart of push-ups, sit-ups, back rows or steps against your target
- Editable daily targets, CSV export to the clipboard

## How it's built

No build step and no framework: plain HTML, CSS and JavaScript.

```
index.html      markup only
css/app.css     design tokens (colours, type) and all styles
js/app.js       data, sync and rendering
```

| Piece | How |
|---|---|
| Storage | `claude.use("db")`, collection `data/users/<id>`: one doc per day (`d-YYYY-MM-DD`) plus `cfg` |
| Sync | per-doc last-write-wins on the `u` timestamp; a localStorage copy for offline use |
| UI | SVG progress ring, calendar heatmap with a bottom-sheet day editor, SVG trend chart |

Day document shape:

```json
{ "pu": 50, "su": 40, "br": 30, "st": 8200, "study": 1, "nf": 1, "c": { "h1abc": 1 }, "j": "journal text", "u": 1765300000000 }
```

## Running it

- **Inside Claude (full sync):** publish `index.html` as the artifact.
- **Anywhere else (open the file, GitHub Pages):** it works but saves only in that browser, because `claude.use` exists only inside Claude.

## Ideas / roadmap

- [ ] Penalty quest: a missed day adds extra push-ups to the next target
- [ ] Weekly boss: a weekly total target
- [ ] Rank-up animation on level change
