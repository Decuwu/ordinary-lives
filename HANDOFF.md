# Handoff
**Batches 1 and 2 done.** Live at https://decuwu.github.io/ordinary-lives/ (GitHub Pages, `main` branch root). Backup zip: `D:\Claude Workspace\ordinary-lives`. The long plan is in ROADMAP.md.

## Decisions (from the user)
- Look: like the STILL game video (painterly isometric blocks, long shadows, seasons, dark lamplit nights).
- Country "Merrow", 5 million, 12 districts, each to get its own style. Pauses when closed. Public repo. Must run on a phone.
- Player changes rules, never controls people directly (small personal limits are allowed).
- Take inspiration from WorldBox. Everything that can happen should be able to happen, and every change should affect other things realistically.

## How it works
- `util` calendar (year = 84 days, month = 1 week). `world` layout data and paths. `country` the five million in 12 districts x 11 groups, daily. `laws` every law plus `sup()` = how each person feels about it. `people` creation. `sim` event-driven lives (heap queue, `makePlan` builds each day, `daily` handles jobs, love, births, deaths, money). `text` thoughts and opinions. `disaster` phases (warning, impact, after) and meteors; `tsunami` the moving water. `paint` textures in code. `build3d` meshes, `port` the coast's meshes, sea and flood. `render` lighting and drawing. `ui`, `main`, `save` (IndexedDB).
- **Towns.** `world.js` picks one town at load: `TOWN` (0 Karsk Heights, 3 Port Selwick; `LOCAL` is the same number). Travelling = `Sim.depart`, save, reload, `Sim.arriveTown`. Each town's buildings, homes and damage wait in `S.towns`; its people live on at `far` with `p.hf` = their flat. Every town uses the same place ids (shop, pub, hall...), so never hard-code place names: use `places[id].name` and `LOCALE`.
- To add a town: a layout function in `world.js`, a `LOCALE`, its paint and mesh branches, signs in `render.js`, and its number in `TOWNS`.
- `Sim.meet()` turns a group member elsewhere into a full person.
- `politics` parties, yearly election, voting, law proposals (all state in `S.pol`). `sport` the league (`S.sport`). `civicui` their screens.

## Tests
`node tests/run.mjs` (a year), `node tests/laws.mjs` (laws, meteors; add `x` for meteors only), `node tests/port.mjs` (port life, waves, travel), `node tests/politics.mjs`. Serve on 8099, then `python3 tests/play.py`, `python3 tests/travel.py` (phone play-throughs) and `tests/shot.py` (pictures; `Q='&t=3'` for the port).
New state must default lazily so old saves (v 1) keep loading.
