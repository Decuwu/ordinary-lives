# Handoff
**Batches 1 to 3 done.** Live at https://decuwu.github.io/ordinary-lives/ (GitHub Pages, `main` branch root). Backup zip: `D:\Claude Workspace\ordinary-lives` (when the PC folder is connected). The long plan is in ROADMAP.md.

## Decisions (from the user)
- Look: a real-life miniature (tilt shift, soft light) over the painterly isometric style, long shadows, seasons, dark lamplit nights.
- Country "Merrow", 5 million, 12 districts, each its own style; all of Merrow before neighbour countries. Pauses when closed. Public repo. Must run on a phone.
- Player changes rules, never controls people directly (small personal limits are allowed). Services act on their own; the player sets laws and budgets and makes the big calls.
- Inspired by WorldBox. Everything that can happen should be able to happen, and every change should affect other things realistically.

## How it works
- `util` calendar (year = 84 days, month = 1 week). `time` the speeds, and how fast people and cars move at each. `world` layout, paths, cordons, free routes. `country` the five million in 12 districts x 11 groups, daily. `laws` every law plus `sup()` = how each person feels about it. `people` creation and jobs. `sim` event-driven lives (heap queue, `makePlan` builds each day, `daily` handles jobs, love, births, deaths, money). `text` thoughts and wording.
- `life` ties lives together: businesses that thrive or close, illness passed by contact, health and habits, ambitions, pets, weddings, funerals and fairs, weather spells, moving away, inheritance, opinions rubbing off, the town's pulse and what each law change did (`S.effects`). `lifeui` shows it.
- `services` incidents, units and dispatch; `justice` arrest, court, prison; `works` repairs and roadworks; `callsui` big calls. Shapes of `S.units`, `S.incidents`, `S.sites` are at the top of `services` and `works`.
- `disaster` phases (warning, impact, after) and meteors; `tsunami` the moving water. `politics`, `sport`, `civicui`, `feedui` (news and following).
- Drawing: `paint` textures in code, `build3d` meshes, `port` the coast, `render` lighting and people, `vehicles` services and building gear, `post` tilt shift and glow, `audio` sound, `timebar` the dock control.
- `PACE.coarse` (an hour a second or faster): people teleport between places and nobody is drawn walking. At a day a second the light is held steady so nothing flashes. Keep that.
- **Towns.** `towns/index.js` lists them by district number. Each has a layout file (no drawing) and a `.look.js` (hooks explained in `towns/looks.js`). Karsk Heights and Port Selwick are still drawn inside paint, build3d, port and render. Every town uses the same place ids; add new buildings after existing ones, because `S.bld` is stored in order. FLATS must stay at or under 832.
- Travelling = `Sim.depart`, save, reload, `Sim.arriveTown`. The town left behind is packed small by `fold.js`, except family, friends, followed and tapped people.
- New state must default lazily so old saves (v 1) keep loading.

## Tests
`node tests/run.mjs` (a year), `laws`, `port`, `politics`, `pace` (crowds, cost, packing), `life [curfew|poor|sick] [days]`, `services`, `towns`, `files` (offline list and town layouts), `old.mjs save.json town`. Serve on 8099, then `python3 tests/play.py`, `tests/travel.py`, `tests/shot.py` (pictures; `Q='&t=5'` picks a town).
