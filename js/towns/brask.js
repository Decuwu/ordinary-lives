// Brask: the big works, rail sidings, gasholders and tight red brick rows down to the canal. Layout only.
const lamps = [];
for (const z of [-23, -1, 21]) for (const x of [-140, -96, -30, 28]) lamps.push([x, z + .5, 0, -1]);
for (const x of [-140, -96, -30, 28]) lamps.push([x, -91, 0, -1], [x, 43, 0, -1]);
for (let x = -156; x < 172; x += 30) if (Math.abs(Math.abs(x) - 57) > 9) lamps.push([x, 141.4, 0, 1]);
for (let x = 72; x < 170; x += 22) lamps.push([x, -96.6, 0, 1], [x, -9, 0, -1], [x, 37, 0, -1], [x, 101, 0, -1]);
export default {
  id: 5, name: 'Brask', walls: ['brick', 'plaster', 'panel'],
  locale: { memories: [['The works siren went for an accident and everyone stopped breathing.', -12], ['Fished the canal all day and caught a boot.', 9], ['Grew one enormous marrow on the allotment.', 12], ['My first pay packet from the Engine Works.', 11]],
    kiss: 'by the canal lock', hurt: 'Caught a hand in the press at the works.', parkAct: 'Walking round the Rec', camp: 'square', cam: [8, -8] },
  // a late shift: the works start mid afternoon and the windows burn until midnight
  works: { shift: 5, jobs: [['Assembly worker', 14, 30], ['Machinist', 17, 20], ['Shunter', 15, 8], ['Crane operator', 18, 6], ['Night foreman', 23, 6], ['Works manager', 38, 1]] },
  layout(w) {
    const { slab, biz, outd, court, drive, HALF } = w, E = HALF - 6;
    const row = (id, name, x, z, floors) => slab(id, name, x, z, floors, 'x', { depth: 10, tex: 'brick' });
    row('R1', 'Foundry Street', 0, -36, 4); row('R2', 'Cinder Street', 0, -14, 3); row('R3', 'Rivet Street', 0, 8, 4); row('R4', 'Ferrier Street', 0, 30, 3);
    row('R5', 'Kiln Terrace', -116, -36, 3); row('R6', 'Bessemer Row', -116, -14, 3); row('R7', 'Slag Lane', -116, 8, 3); row('R8', 'Tallow Street', -116, 30, 3);
    row('R9', 'Signal Terrace', 0, -124, 3); row('R10', 'Buffer Row', 0, -101, 3);
    for (const z of [-25, -3, 19, 41]) { court(-51.5, z, 51.5, z); drive.push([-57, z, 57, z]); court(-E, z, -62.5, z); drive.push([-E, z, -57, z]); }
    for (const z of [-112.5, -89.5]) { court(-51.5, z, 51.5, z); drive.push([-57, z, 57, z]); }
    court(-E, -90, -62.5, -90); drive.push([-E, -90, -57, -90]);
    court(62.5, -95, E, -95); drive.push([57, -95, E, -95]);
    for (const z of [-11, 34]) { court(62.5, z, E, z); drive.push([57, z, E, z]); }
    court(62.5, 99, E, 99); drive.push([57, 99, E, 99]);
    court(-E, 96, -62.5, 96); drive.push([-E, 96, -57, 96]);
    court(-51.5, 104, 51.5, 104); drive.push([-57, 104, 57, 104]);
    court(-E, 143, E, 143); // the towpath

    biz('works', 'Brask Engine Works', 'works', 113, -122, 90, 38, 2, 'brick', { h: 12 });
    biz('shop', 'Brask Co-operative', 'shop', 91, -30, 46, 22, 2, 'brick', { h: 7 });
    biz('clinic', 'Brask Health Centre', 'clinic', 143, -29, 34, 20, 2, 'plaster', { h: 8 });
    biz('cafe', 'The Night Owl', 'cafe', 78, 20, 18, 12, 2, 'brick');
    biz('pub', 'The Shunters’ Arms', 'pub', 104, 20, 20, 12, 2, 'brick');
    biz('police', 'Brask Police', 'police', 141, 19, 32, 14, 2, 'brick');
    biz('cinema', 'The Gaiety', 'cinema', 90, 80, 38, 24, 3, 'brick', { h: 12 });
    biz('hall', 'Workers’ Institute', 'hall', 142, 80, 34, 20, 3, 'brick', { h: 11 });
    biz('school', 'Brask School', 'school', -114, 76, 72, 16, 3, 'brick');
    biz('office', 'Railway House', 'office', 146, -77, 34, 16, 5, 'brick');
    biz('hospital', 'Brask General Hospital', 'hospital', -21, -76, 52, 14, 4, 'brick');
    biz('brigade', 'Brask Fire Station', 'brigade', 32, -76, 30, 13, 2, 'brick', { h: 8 });
    biz('court', 'Brask Law Courts', 'court', 92, -77, 36, 16, 3, 'plaster', { h: 11 });
    biz('barracks', 'Sidings Barracks', 'barracks', -93, -76, 40, 13, 3, 'panel');
    biz('prison', 'Cinder Hill Prison', 'prison', -143, -76, 48, 14, 4, 'brick', { h: 13 });

    outd('park', 'the Rec', -2, 82, 84, 30, { x: -2, z: 104, lane: 'z' });
    outd('pitch', 'the works ground', 93, 121, 56, 32, { x: 93, z: 99, lane: 'z' });
    outd('play', 'the playground', 30, 122, 22, 18, { x: 30, z: 104, lane: 'z' });
    outd('square', 'Institute Square', 147, 121, 40, 30, { x: 147, z: 99, lane: 'z' });
    outd('stop', 'the bus stop', 30, 49.6, 6, 1.4, { x: 30, z: 50, lane: 'z' });
    outd('yard', 'the school field', -114, 118, 70, 30, { x: -114, z: 96, lane: 'z' });
  },
  parking(row) {
    for (const z of [-21, 1, 23]) for (const x of [-42, 6, -154, -106]) row(x, z, 9, 2.9, 0, 1, 0, Math.PI / 2);
    row(68, -100.4, 30, 2.9, 0, 1, 0, Math.PI / 2); row(70, -5.6, 13, 2.9, 0, 1, 0, Math.PI / 2); row(120, -5.6, 14, 2.9, 0, 1, 0, Math.PI / 2); row(70, 39.4, 26, 2.9, 0, 1, 0, Math.PI / 2);
    row(-44, 109.4, 13, 2.9, 0, 1, 0, Math.PI / 2);
  },
  lamps,
};
