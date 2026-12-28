// Port Selwick: terraces above a working harbour. The sea is to the south.
const lamps = []; for (const z of [11.6, -24.4, -78.4, -116.4]) for (const x of [-140, -92, -30, 28]) if (z > -110 || x > -60) lamps.push([x, z, 0, 1]); for (const x of [84, 120, 150]) lamps.push({ x, z: 16.6, dx: 0, dz: -1 }, { x, z: -19.4, dx: 0, dz: -1 }, { x: x - 6, z: -119.4, dx: 0, dz: -1 }); for (let x = -48; x < 58; x += 17) if (Math.abs(x + 20) > 6) lamps.push({ x, z: 100.6, dx: 0, dz: -1 }); for (let x = -160; x < -64; x += 24) lamps.push({ x, z: 75.6, dx: 0, dz: 1 }); for (let z = 112; z < 162; z += 16) lamps.push({ x: -22.9, z, dx: 1, dz: 0 });
export default {
  id: 3, name: 'Port Selwick', walls: ['panel', 'brick', 'plaster', 'terrace'], coast: { beach: -60 }, // sand west of beach, stone quay east of it
  locale: { kiss: 'at the end of the pier', hurt: 'Got hurt on the slipway.', parkAct: 'Walking by the sea', camp: 'square', cam: [6, 48] },
  works: { shift: -2, jobs: [['Docker', 14, 26], ['Fish packer', 12, 18], ['Boatbuilder', 19, 12], ['Crane driver', 18, 8], ['Trawler hand', 15, 16], ['Harbour pilot', 27, 3], ['Harbour master', 38, 1]] },
  layout(w) {
    const { slab, biz, outd, court, drive, HALF, N } = w;
  const row = (id, name, x, z, floors) => { const b = slab(id, name, x, z, floors, 'x'); b.tex = 'terrace'; b.row = 1; };
  row('P1', 'Harbour Row', 0, 38, 4); row('P2', 'Netmakers’ Row', 0, -1, 3); row('P3', 'Chandler Street', 0, -38, 4); row('P4', 'Lantern Street', 0, -92, 4); row('P5', 'Upper Selwick', 0, -130, 5);
  row('P6', 'Sands Parade', -114, 38, 3); row('P7', 'Cockle Row', -114, -1, 3); row('P8', 'Saltgate', -114, -38, 4); row('P9', 'Gull Terrace', -114, -92, 4); row('P10', 'Beacon Rise', 114, -140, 5);
  const E = HALF - 6;
  for (const z of [14, -22, -76, -114]) { court(-51.5, z, 51.5, z); drive.push([-57, z, 57, z]); }
  for (const z of [14, -22, -76]) { court(-E, z, -62.5, z); drive.push([-E, z, -57, z]); }
  court(-E, -114, -62.5, -114); court(-E, -139, -62.5, -139); court(-51.5, -139.5, 51.5, -139.5);
  for (const z of [14, -22, -82, -122]) { court(62.5, z, E, z); drive.push([57, z, E, z]); }
  court(62.5, 62.5, 62.5, 98); court(62.5, 98, E, 98); court(-51.5, 84, 62.5, 84); court(-20, 62.5, -20, 158); court(-51.5, 62.5, -51.5, 84); court(-E, 78, -51.5, 78);
  biz('shop', 'Selwick Co-op', 'shop', 88, -6, 44, 22, 2, 'brick', { h: 7 });
  biz('clinic', 'Harbour Clinic', 'clinic', 142, -6, 36, 20, 3, 'plaster');
  biz('cafe', 'The Mermaid Tearoom', 'cafe', 76, 40, 16, 12, 2, 'plaster');
  biz('pub', 'The Anchor', 'pub', 102, 40, 20, 12, 2, 'brick');
  biz('police', 'Harbour Police', 'police', 84, -38, 30, 14, 2, 'plaster');
  biz('cinema', 'The Regal', 'cinema', 143, 33, 34, 26, 4, 'brick', { h: 13 });
  biz('hall', 'Town Hall', 'hall', 144, -100, 32, 20, 3, 'plaster');
  biz('works', 'Selwick Docks', 'works', 112, 81, 62, 22, 2, 'brick', { h: 9 });
  biz('office', 'Customs House', 'office', 140, -40, 36, 16, 6, 'brick');
  biz('school', 'Selwick School', 'school', -114, -128, 72, 16, 3, 'plaster');
  outd('park', 'the beach', -118, 90, 92, 17, { x: -118, z: 80, lane: 'z' });
  outd('pitch', 'the Green', -23, -156, 54, 28, { x: -23, z: -141, lane: 'z' });
  outd('play', 'the beach playground', -78, 70, 18, 11, { x: -78, z: 64.5, lane: 'z' });
  outd('square', 'Fishermen’s Square', 94, -101, 48, 26, { x: 94, z: -86, lane: 'z' });
  outd('stop', 'the bus stop', 30, 49.6, 6, 1.4, { x: 30, z: 50, lane: 'z' });
  outd('yard', 'the school field', -114, -156, 70, 26, { x: -114, z: -141.5, lane: 'z' });
  outd('pier', 'the pier', -20, 138, 5, 32, { x: -20.5, z: 121, lane: 'x' });
  // batch 3: the big services
  court(62.5, -152, E, -152);
  biz('hospital', 'Selwick Royal Infirmary', 'hospital', 31, -157, 40, 18, 4, 'plaster');
  biz('brigade', 'Selwick Fire Station', 'brigade', 88, -71, 28, 10, 2, 'brick', { h: 8 });
  biz('court', 'Selwick Law Courts', 'court', 136, -71, 34, 10, 3, 'plaster', { h: 11 });
  biz('barracks', 'Saltgate Barracks', 'barracks', 144, -163, 42, 13, 3, 'brick');
  biz('prison', 'Selwick Gaol', 'prison', 91, -163, 48, 13, 4, 'brick', { h: 13 });
  },
  parking(row) { for (const z of [19.4, -16.6, -70.6, -108.6]) for (const x of [-42, 4]) row(x, z, 13, 2.9, 0, 1, 0, Math.PI / 2); for (const z of [19.4, -16.6, -70.6]) for (const x of [-155, -108]) row(x, z, 13, 2.9, 0, 1, 0, Math.PI / 2); for (const x of [72, 116]) row(x, -116.6, 13, 2.9, 0, 1, 0, Math.PI / 2); },
  lamps,
};
