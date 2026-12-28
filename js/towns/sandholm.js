// Sandholm: a seaside town full of retired people. Pastel guest houses, a long promenade, the pier and the funfair. Layout only.
const lamps = [];
for (let x = -164; x < 172; x += 19) if (Math.abs(Math.abs(x) - 57) > 9 && Math.abs(x - 20) > 8) lamps.push([x, 66.6, 0, 1], [x + 6, 78.4, 0, -1]);
for (let z = 112; z < 158; z += 15) lamps.push([15.6, z, 1, 0]);
for (const x of [-30, 28]) lamps.push([x, -10.5, 0, 1], [x, 25, 0, 1], [x, -136, 0, -1], [x, -98, 0, -1]);
for (const x of [-145, -100]) lamps.push([x, -88, 0, -1], [x, 16, 0, -1], [x, 46, 0, -1]);
for (const x of [80, 120, 152]) lamps.push([x, -17, 0, -1], [x, 41.5, 0, -1], [x, -134, 0, -1]);
export default {
  id: 6, name: 'Sandholm', walls: ['terrace', 'plaster', 'brick'], coast: { beach: 215 }, // sand the whole way along
  locale: { memories: [['Won a stuffed seal on the pier.', 11], ['Learnt to swim off the steps by the beach huts.', 13], ['Danced at the bandstand until the lamps came on.', 14], ['The winter storm took the end off the pier.', -9]],
    kiss: 'behind the beach huts', hurt: 'Got hurt at the rock factory.', parkAct: 'Taking the air in the Marine Gardens', camp: 'square', cam: [34, 44] },
  works: { shift: -1, jobs: [['Confectioner', 13, 22], ['Ride operator', 12.5, 14], ['Deckchair attendant', 12, 8], ['Chalet cleaner', 12, 14], ['Care assistant', 13, 18], ['Attractions manager', 34, 2]] },
  layout(w) {
    const { slab, biz, outd, court, drive, HALF } = w, E = HALF - 6;
    const guest = (id, name, x, z, floors) => slab(id, name, x, z, floors, 'x', { tex: 'terrace' });
    guest('G1', 'Seaview Parade', 0, -24, 5); guest('G2', 'Marine Crescent', 0, 12, 4); guest('G3', 'Clifftop Court', 0, -150, 6);
    guest('G4', 'Laurel Lodges', 0, -112, 5); guest('G5', 'Shingle Row', -116, 3, 5); guest('G6', 'Esplanade', -116, 33, 3);
    guest('G7', 'Primrose Court', -116, -106, 4);
    for (const z of [-10, 26]) { court(-51.5, z, 51.5, z); drive.push([-57, z, 57, z]); }
    for (const z of [-136, -98]) { court(-51.5, z, 51.5, z); drive.push([-57, z, 57, z]); }
    for (const z of [-89, 16, 46]) { court(-E, z, -62.5, z); drive.push([-E, z, -57, z]); }
    court(-E, -139, -62.5, -139); court(-E, -22, -62.5, -22); drive.push([-E, -22, -57, -22]);
    for (const z of [-17, 41]) { court(62.5, z, E, z); drive.push([57, z, E, z]); }
    court(62.5, -89, E, -89); drive.push([57, -89, E, -89]); court(62.5, -134, E, -134); drive.push([57, -134, E, -134]);
    court(-E, 72, E, 72); court(20, 62.5, 20, 158); court(-E, 72, -E, 90); // the promenade and the pier

    biz('shop', 'Sandholm Stores', 'shop', 90, -30, 44, 18, 2, 'brick', { h: 7 });
    biz('clinic', 'Seaside Surgery', 'clinic', 144, -30, 34, 18, 2, 'plaster', { h: 7 });
    biz('cafe', 'The Teapot', 'cafe', 74, 30, 16, 12, 2, 'plaster');
    biz('pub', 'The Lobster Pot', 'pub', 98, 30, 20, 12, 2, 'brick');
    biz('police', 'Sandholm Police', 'police', 130, 30, 28, 12, 2, 'brick');
    biz('cinema', 'The Pavilion', 'cinema', 156, 28, 22, 18, 3, 'plaster', { h: 11 });
    biz('hall', 'Sandholm Town Hall', 'hall', 147, 1, 30, 16, 3, 'plaster', { h: 10 });
    biz('works', 'Sandholm Rock Works', 'works', 104, -154, 62, 24, 2, 'brick', { h: 9 });
    biz('office', 'Pensions Office', 'office', 154, -154, 26, 22, 4, 'plaster');
    biz('school', 'Sandholm School', 'school', -114, -157, 72, 16, 3, 'plaster');
    biz('hospital', 'Sandholm Cottage Hospital', 'hospital', -21, -77, 54, 16, 3, 'plaster');
    biz('brigade', 'Sandholm Fire Station', 'brigade', 33, -74, 30, 14, 2, 'brick', { h: 8 });
    biz('court', 'Magistrates’ Court', 'court', 92, -74, 36, 12, 2, 'plaster', { h: 9 });
    biz('barracks', 'Coast Barracks', 'barracks', 145, -74, 38, 12, 2, 'brick');
    biz('prison', 'Headland Prison', 'prison', -143, -72, 46, 16, 3, 'brick', { h: 11 });

    outd('park', 'the Marine Gardens', 117, -111, 92, 34, { x: 117, z: -90, lane: 'z' });
    outd('pitch', 'the recreation ground', -116, -45, 56, 30, { x: -116, z: -22, lane: 'z' });
    outd('play', 'the beach playground', -122, 88, 20, 12, { x: -122, z: 72, lane: 'z' });
    outd('square', 'Bandstand Square', 98, 1, 56, 26, { x: 98, z: -17, lane: 'z' });
    outd('stop', 'the bus stop', 30, 49.6, 6, 1.4, { x: 30, z: 50, lane: 'z' });
    outd('yard', 'the school field', -114, -125, 66, 22, { x: -114, z: -139, lane: 'z' });
    outd('pier', 'the pier', 20, 139, 6, 36, { x: 19.5, z: 121, lane: 'x' });
  },
  parking(row) {
    for (const x of [-44, 6]) { row(x, -4.6, 13, 2.9, 0, 1, 0, Math.PI / 2); row(x, 31.4, 13, 2.9, 0, 1, 0, Math.PI / 2); row(x, -130.6, 13, 2.9, 0, 1, 0, Math.PI / 2); row(x, -92.6, 13, 2.9, 0, 1, 0, Math.PI / 2); }
    for (const x of [-154, -106]) { row(x, -83.6, 13, 2.9, 0, 1, 0, Math.PI / 2); row(x, 21.4, 13, 2.9, 0, 1, 0, Math.PI / 2); }
    row(72, -11.6, 13, 2.9, 0, 1, 0, Math.PI / 2); row(70, 46.4, 13, 2.9, 0, 1, 0, Math.PI / 2); row(118, 46.4, 14, 2.9, 0, 1, 0, Math.PI / 2); row(72, -83.6, 26, 2.9, 0, 1, 0, Math.PI / 2);
  },
  lamps,
};
