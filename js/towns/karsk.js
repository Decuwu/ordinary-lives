// Karsk Heights: concrete estates around the old steelworks. Layout only, so tests can load it without a screen.
export default {
  id: 0, name: 'Karsk Heights', walls: ['panel', 'brick', 'plaster'],
  locale: { kiss: 'by the garages', hurt: 'Got hurt on the furnace floor.', parkAct: 'Walking in the park', camp: 'park', cam: [6, 14] },
  layout(w) {
    const { slab, biz, outd, court, drive, HALF, N } = w;
slab('A1', 'Orchard House', 0, -37, 9, 'x'); slab('A2', 'Linden House', 0, -5, 5, 'x');
slab('B1', 'Harbour House', 0, -150, 9, 'x'); slab('B2', 'Meridian House', 0, -108, 9, 'x');
slab('C1', 'Rowan House', -150, 0, 5, 'z'); slab('C2', 'Alder House', -108, 0, 5, 'z');
slab('D1', 'Tern House', -114, -150, 5, 'x'); slab('D2', 'Plover House', -114, -108, 5, 'x');
court(-51.5, -25, 51.5, -25); court(-51.5, 8, 51.5, 8); court(0, 8, 0, 51.5);
court(-51.5, -139, 51.5, -139); court(-51.5, -97, 51.5, -97);
court(-139, -51.5, -139, 51.5); court(-97, -51.5, -97, 51.5);
court(-HALF + 6, -139, N, -139); court(-HALF + 6, -97, N, -97);
drive.push([-57, -25, 57, -25], [-57, 8, 57, 8], [-57, -139, 57, -139], [-57, -97, 57, -97], [-139, -57, -139, 57], [-97, -57, -97, 57], [-HALF + 8, -139, -57, -139], [-HALF + 8, -97, -57, -97]);

biz('shop', 'Karsk Market', 'shop', 91, -30, 48, 22, 2, 'brick', { h: 7 });
biz('clinic', 'Karsk Clinic', 'clinic', 143, -29, 36, 22, 3, 'plaster');
court(62.5, -11, HALF - 6, -11);
biz('cafe', 'The Kettle', 'cafe', 78, 20, 18, 12, 2, 'brick');
biz('pub', 'The Signalman', 'pub', 104, 20, 20, 12, 2, 'brick');
biz('police', 'Police Station', 'police', 140, 19, 32, 14, 2, 'plaster');
court(62.5, 34, HALF - 6, 34);
biz('cinema', 'The Orpheum', 'cinema', 92, 92, 38, 30, 4, 'brick', { h: 13 });
biz('hall', 'District Hall', 'hall', 143, 92, 32, 20, 3, 'plaster');
court(62.5, 116, HALF - 6, 116);
biz('works', 'Karsk Steelworks', 'works', 96, -126, 58, 40, 3, 'brick', { h: 12 });
biz('office', 'Meridian Offices', 'office', 149, -122, 24, 28, 6, 'plaster');
court(62.5, -94, HALF - 6, -94);
biz('school', 'Karsk School', 'school', -114, 88, 72, 16, 3, 'plaster');
court(-HALF + 6, 104, N, 104);
court(-51.5, 118, 51.5, 118); court(22, 62.5, 22, 118); court(-20, 118, -20, 164);

outd('park', 'Karsk Park', 4, 142, 76, 36, { x: 4, z: 124, lane: 'z' });
outd('pitch', 'the football pitch', -18, 90, 56, 36, { x: -18, z: 110, lane: 'z' });
outd('play', 'the playground', 28, 30, 22, 18, { x: 28, z: 18, lane: 'z' });
outd('square', 'Hall Square', 118, 140, 64, 34, { x: 118, z: 122, lane: 'z' });
outd('stop', 'the bus stop', 30, 49.6, 6, 1.4, { x: 30, z: 50, lane: 'z' });
outd('yard', 'the school field', -114, 134, 70, 40, { x: -114, z: 112, lane: 'z' });
// batch 3: the big services, in the strip north of the main road (always after the older buildings, saves count them in order)
biz('hospital', 'Karsk General Hospital', 'hospital', -21, -77, 54, 16, 5, 'plaster');
biz('brigade', 'Karsk Fire Station', 'brigade', 33, -77, 30, 14, 2, 'brick', { h: 8 });
biz('court', 'Karsk Law Courts', 'court', 88, -77, 36, 16, 3, 'plaster', { h: 12 });
biz('barracks', 'Meridian Barracks', 'barracks', -90, -77, 42, 14, 3, 'brick');
biz('prison', 'Karsk Prison', 'prison', -143, -77, 48, 16, 4, 'brick', { h: 13 });
  },
  parking(row) {
row(-46, 13.4, 10, 2.9, 0, 1, 0, Math.PI / 2); row(18, 13.4, 9, 2.9, 0, 1, 0, Math.PI / 2);
row(-44, -19.5, 14, 2.9, 0, 1, 0, Math.PI / 2); row(6, -19.5, 13, 2.9, 0, 1, 0, Math.PI / 2);
row(-42, -133.4, 13, 2.9, 0, 1, 0, Math.PI / 2); row(4, -133.4, 13, 2.9, 0, 1, 0, Math.PI / 2);
row(-42, -91.4, 13, 2.9, 0, 1, 0, Math.PI / 2); row(4, -91.4, 13, 2.9, 0, 1, 0, Math.PI / 2);
row(-133.4, -44, 13, 0, 2.9, 0, 1, 0); row(-133.4, 5, 13, 0, 2.9, 0, 1, 0);
row(-91.4, -44, 13, 0, 2.9, 0, 1, 0); row(-91.4, 5, 13, 0, 2.9, 0, 1, 0);
row(-150, -133.4, 13, 2.9, 0, 1, 0, Math.PI / 2); row(-150, -91.4, 13, 2.9, 0, 1, 0, Math.PI / 2);
  },
  lamps: [[-30, 10.4, 0, -1], [10, 10.4, 0, -1], [44, 10.4, 0, -1], [-25, -22, 0, -1], [25, -22, 0, -1], [-30, -94, 0, -1], [20, -94, 0, -1], [-20, -136, 0, -1], [30, -136, 0, -1], [-136, -20, -1, 0], [-136, 30, -1, 0], [-94, -30, -1, 0], [-94, 20, -1, 0], [-140, -94, 0, -1], [-90, -94, 0, -1], [-130, -136, 0, -1], [-80, -136, 0, -1], [100, -8, 0, -1], [135, -8, 0, -1], [95, 37, 0, -1], [130, 37, 0, -1], [90, 119, 0, -1], [118, 158, 0, -1], [148, 119, 0, -1], [100, -91, 0, -1], [140, -91, 0, -1], [-140, 107, 0, -1], [-90, 107, 0, -1], [-30, 121, 0, -1], [10, 121, 0, -1], [30, 150, 0, -1], [25, 90, 1, 0]],
};
