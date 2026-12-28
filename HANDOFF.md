# Handoff
**Batch 1 done.** Live at https://decuwu.github.io/ordinary-lives/ (GitHub Pages, `main` branch root). Backup zip: `D:\Claude Workspace\ordinary-lives`.

## Decisions (from the user)
- Look: like the STILL game video (painterly isometric blocks, long shadows, seasons, dark lamplit nights).
- Country "Merrow", 5 million, 12 districts, each to get its own style. Pauses when closed. Public repo. Must run on a phone.
- Player changes rules, never controls people directly (small personal limits are allowed).

## How it works
- `util` calendar (year = 84 days, month = 1 week). `world` layout data and paths. `country` the five million in 12 districts x 11 groups, daily. `laws` every law plus `sup()` = how each person feels about it. `people` creation. `sim` event-driven lives (heap queue, `makePlan` builds each day, `daily` handles jobs, love, births, deaths, money). `text` thoughts and opinions. `disaster` meteor phases: warning, impact, after. `paint` textures in code. `build3d` meshes. `render` lighting and drawing. `ui`, `main`, `save` (IndexedDB).
- About 1,600 locals are full people. `Sim.meet()` turns a group member elsewhere into a full person (`p.d` = district, `at: 'far'`).
- Laws reach people through needs, money, plans, opinions and the country figures.

## Tests
`node tests/run.mjs` (a year of life), `node tests/laws.mjs` (laws, then meteors; add `x` for meteors only). Serve on 8099, then `python3 tests/play.py` (phone play-through) and `tests/shot.py` (pictures).
If save data changes shape, bump `v` in `newGame` and the check in `main.js`.

## Next (suggested batch 2)
1. Second walkable district in a different style (world.js needs layouts per district) - Opus
2. Tsunami for coastal districts, then zombies (spread, hiding, fighting back) - Opus
3. Elections and government reaction - Sonnet
4. More jobs, shops, sports, events, thoughts - Sonnet
5. Trees destroyed by blasts, tents for the camp - Sonnet
