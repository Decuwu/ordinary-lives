// Aldermere, the capital: stone terraces round a parliament, formal gardens and the river Alder. Layout only.
const lamps = [];
for (const x of [-30, -10, 10, 30]) lamps.push([x, -7.5, 0, 1], [x, 30.5, 0, -1]);
for (let x = -156; x < 172; x += 24) if (Math.abs(Math.abs(x) - 57) > 9) lamps.push([x, 144.6, 0, 1]);
for (const x of [-30, 20]) lamps.push([x, -135, 0, -1], [x, -91, 0, -1], [x, 99, 0, -1]);
for (const x of [-145, -105, -80]) lamps.push([x, -135, 0, -1], [x, -95, 0, -1]);
for (const x of [84, 110, 135, 158]) lamps.push([x, -9, 0, -1], [x, 37, 0, -1], [x, -95, 0, -1], [x, 90, 0, -1]);
export default {
  id: 1, name: 'Aldermere', walls: ['stone', 'plaster', 'brick'],
  locale: { memories: [['Saw the lights on in Parliament at four in the morning.', 8], ['Got soaked waiting to see the state procession.', 6], ['Was moved off the steps of Parliament by a very polite officer.', -5], ['Skimmed stones off the embankment with my dad.', 12]],
    kiss: 'under the lamps by the river', hurt: 'Got hurt in the government print works.', parkAct: 'Strolling in the gardens', camp: 'square', cam: [4, -4] },
  works: { shift: -1, jobs: [['Printer', 17, 20], ['Stonemason', 19, 12], ['Records clerk', 14, 22], ['Driver to ministers', 16, 6], ['Press officer', 27, 8], ['Permanent secretary', 58, 2]] },
  layout(w) {
    const { slab, biz, outd, court, drive, HALF } = w, E = HALF - 6;
    const terrace = (id, name, x, z, floors, axis = 'x') => slab(id, name, x, z, floors, axis, { depth: 13, tex: 'stone' });
    terrace('T1', 'Regent Terrace', 0, -150, 6); terrace('T2', 'Crown Terrace', 0, -108, 5);
    terrace('T3', 'Consul Row', -116, -150, 5); terrace('T4', 'Admiralty Terrace', -116, -110, 5);
    terrace('T5', 'Envoy Gardens', -154, 0, 6, 'z'); terrace('T6', 'Chancery Walk', -104, 0, 5, 'z');
    terrace('T7', 'Ambassadors’ Row', 117, 76, 5); terrace('T8', 'Statesman Street', 117, 100, 5);
    for (const z of [-138, -98]) { court(-E, z, -62.5, z); drive.push([-E, z, -57, z]); }
    for (const z of [-138, -94]) { court(-51.5, z, 51.5, z); drive.push([-57, z, 57, z]); }
    for (const x of [-141, -91]) { court(x, -51.5, x, 51.5); drive.push([x, -57, x, 57]); }
    court(-141, 35, -113, 35); court(-141, -7, -113, -7); // embassy forecourts
    court(-51.5, -12, 51.5, -12); court(-51.5, 34, 51.5, 34);
    for (const z of [-12, 34]) { court(62.5, z, E, z); drive.push([57, z, E, z]); }
    court(-E, 104, -62.5, 104); drive.push([-E, 104, -57, 104]);
    court(-51.5, 98, 51.5, 98); drive.push([-57, 98, 57, 98]);
    court(62.5, 87, E, 87); drive.push([57, 87, E, 87]); court(62.5, 109, E, 109);
    court(62.5, -98, E, -98); drive.push([57, -98, E, -98]); court(62.5, -136, E, -136); drive.push([57, -136, E, -136]);
    court(-E, 145, E, 145); // the embankment walk

    biz('hall', 'Parliament House', 'hall', 0, -31, 62, 20, 3, 'stone', { h: 13 });
    biz('shop', 'Regent Arcade', 'shop', 93, -30, 50, 20, 2, 'stone', { h: 8 });
    biz('clinic', 'Chancery Clinic', 'clinic', 144, -29, 34, 20, 3, 'plaster');
    biz('cafe', 'The Gilded Cup', 'cafe', 76, 20, 18, 12, 2, 'stone');
    biz('pub', 'The Speaker’s Arms', 'pub', 103, 20, 20, 12, 2, 'brick');
    biz('police', 'Capitol Police', 'police', 142, 19, 32, 14, 3, 'stone');
    biz('office', 'Treasury Buildings', 'office', 117, -116, 82, 18, 5, 'stone', { h: 17 });
    biz('works', 'State Printing Works', 'works', 101, -156, 56, 20, 2, 'brick', { h: 9 });
    biz('cinema', 'The Majestic', 'cinema', 30, 78, 36, 22, 3, 'plaster', { h: 12 });
    biz('school', 'Aldermere Academy', 'school', -114, 86, 72, 16, 3, 'stone');
    biz('hospital', 'St Aveline’s Hospital', 'hospital', -22, -77, 52, 16, 5, 'stone');
    biz('brigade', 'Capitol Fire Station', 'brigade', 31, -77, 30, 14, 2, 'brick', { h: 8 });
    biz('court', 'Supreme Court', 'court', 92, -76, 40, 16, 3, 'stone', { h: 12 });
    biz('barracks', 'Guards Barracks', 'barracks', -92, -77, 42, 14, 3, 'brick');
    biz('prison', 'Alderbank Prison', 'prison', -143, -77, 48, 16, 4, 'stone', { h: 13 });
    biz('emb1', 'the Calvian Embassy', 'embassy', -122, -22, 20, 18, 3, 'plaster', { h: 11 });
    biz('emb2', 'the Lorrish Embassy', 'embassy', -122, 22, 20, 18, 3, 'stone', { h: 11 });

    outd('square', 'Assembly Square', 0, 11, 78, 36, { x: -10, z: -10, lane: 'z' });
    outd('park', 'the Founders’ Gardens', -2, 122, 84, 34, { x: -2, z: 104, lane: 'z' });
    outd('pitch', 'the Mall ground', 117, 128, 56, 30, { x: 117, z: 111, lane: 'z' });
    outd('play', 'the playground', -30, 78, 22, 18, { x: -30, z: 92, lane: 'z' });
    outd('stop', 'the bus stop', 30, 49.6, 6, 1.4, { x: 30, z: 50, lane: 'z' });
    outd('yard', 'the school field', -116, 126, 70, 28, { x: -116, z: 110, lane: 'z' });
  },
  parking(row) {
    for (const z of [-132.6, -92.6]) row(-152, z, 13, 2.9, 0, 1, 0, Math.PI / 2);
    for (const x of [-42, 6]) { row(x, -132.6, 13, 2.9, 0, 1, 0, Math.PI / 2); row(x, -88.6, 12, 2.9, 0, 1, 0, Math.PI / 2); }
    for (const x of [-135.6, -95.6]) for (const z of [-32, 6]) row(x, z, 9, 0, 2.9, 0, 1, 0);
    row(72, -6.6, 13, 2.9, 0, 1, 0, Math.PI / 2); row(124, -6.6, 13, 2.9, 0, 1, 0, Math.PI / 2); row(72, 39.4, 13, 2.9, 0, 1, 0, Math.PI / 2); row(120, 39.4, 13, 2.9, 0, 1, 0, Math.PI / 2);
    row(-44, 103.4, 12, 2.9, 0, 1, 0, Math.PI / 2); row(80, -130.6, 14, 2.9, 0, 1, 0, Math.PI / 2);
    row(-152, 109.4, 8, 2.9, 0, 1, 0, Math.PI / 2);
  },
  lamps,
};
