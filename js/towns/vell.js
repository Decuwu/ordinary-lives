// Vell: glass towers, finance, polished plazas, the covered market and the monorail. Layout only.
const lamps = [];
for (const x of [-32, -11, 11, 32]) lamps.push([x, -5.5, 0, 1], [x, 33.6, 0, -1]);
for (const x of [-145, -115, -85, -30, 0, 30]) lamps.push([x, -88, 0, -1], [x, 141, 0, -1]);
for (const x of [-145, -115, -85]) lamps.push([x, -37, 0, -1], [x, 38, 0, -1], [x, 110, 0, -1]);
for (const x of [76, 96, 116, 136, 158]) lamps.push([x, -90, 0, -1], [x, -0.5, 0, 1], [x, 37, 0, -1], [x, 108, 0, -1]);
export default {
  id: 9, name: 'Vell', walls: ['glass', 'bronze', 'stone', 'plaster'],
  locale: { memories: [['Watched the whole Exchange floor go silent at once.', -11], ['Rode the monorail end to end for no reason.', 9], ['Got my first pass for one of the towers. I polished it.', 10], ['Lost a month’s wages on a sure thing.', -13]],
    kiss: 'under the monorail', hurt: 'Fell on the Exchange stairs.', parkAct: 'Walking in Exchange Gardens', camp: 'park', cam: [2, -6] },
  works: { shift: -1.5, jobs: [['Trader', 32, 16], ['Analyst', 29, 18], ['Settlements clerk', 15, 16], ['Security guard', 13, 10], ['Concierge', 13.5, 6], ['Managing partner', 64, 3]] },
  layout(w) {
    const { slab, biz, outd, court, drive, HALF } = w, E = HALF - 6;
    const tower = (id, name, x, z, floors, tex = 'glass') => slab(id, name, x, z, floors, 'x', { len: 41.6, depth: 20, tex });
    tower('V1', 'Argent Tower', -118, -124, 14); tower('V2', 'Amber Tower', 0, -126, 13, 'bronze'); tower('V3', 'Halyard Point', -118, 0, 12); tower('V4', 'The Lantern', 0, -32, 9, 'bronze');
    for (const z of [-104, -92]) { court(-E, z, -62.5, z); court(-51.5, z, 51.5, z); }
    drive.push([-E, -92, -57, -92], [-57, -92, 57, -92]);
    for (const z of [-30, 24]) { court(-E, z, -62.5, z); drive.push([-E, z, -57, z]); }
    court(-51.5, -12, 51.5, -12); drive.push([-57, -12, 57, -12]); court(-51.5, 36, 51.5, 36);
    court(62.5, -95, E, -95); drive.push([57, -95, E, -95]);
    for (const z of [-4, 34]) { court(62.5, z, E, z); drive.push([57, z, E, z]); }
    court(62.5, 106, E, 106); drive.push([57, 106, E, 106]);
    court(-E, 106, -62.5, 106); drive.push([-E, 106, -57, 106]);
    court(-51.5, 98, 51.5, 98); drive.push([-57, 98, 57, 98]); court(-51.5, 145, 51.5, 145);

    biz('works', 'Vell Exchange', 'works', 92, -124, 46, 34, 6, 'glass', { h: 22 });
    biz('office', 'Kestrel House', 'office', 143, -126, 30, 26, 15, 'glass', { h: 48 });
    biz('shop', 'The Covered Market', 'shop', 103, -30, 72, 34, 2, 'stone', { h: 7 });
    biz('clinic', 'Harcourt Clinic', 'clinic', 157, -28, 22, 24, 3, 'glass', { h: 12 });
    biz('cafe', 'Press & Ground', 'cafe', 76, 20, 16, 12, 2, 'glass');
    biz('pub', 'The Bull and Ledger', 'pub', 102, 20, 20, 12, 2, 'stone');
    biz('police', 'Vell Police', 'police', 141, 19, 32, 14, 3, 'glass', { h: 11 });
    biz('cinema', 'The Lumen', 'cinema', 92, 82, 40, 26, 3, 'plaster', { h: 12 });
    biz('hall', 'Guildhall', 'hall', 143, 84, 34, 20, 3, 'stone', { h: 12 });
    biz('school', 'Vell Academy', 'school', -114, 82, 72, 16, 3, 'glass');
    biz('hospital', 'Vell Royal Hospital', 'hospital', -22, -76, 52, 14, 5, 'glass', { h: 17 });
    biz('brigade', 'Vell Fire Station', 'brigade', 32, -76, 30, 13, 2, 'stone', { h: 8 });
    biz('court', 'Commercial Court', 'court', 92, -76, 36, 16, 3, 'stone', { h: 12 });
    biz('barracks', 'Vell Reserve Barracks', 'barracks', -92, -75, 40, 13, 3, 'stone');
    biz('prison', 'Vell Remand Prison', 'prison', -143, -75, 46, 14, 4, 'stone', { h: 13 });

    outd('square', 'Exchange Plaza', 0, 14, 80, 38, { x: -10, z: -12, lane: 'z' });
    outd('park', 'Exchange Gardens', 0, 122, 84, 38, { x: 0, z: 98, lane: 'z' });
    outd('pitch', 'the sports deck', 117, 130, 56, 32, { x: 117, z: 106, lane: 'z' });
    outd('play', 'the playground', -30, 76, 22, 18, { x: -30, z: 98, lane: 'z' });
    outd('stop', 'the bus stop', 30, 49.6, 6, 1.4, { x: 30, z: 50, lane: 'z' });
    outd('yard', 'the school field', -116, 130, 70, 34, { x: -116, z: 106, lane: 'z' });
  },
  parking(row) {
    for (const x of [-154, -106]) { row(x, -97.4, 13, 2.9, 0, 1, 0, Math.PI / 2); row(x, -35.4, 13, 2.9, 0, 1, 0, Math.PI / 2); row(x, 29.4, 13, 2.9, 0, 1, 0, Math.PI / 2); row(x, 100.6, 13, 2.9, 0, 1, 0, Math.PI / 2); }
    for (const x of [-42, 6]) row(x, -97.4, 13, 2.9, 0, 1, 0, Math.PI / 2);
    row(70, 1.4, 13, 2.9, 0, 1, 0, Math.PI / 2); row(120, 1.4, 14, 2.9, 0, 1, 0, Math.PI / 2); row(72, 39.4, 26, 2.9, 0, 1, 0, Math.PI / 2); row(72, 100.6, 13, 2.9, 0, 1, 0, Math.PI / 2); row(-42, 103.4, 26, 2.9, 0, 1, 0, Math.PI / 2);
  },
  lamps,
};
