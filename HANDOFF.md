# Handoff
**Batches 1 to 3 live. Batch 4 (the big look, people and animals, trails, world map, bigger districts, new UI) is done on branch `batch-4`; it goes live when that is merged into `main`.** Live at https://decuwu.github.io/ordinary-lives/ (GitHub Pages, `main` branch root). Backup zip: `D:\Claude Workspace\ordinary-lives` (when the PC folder is connected). The long plan is in ROADMAP.md.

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
- **Batch 4 drawing.** `post` is the whole picture pipeline: the scene is drawn in HDR with depth, then corner shading, wet-ground reflections (ground writes 1 - wetness into alpha), glow, a lens blur by real depth, film curve. `grade` (set in `View.light`) holds exposure; `fade` is the cloud wipe. It steps down by itself on slow phones, and the menu switch turns it off.
- `trails` one picture of the ground (688 m across) that feet, paws and tyres stamp into; snow and wind fill it in. The ground shader in `render` (GROUND_F) reads it for snow and fallen leaves. `folk` every person, dog, cat, bird and farm animal, bent in the vertex shader (poses are numbers, see POSE), portraits (`portrait`, `shoot`), dogs on leads (`walkies`), household cats (`prowl`). `nature` grass, falling leaves, fireflies, lamp glow. `outskirts` about 40 more blocks per town from MIX and FAR (each block type is a method on `Build`), with grouped walkers, traffic and herds; tapping one calls `Sim.meet`. Wind turbines turn on with the renewables law.
- `atlas` the country model and the globe. `View.level` is 0 street, 1 Merrow, 2 world; `View.go(level)` flies between them. Names on the model are HTML buttons in `#labels`. The other eleven countries are only names so far.
- Shadows were never drawn before batch 4: a comment had swallowed the line that redraws them. `View.sunShadow` now does it and follows the view.
- `PACE.coarse` (an hour a second or faster): people teleport between places and nobody is drawn walking. At a day a second the light is held steady so nothing flashes. Keep that.
- **Towns.** `towns/index.js` lists them by district number. Each has a layout file (no drawing) and a `.look.js` (hooks explained in `towns/looks.js`). Karsk Heights and Port Selwick are still drawn inside paint, build3d, port and render. Every town uses the same place ids; add new buildings after existing ones, because `S.bld` is stored in order. FLATS must stay at or under 832.
- Travelling = `Sim.depart`, save, reload, `Sim.arriveTown`. The town left behind is packed small by `fold.js`, except family, friends, followed and tapped people.
- New state must default lazily so old saves (v 1) keep loading.

## Tests
`node tests/run.mjs` (a year), `laws`, `port`, `politics`, `pace` (crowds, cost, packing), `life [curfew|poor|sick] [days]`, `services`, `towns`, `files` (offline list and town layouts), `old.mjs save.json town`. Serve on 8099, then `python3 tests/play.py`, `tests/travel.py`, `tests/shot.py` (pictures; `Q='&t=5'` picks a town). `?notitle` skips the opening globe.
