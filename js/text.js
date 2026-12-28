// What people think and say. Lines are chosen from what is really going on in their life.
import { hash, minOf, money, hhmm, clamp } from './util.js';
import { places, flatInfo, LOCALE, TOWN, buildings } from './world.js';
import { ageOf, weight, name } from './people.js';
import { LAWS, LAW, support, show } from './laws.js';
import { DISTRICTS } from './country.js';
import * as Pol from './politics.js'; import * as Sport from './sport.js';
const ANY = ['I have had the same song in my head since Tuesday.', 'Somebody is frying onions and I want to marry them.', 'That pigeon knows something.', 'I should drink more water. I say this holding tea.', 'Was that my name? No.', 'Why do I come into rooms.', 'I miss a person I sat next to on a train once.', 'My good umbrella is on a bus somewhere, living its life.', 'One sock. Every wash, one sock.', 'I would be brilliant in a crisis. I cry at adverts.', 'There is a word for this feeling and it is not in our language.', 'New neighbours. They own a drum.', 'The bins go tomorrow. Or today. Oh no.', 'I waved at a stranger. We both have to live with it.', 'It smells like rain. It always smells like rain.', 'I could learn the accordion. Nobody could stop me.', 'My phone thinks I would like a kayak.', 'A whole orange. In one go. Like a king.', 'I said “you too” when the waiter said enjoy your meal.', 'The kettle sounds different. I will not be investigating.'];
const KIDS = ['If I hold my breath the lift goes faster.', 'I have a loose tooth and it is the best thing I own.', 'My shadow is taller than Dad.', 'I know a secret. I have told four people.', 'When I am in charge there will be no peas.', 'I can nearly whistle.', 'A snail has a house and I have to share a room.', 'I did not break it. It was already going to break.', 'My best friend is moving seats and it is a disaster.', 'I am saving up for a crocodile.', 'What if dogs think we are the pets.', 'I ate the crusts so I am basically grown up.', 'Grandad says he fought a goose. I believe him.', 'I got a sticker. For listening. ME.', 'Nobody will tell me where the moon goes.', 'I can jump off the third step. Not the fourth. Yet.', 'The dark is only the day with its eyes shut.', 'My knee has a scab shaped like Merrow.', 'I hate maths and maths hates me.', 'I am going to be a vet or a bus.', 'There is a den. You need the password.', 'Why do grown-ups sigh when they sit down.'];
const YOUNG = ['Everyone else got a manual for this.', 'I read their message eleven times. It says ok.', 'I am going to move away. Not today. Eventually.', 'My mum was married at my age. I ate cereal for dinner.', 'If they play that song tonight I will not be responsible.', 'I have two pounds and a dream.', 'I told them I was fine in a voice that was not fine.', 'Nobody actually knows what they are doing. Terrifying. Great.', 'I am too old for this playlist and too young for the next one.', 'I might cut my own hair.', 'What if this is the good bit.', 'I wrote a whole message and sent a thumb.', 'One day I will own a chair that matches another chair.', 'Everyone looks so sure when they walk.', 'Four alarms. I beat all four.', 'I should ring my nan.', 'Somebody laughed on the bus and I have decided it was at me.', 'If I start now I could be good at something by thirty.', 'My flatmate has eaten my cheese. We will speak of it never.', 'They looked. I looked. Then we both looked at a bin.', 'I miss being bored in summer.', 'I keep nearly being a different person.'];
const MID = ['I heard my father come out of my mouth this morning.', 'I sat in the car for ten minutes because it was quiet.', 'I had a list. The list is at home, being useful.', 'When did I start having opinions about bins.', 'My back has started making announcements.', 'I nearly said what I meant today.', 'Someone called me sir and I turned round to look for him.', 'I used to stay up late on purpose.', 'There are people who iron pillowcases. I think about them.', 'I had a whole plan at twenty. It was a terrible plan.', 'If I sit down now I will not get up again.', 'I have become a person with a favourite hob.', 'I still have the ticket from that night. In the drawer with the batteries.', 'It is not a mid-life anything. I just like the hat.', 'I would like one day with nothing in it.', 'I rehearsed the argument in the shower and won.', 'All my friends live in my phone now.', 'I wonder who got my old locker.', 'I should get that looked at. I will not get that looked at.', 'We were going to paint the hall. Four years ago.', 'I gave good advice today. Must try it.', 'Somewhere there is a version of me who learnt to sail.', 'I ate standing up again.', 'The good scissors have gone. This is how it starts.'];
const OLD = ['I went to three funerals in this coat. It needs a wedding.', 'They have moved the bread again.', 'I danced with a sailor once. He could not dance.', 'My knees knew about the rain before the radio did.', 'Everybody on this street is somebody new.', 'I still lay two places sometimes.', 'The doctor is about eleven years old.', 'I have outlived four kettles.', 'You could leave your door open then. We had nothing to take.', 'I talk to the photographs. They are good listeners.', 'I am not lost. I am having a look.', 'They ask how I am and then they look at their phones.', 'I have had a good idea and forgotten it. It was very good.', 'I was a terror at school. Nobody left to tell on me.', 'The tea is never hot enough anywhere.', 'I have started reading the last page first. At my age you do.', 'I remember when that was a field, and before that, when it was a better field.', 'Somebody gave me their seat. I was furious. I sat down.', 'I know all the words to songs nobody plays.', 'The young ones are kinder than we were. Nobody says so.', 'My sister and I have not spoken since the thing with the vase.', 'Every morning I wake up. It keeps surprising me.'];
export const feat = (S, p) => { const a = ageOf(p, S.day), hrs = S.laws.workDays * S.laws.workHours; return { age: a, inc: p.job ? Math.max(p.job.wage, S.laws.minWage) * hrs : a >= S.laws.pension ? 230 : 100, work: !!p.job, retired: !p.job && a >= S.laws.pension, lean: p.lean, auth: p.auth, car: p.car >= 0, kids: p.kids.length > 0, gay: p.gay, scared: !!S.dis }; };
export const moodWord = m => m > 82 ? 'Elated' : m > 70 ? 'Happy' : m > 58 ? 'Content' : m > 46 ? 'All right' : m > 34 ? 'Low' : m > 20 ? 'Miserable' : 'In despair';
const MC = [[10, 213, 86, 106], [32, 232, 131, 90], [46, 240, 180, 105], [58, 220, 212, 134], [72, 143, 211, 160], [101, 118, 206, 170]];
export const moodCol = m => { let i = 0; while (i < MC.length - 2 && MC[i + 1][0] < m) i++; const a = MC[i], b = MC[i + 1], t = clamp((m - a[0]) / (b[0] - a[0])); return `rgb(${[1, 2, 3].map(k => Math.round(a[k] + (b[k] - a[k]) * t)).join(',')})`; };
const ACT = { sleep: 'Asleep', home: 'At home', tv: 'Watching television', cook: 'Cooking', eat: 'Having a meal', work: 'Working', school: 'In class', shop: 'Shopping', pub: 'At the pub', cafe: 'In the cafe', cinema: 'Watching a film', park: LOCALE.parkAct, football: 'Playing football', play: 'Playing outside', visit: 'Visiting', study: 'Studying', clinic: 'Being treated', protest: 'Protesting', hobby: 'Busy with', jobhunt: 'Looking for work', jail: 'In prison', babysit: 'Looking after the little ones', shelter: 'Sheltering', evac: 'Evacuated', dig: 'Digging through rubble', search: 'Searching for', queue: 'Queueing for food', scavenge: 'Scavenging', tend: 'Caring for the injured', trapped: 'Trapped under rubble', camp: 'In the emergency camp', loot: 'Looting', wake: 'Getting ready', rebuild: 'Clearing and rebuilding' };
Object.assign(ACT, { ward: 'In hospital', held: 'In a police cell', court: 'In court', swim: 'In the water' }); // services and courts
ACT.vote = 'Voting';
Object.assign(ACT, { wedding: 'At a wedding', funeral: 'At a funeral', party: 'Celebrating at the pub', fair: 'Out with the crowds', market: 'Browsing the market' });
Object.assign(ACT, { // life out of doors, hospital, the law and the services
  stroll: 'Out for a stroll', dog: 'Walking the dog', run: 'Out for a run', smoke: 'Out for a smoke', natter: 'Chatting outside', playout: 'Playing out in the street', nursery: 'At nursery', club: 'At after-school club', along: 'Out with the family', playground: 'At the playground with the children', drop: 'Taking the children to nursery', pickup: 'Collecting the children',
  ward: 'In hospital', custody: 'In police custody', trial: 'On trial', duty: 'On duty', remand: 'Held on remand', visiting: 'Visiting' });
const ROUNDS = ['stroll', 'dog', 'run', 'smoke', 'natter', 'playout']; // done on the spot, so the walk there is named after the thing itself
const doorName = (p, n) => { const pl = Object.values(places).find(q => q.doors.includes(n)); if (!pl) return 'outside'; const own = p.flat >= 0 && flatInfo(p.flat).b === buildings[pl.b]; return own ? 'the front door' : 'outside ' + pl.name; };
export const placeName = (S, p, at) => !at ? '' : at === 'street' ? 'the streets' : at.startsWith('d:') ? doorName(p, +at.slice(2)) : at === 'ward' ? places.hospital.name : at === 'custody' ? places.police.name : at === 'away' ? 'outside the district' : at === 'far' ? 'home' : at === 'prison' ? 'prison' : at[0] === 'f' && /\d/.test(at[1]) ? (+at.slice(1) === p.flat ? 'home' : flatInfo(+at.slice(1)).label) : places[at] ? places[at].name : '';
export function doing(S, p) {
  if (!p.alive) return 'Died ' + (p.died || '');
  if (p.leg && ROUNDS.includes(p.goal?.act)) return ACT[p.goal.act];
  if (p.leg) { const to = p.goal, n = placeName(S, p, to.place); if (p.leg.k === 'wait') return 'Waiting for the bus'; return (S.dis && S.dis.phase === 'impact' ? 'Running' : p.leg.k === 'drive' ? 'Driving' : 'Walking') + (n === 'home' ? ' home' : n === 'outside the district' ? to.act === 'evac' ? ' out of the district' : ' to work' : ' to ' + n); }
  if (p.act === 'trapped' && S.dis?.type === 'tsunami') return 'Stranded, waiting for a boat'; if (p.act === 'hobby') return 'Busy with ' + p.hob[0]; if (p.act === 'search') return 'Searching for ' + (S.byId.get(p.seek)?.fn || 'family'); if (p.act === 'work' && p.job) return `Working at ${p.job.emp}`; if (p.act === 'home') return p.need.energy < 30 ? 'Resting at home' : 'At home'; if (p.act === 'visit') return 'Visiting ' + placeName(S, p, p.at); return ACT[p.act] || 'At home';
}
const kid = a => a < 13;
const said = new WeakMap(); // what each person has thought lately, so nobody goes round in circles
const acting = p => !p.leg ? p.act : ROUNDS.includes(p.goal?.act) ? p.goal.act : 'moving';
export function thought(S, p) {
  const m = said.get(p) || { old: [] }, key = Math.floor(S.t / 45) + acting(p) + p.mem.length + (S.dis?.phase || ''); if (m.key === key) return m.text; const text = think(S, p, m.old);
  m.key = key; m.text = text; m.old.push(text); if (m.old.length > 40) m.old.shift(); said.set(p, m); return text;
}
function think(S, p, old) {
  const act = acting(p);
  const a = ageOf(p, S.day), slot = Math.floor(S.t / 45), h = i => hash(p.id * 31 + i, slot), c = [], add = (w, ...s) => c.push([w, s]); // weights + phrasings
  if (a < 3) return ['Ba. Ba ba.', '*sucks thumb*', 'Mama?', 'No!', 'Light! Light!'][Math.floor(h(9) * 5)];
  if (a < 6 && !S.dis && p.act !== 'sleep') return p.act === 'nursery' && h(7) < .6 ? ['I had the red apron. ME.', 'Milo ate the glue. I am telling everybody.', 'We did painting. Mine is a horse. Or a bus.', 'Nap time is a trick.'][Math.floor(h(9) * 4)] : ['Why is the moon following us?', 'I am a dinosaur.', 'Mum said five more minutes. How long is a minutes?', 'I want the red cup.', 'There is a worm. I will call him Dave.', 'When I’m big I’ll drive the bus.', 'I’m not tired. I’m NOT.', 'What’s under the garages?'][Math.floor(h(9) * 8)];
  const n = p.need, L = S.laws, C = S.country, f = feat(S, p), N = id => S.byId.get(+id);
  if (p.act === 'sleep' && !p.leg) { const m = p.mem.length ? p.mem[Math.floor(h(4) * p.mem.length)] : null; return m && h(5) > .5 ? `Dreaming about this: “${m.s}”` : ['Zzz…', 'Dreaming about flying over the estate.', 'Dreaming of a kitchen that keeps getting longer.', 'Deep asleep.', 'Dreaming they are late for something.'][Math.floor(h(6) * 5)]; }
  if (S.dis) { const D = S.dis;
    if (D.phase === 'warning' && p.news.dis) add(9, 'They say it will hit us. Us, of all places.', p.act === 'evac' ? 'I hope I locked the door. Stupid thing to worry about.' : p.brave ? S.dis.type === 'tsunami' ? 'I’ve lived by the sea my whole life. It’s only water.' : 'I am not leaving my home for a rock.' : 'What do you even pack?', S.dis.type === 'tsunami' ? 'Why has the sea gone so quiet?' : 'I keep looking up.', kid(a) ? 'Mum said not to look scared. I am not scared.' : 'Need to make sure everyone I love knows.');
    if (D.phase === 'after') { if (p.trapped && S.dis.type === 'tsunami') add(20, 'Something with an engine. Over here! OVER HERE!', 'So cold. Don’t sleep. Don’t sleep.', 'The water has stopped rising. I think it has stopped.'); else if (p.trapped) add(20, 'I can hear someone digging. Please keep digging.', 'It is so dark. Keep breathing.', 'If I tap on the pipe, someone will hear.'); if (p.hurt > 30) add(9, 'It hurts when I breathe in.', 'The bandage needs changing and there are no more bandages.'); if (p.flat < 0) add(7, 'Everything I owned was in that flat.', 'I would give anything for my own bed.', 'Forty people snoring in one room.'); if (n.food < 35) add(8, 'I gave my last tin to the family next door. I think it was right.', 'My stomach will not shut up.', 'One meal a day. That is the rule now.'); if (S.util.power < .4) add(3, 'You forget how dark dark is.', 'Candles. Like my grandmother used to do.'); add(4, S.dis.type === 'tsunami' ? 'Everything smells of the sea now. Even the bread.' : 'I keep hearing that sound.', 'People are being kinder than I expected.', 'We will build it back. We have to.', 'Every siren makes me flinch.'); }
  }
  if (S.dis?.phase === 'impact' && S.dis.type === 'tsunami') add(30, 'Higher. Get higher.', 'It’s still coming. How is it still coming?', 'There was a car. There was someone in the car.', 'Hold on to me. Don’t let go of me.');
  if (p.jail) add(12, `${p.jail} more days in here.`, 'The walls are the colour of old teeth.', 'I had it coming. Doesn’t make it shorter.');
  if (p.ill) add(6, `This ${p.ill.n} is wearing me out.`, 'I just want to lie down.', kid(a) ? 'My tummy feels horrible.' : 'Should I see the doctor, or is that making a fuss?');
  if (n.food < 28) add(4.5, 'I am starving.', 'Need to eat something. Anything.', 'Can’t think straight until I’ve eaten.'); if (n.energy < 22) add(4, 'I could fall asleep standing up.', 'My eyes are closing on their own.', 'Too tired for this.');
  if (n.social < 22) add(4, 'I haven’t had a real conversation in days.', 'Does anyone notice when I’m not there?', 'I should ring someone.'); if (n.fun < 20) add(3, 'Every day is the same day.', 'When did I last do something just for me?', kid(a) ? 'I’m sooo bored.' : 'I need a laugh.');
  if (a >= 18) {
    if (p.money < 0) add(6, `I owe ${money(-p.money)}. I can feel it when I wake up.`, 'If the card gets declined again I will die of shame.', 'Which bill can wait?'); else if (p.money < 150) add(3.5, `${money(p.money)} until I get paid. Fine. It’s fine.`, 'Own-brand everything this week.'); else if (p.money > 40000) add(1.2, 'I have enough. So why do I keep checking the balance?', 'Maybe a place by the sea at Sandholm.');
    if (!p.job && a < L.pension && !p.kids.some(k => N(k) && ageOf(N(k), S.day) < 3)) add(4, 'Another day, another form.', 'They said they would call. They never call.', 'I am good at things. Someone must need things done.');
    if (p.job && act === 'work') add(2.5, `Is it ${hhmm((L.workStart + p.job.shift + L.workHours) * 60)} yet?`, p.job.perf > 72 ? 'I think they’ve noticed how hard I’m working.' : 'If the boss walks past, look busy.', p.job.perf < 35 ? 'One more mistake and I’m out.' : 'Actually, today isn’t going badly.', `Nobody tells you what being ${/^[aeiou]/i.test(p.job.title) ? 'an' : 'a'} ${p.job.title.toLowerCase()} is really like.`);
    if (C.prices > 1.12) add(2.5, 'How is bread that much now?', 'I put the butter back. Butter!'); if (C.reliable < .75) add(2.5, 'If the lights go out again I’m writing to someone.', 'Charged everything, just in case.');
  } else if (act === 'school') add(3, 'What does the teacher even mean?', 'I knew that one! I should have put my hand up.', 'Seven more minutes. Six minutes and fifty nine seconds.', L.edu < 60 ? 'Our books have pages missing.' : 'Science is actually good today.');
  const big = p.mem.filter(e => weight(S, e) > 3); if (big.length) { const e = big[Math.floor(h(12) * big.length)], w = weight(S, e), ago = (S.t - e.t) / 1440; add(1.6 + Math.min(6, w * .22), ago < 1.2 ? (e.v > 0 ? `Still smiling. ${e.s}` : `Can’t stop thinking about it. ${e.s}`) : e.v > 0 ? [`I think about this a lot: ${e.s}`, `Funny what comes back to you. ${e.s}`, e.s][Math.floor(h(13) * 3)] : [`It still stings. ${e.s}`, `I keep going over it. ${e.s}`, e.s][Math.floor(h(13) * 3)]); }
  const rel = Object.entries(p.rel); if (rel.length) { const [id, r] = rel[Math.floor(h(2) * rel.length)], q = N(id); if (q && q.alive && ageOf(q, S.day) > 2) {
    if (r.k === 'partner') add(1.8, ...(r.a > 60 ? [`I still get a little jump when ${q.fn} walks in.`, `${q.fn} was humming this morning. Good sign.`] : r.a > 25 ? [`${q.fn} and I should talk more.`] : [`${q.fn} and I haven’t laughed together in ages.`, `Maybe ${q.fn} would be happier without me.`])); else if (r.a > 55) add(1.4, `I should see ${q.fn} soon.`, `${q.fn} always knows what to say.`); else if (r.a < -30) add(1.7, `If I see ${q.fn} today I’m crossing the road.`, `${q.fn}. Honestly. ${q.fn}.`); if (r.k === 'family' && q.mood < 35 && a > 12) add(3.2, `I’m worried about ${q.fn}.`, `${q.fn} says everything’s fine. It isn’t.`); } }
  if (a > 14) for (const l of LAWS) if (L[l.id] !== l.def) { const s = support(l.id, f, L[l.id]); if (Math.abs(s) > .22 && h(l.id.length * 7 + l.id.charCodeAt(0)) > .55) add(Math.abs(s) * 3, `${l.name}: ${show(l, L[l.id]).toLowerCase()}. ${s > 0 ? ['About time.', 'Someone up there is listening.', 'I’d vote for that twice.'][Math.floor(h(3) * 3)] : ['Who thought that was a good idea?', 'They’ve never had to live like us.', 'I’ll be at the next protest, I swear.'][Math.floor(h(3) * 3)]}`); }
  const W = S.weather, m = minOf(S.t); if (p.leg || places[p.at]?.out) { if (W.k === 'rain') add(2, 'My socks are wet.', 'It’s only water.'); if (W.k === 'snow') add(2.4, kid(a) ? 'Snow! Snow! Snow!' : 'It’s pretty until you have to walk in it.', 'The whole estate has gone quiet.'); if (W.temp > 24) add(1.5, 'Too hot for concrete.'); if (!L.lamps && (m > 1200 || m < 360)) add(3, 'I can’t see my own feet out here.'); if (m > 1000 && m < 1180) add(1.4, 'Look at that light on the windows.'); if (act === 'work') add(1, 'Nearly there.'); }
  { const G = kid(a) ? KIDS : a > 66 ? OLD : a < 25 ? YOUNG : MID, k = Math.floor(h(31) * G.length); add(1.9, G[k], G[(k + 7) % G.length], G[(k + 19) % G.length]); add(1.2, ANY[Math.floor(h(33) * ANY.length)], ANY[Math.floor(h(34) * ANY.length)]); }
  add(.7, p.tr.curious > .6 ? 'Who lives behind all those windows?' : 'Did I leave the iron on?', p.tr.calm < .35 ? 'Something is going to go wrong today. I can feel it.' : 'Today is an all right sort of day.', `I should spend more time on ${p.hob[0]}.`, kid(a) ? 'If I step on the cracks I lose.' : 'What’s for tea?', p.tr.out > .65 ? 'I wonder who’s about.' : 'Lovely and quiet.', p.mood > 72 ? 'Life is good, isn’t it?' : p.mood < 35 ? 'What is the point of any of it?' : 'Mustn’t grumble.');
  more(S, p, a, add);
  outAndAbout(S, p, a, add);
  c.forEach(x => x[0] *= .6 + h(x[1][0].length) * .8); for (const x of c) { const f = x[1].filter(l => !old.includes(l)); if (f.length) x[1] = f; else x[0] *= .03; } const tot = c.reduce((s, x) => s + x[0] * x[0], 0); let r = h(1) * tot; for (const x of c) { r -= x[0] * x[0]; if (r <= 0) return x[1][Math.floor(h(8) * x[1].length)]; } return c[0][1][0];
}
export function traits(p) { const t = p.tr, o = []; const v = [[t.out, 'outgoing', 'shy'], [t.kind, 'kind', 'cold'], [t.calm, 'calm', 'anxious'], [t.disc, 'disciplined', 'impulsive'], [t.curious, 'curious', 'set in their ways']]; v.sort((a, b) => Math.abs(b[0] - .5) - Math.abs(a[0] - .5)); for (const x of v.slice(0, 3)) o.push(x[0] > .5 ? x[1] : x[2]); return o; }
export function relWord(S, p, q, r) {
  if (p.partner === q.id) return p.married ? (q.sex === 'f' ? 'Wife' : 'Husband') : 'Partner'; if (p.par.includes(q.id)) return q.sex === 'f' ? 'Mum' : 'Dad'; if (p.kids.includes(q.id)) return q.sex === 'f' ? 'Daughter' : 'Son';
  if (p.par.length && p.par.some(x => q.par.includes(x))) return q.sex === 'f' ? 'Sister' : 'Brother'; if (r.k === 'ex') return 'Ex'; return r.a > 70 ? 'Close friend' : r.a > 28 ? 'Friend' : r.a > -15 ? 'Acquaintance' : r.a > -50 ? 'Dislikes' : 'Enemy';
}
export function opinion(S, p, q, r) { const m = [...p.mem].reverse().find(e => e.who === q.id); if (m) return m.s; return r.a > 70 ? 'Would do anything for them.' : r.a > 45 ? 'Good company. Trusts them.' : r.a > 15 ? 'Gets on with them well enough.' : r.a > -15 ? 'Hasn’t made up their mind.' : r.a > -45 ? 'Finds them hard work.' : 'Can’t stand them.'; }
export function lawViews(S, p) { const f = feat(S, p); return LAWS.map(l => ({ l, s: support(l.id, f, S.laws[l.id]) })).filter(x => S.laws[x.l.id] !== x.l.def && Math.abs(x.s) > .12).sort((a, b) => Math.abs(b.s) - Math.abs(a.s)).slice(0, 5); }

// ---- thoughts about politics, football and the rest of a life. All of them hang on something that is really so.
function more(S, p, a, add) {
  if (a < 7 || p.act === 'sleep' || S.dis) return;
  const L = S.laws, W = S.weather, f = hash(p.id, Math.floor(S.t / 90)), club = Sport.clubOf(S, p), keen = p.hob.includes('football');
  const hall = places.hall.name, pub = places.pub.name;
  // their club
  if (club >= 0) {
    const us = Sport.clubName(club), l = Sport.last(S, club), n = Sport.next(S, club), t = Sport.table(S), pos = t.findIndex(c => c.club === club), w = keen ? 1.8 : .7;
    if (l && l.f > l.a) add(w, `${l.f}-${l.a} against ${DISTRICTS[l.opp].n}. I keep replaying it.`, `Winning suits us. I could get used to it.`);
    if (l && l.f < l.a) add(w, `How do you concede ${l.a} to ${DISTRICTS[l.opp].n}?`, `That ${DISTRICTS[l.opp].n} result is still sat on my chest.`);
    if (n && n.day - S.day <= 2) add(w * 1.4, n.day === S.day ? `${DISTRICTS[n.opp].n} this afternoon. Lucky socks are on.` : `${DISTRICTS[n.opp].n} on Saturday. I’ve a bad feeling and a good feeling.`, `If we lose to ${DISTRICTS[n.opp].n} I’m taking up ${p.hob[0] === 'football' ? 'bowls' : p.hob[0]} full time.`);
    if (t[pos].p > 3 && pos < 3) add(w, pos ? `${us} are ${pos + 1}${pos === 1 ? 'nd' : 'rd'}. Don’t say anything. Don’t jinx it.` : `Top of the table. I have screenshotted it in case.`);
    if (t[pos].p > 3 && pos > 8) add(w, `${us}, ${pos + 1}th. Somebody has to hold everyone else up.`, `My dad supported them, so now I suffer. That’s how it works.`);
  }
  // money
  if (a >= 18) {
    if (p.money > 8000 && p.money <= 40000) add(.8, `There’s ${money(p.money)} in the account. I still check the price of beans.`, 'I could fix the boiler and not flinch. Luxury.');
    if (p.money < 150 && p.kids.length) add(3, 'The kids need shoes. Shoes are a month from now.', 'I said I’d already eaten. It’s what you say.');
    if (p.money < 150 && !p.job) add(2, 'I walked rather than pay the fare. It’s good for me, apparently.');
    if (p.money >= 150 && p.money < 600 && p.job) add(.9, 'One broken washing machine from trouble.', 'Payday, then rent, then a very short party.');
  }
  // work
  if (p.job) {
    const J = p.job.title, here = acting(p) === 'work', q = { 'Baker': ['I smell of bread. People smile at me and don’t know why.', 'Up before the birds. The birds look surprised.'], 'Pharmacist': ['Told the same man not to take those with drink. He nodded. He will.'], 'Porter': ['Pushed a bed nine miles today, by my reckoning.'], 'Kitchen porter': ['My hands have been in water since morning. They belong to someone older.'], 'Registrar': ['Two births and a wedding before lunch. Somebody cried at each.'], 'Payroll clerk': ['If I get one decimal wrong, three hundred people find out on Friday.'], 'School librarian': ['A child returned a book with a crisp in it as a bookmark.'], 'Electrical fitter': ['Checked it was dead. Checked again. Still checked a third time.'], 'Refuse collector': ['You learn a street by what it throws away.'], 'Postal worker': ['That dog at number nine has been waiting all week for me.'], 'Window cleaner': ['From a ladder you see who hasn’t got up yet.'], 'Vet': ['A rabbit bit me and its owner apologised for it, formally.'] }[J];
    if (q) add(here ? 2.5 : .8, ...q);
    if (here && S.t / 1440 % 7 >= 5) add(1.2, 'Working the weekend. Everyone outside looks so pleased with themselves.');
    if (S.day - p.job.since < 7) add(2, `Still new at ${p.job.emp}. I don’t know where the mugs live.`);
    if (S.day - p.job.since > 250) add(.8, `I’ve been at ${p.job.emp} long enough to be asked where things are.`);
  }
  // the state of the country, and what they own
  const C = S.country, E = (S.nat?.ev || []).map(e => e.k), here2 = acting(p);
  if (a >= 16) {
    if ((C.living ?? 100) < 80) add(3, 'Everything in the shop is smaller and costs more.', 'We used to have biscuits in the good tin.', 'My wages arrive and leave on the same day.', 'Half the shelves were empty and nobody even looked surprised.');
    if ((C.homes ?? 100) < 80) add(p.own ? .6 : 2.4, 'Forty people came to see one flat.', 'The landlord says he will fix the damp when the law lets him charge for it.', 'We would move, if there was anywhere to move to.');
    if ((C.serv ?? 1) < .8) add(2.4, 'Rang the doctor. The doctor has been cut.', 'The library is open on Tuesdays now. Some Tuesdays.', 'I waited two hours for a policeman and then he apologised.');
    if (C.unrest > 30) add(1.4 + C.unrest / 40, p.auth > .1 ? 'All this shouting. Somebody needs to get a grip.' : 'I kept my old marching boots. Good.', 'Everyone at work is saying it now, out loud.', C.unrest > 60 ? 'Something is going to break. You can smell it.' : 'People are not just grumbling any more.');
    if (S.nat?.strike) add(1.6, 'Good luck to the strikers. I just wish it was less inconvenient.', 'No idea who to be cross with about this strike.');
    if (S.nat?.council > S.day) add(3, 'A council of citizens. My neighbour is on it. My neighbour.', 'Nobody knows the rules this week. It is oddly peaceful.');
    if (E.includes('gas')) add(1.4, 'One radiator. We all live in the room with the radiator.'); if (E.includes('bank')) add(1.4, 'Took some money out. Put it in the teapot. Moved the teapot.'); if (E.includes('scandal')) add(1.2, 'They are all at it. The kitchen was nice, though.'); if (E.includes('blight')) add(1.2, 'Eight pounds for a bag of potatoes. Potatoes!'); if (E.includes('cup')) add(2, 'I am still hoarse. Worth it.', 'I hugged a traffic warden.'); if (E.includes('boom') && p.job) add(.5, 'Overtime again. I have forgotten what my sofa looks like.');
  }
  if (p.own) add(.7, 'I own this wall. I tapped it this morning, just to check.', p.own.left ? `Still ${money(p.own.left)} to go. Then it is really ours.` : 'No mortgage. I say it to myself on the stairs.'); else if (a > 26 && a < 45 && p.money > 1500) add(.7, 'If I skip lunch for nine years I can have a front door.');
  if (p.biz && places[p.biz]) add(2, `${places[p.biz].name} is mine, so I am never really off.`, 'I counted the till twice. Same answer. Shame.'); if (p.aff && a > 20) add(2.4, 'My phone buzzed and my heart stopped.', 'I am not this person. Except on Thursdays.');
  if (here2 === 'playground') add(4, 'Push me higher, they say. My arms gave up ten minutes ago.', 'Every parent here is asleep with their eyes open.'); if (here2 === 'drop') add(4, 'Shoes on the right feet. Mostly.', 'They waved, then forgot I existed. Good. I think.'); if (here2 === 'pickup') add(4, 'What did you do today? Nothing. Every day, nothing.');
  // family
  const kids = p.kids.map(i => S.byId.get(i)).filter(k => k && k.alive), mum = p.par.map(i => S.byId.get(i)).find(q => q && q.alive);
  if (kids.length) { const k = kids[Math.floor(f * kids.length)], ka = ageOf(k, S.day); if (ka < 4) add(1.8, `${k.fn} woke at four to tell me about a spoon.`, `${k.fn} is asleep. I should be. I’m just looking.`); else if (ka < 12) add(1.4, `${k.fn} asked what happens when you die, on the way to get milk.`, `Have I still got ${k.fn}’s permission slip? Where?`); else if (ka < 18) add(1.4, `${k.fn} said “fine”. That’s the whole report.`, `${k.fn} is taller than me and pretending not to enjoy it.`); else add(.8, `${k.fn} hasn’t rung. I’m not counting. It’s nine days.`); }
  if (mum && a >= 18 && mum.flat !== p.flat) add(.8, `I owe ${mum.fn} a visit. And a casserole dish.`);
  if (p.partner && kids.length && p.need.energy < 40) add(1.2, 'We’ve talked about nothing but bins and pick-up times all week.');
  // hobbies
  const H = { football: 'My left boot has given up. The right is thinking about it.', cooking: 'Too much cumin. Or not enough. There’s no third option.', reading: 'One more chapter is a lie I tell kindly.', gaming: 'Just need to get past that bit and then bed.', gardening: W.k === 'rain' ? 'Good. That saves me doing the pots.' : 'The tomatoes are sulking.', painting: 'Mixed the exact grey of the flats. Felt odd about it.', running: W.k === 'rain' || W.temp < 3 ? 'Running in this is a character flaw.' : 'My knees have opinions about yesterday.', chess: 'I should never have moved that bishop.', guitar: 'I can play the first half of nine songs.', fishing: 'Caught nothing for three hours. Marvellous.', photography: 'The light went while I was finding the lens cap.', baking: 'The middle sank. I’m calling it a pudding.', knitting: 'This scarf is now long enough for a horse.', cycling: L.cars && L.speed > 35 ? 'They pass so close I can read their receipts.' : 'Downhill all the way there. I forgot about back.', birdwatching: 'Saw something with a yellow bit. That narrows it to hundreds.', films: 'I want to have seen it, not sit through it again.' }[p.hob[0]];
  if (H) add(1.1, H);
  // weather
  if (W.k === 'fog') add(1.2, 'Can’t see the end of the road. Could be anything there.');
  if (W.k === 'rain') add(.7, 'The washing was nearly dry. Nearly.');
  if (W.temp < 1) add(.8, 'The cold gets in through the window frames and sits down.', 'My breath came out in the bedroom.', 'Two jumpers and a dressing gown. Elegant.');
  if (W.temp > 20 && W.k === 'clear') add(1.2, 'Everyone’s got their arms out. We aren’t used to it.');
  // laws as they stand
  if (a >= 16) {
    if (L.workDays < 5 && p.job) add(1.6, `${L.workDays} days on. I’ve started noticing what day the bins go.`);
    if (L.workDays > 5 && p.job) add(1.8, `${L.workDays} days a week. My own flat thinks I’m a visitor.`);
    if (L.incomeTax > 40 && p.job) add(1.8, 'I read my payslip twice and it didn’t improve.');
    if (L.minWage > 17 && p.job) add(1, 'The new rate’s in. So are new prices on everything.');
    if (L.pension > 70 && a > 55) add(2, `${L.pension} before I can stop. My back would like a word.`);
    if (L.curfew) add(1.4, 'Looked at the clock three times walking home. Grown adults.');
    if (L.pubClose < 22 && a >= L.alcoholAge) add(1.2, `Last orders at ${pub} before the evening’s got its shoes off.`);
    if (!L.cars) add(1, 'No cars. You can hear people’s keys.');
    if (L.coal > 55) add(1.2, 'Wiped the sill and the cloth came up black.');
    if (L.health < 70) add(1.4, 'Three weeks for an appointment. I’ll either be better or not.');
    if (L.defence > 110) add(.7, 'They tested the siren again. My tea went everywhere.');
  }
  // politics
  if (a >= (L.voteAge ?? 18)) {
    const k = p.vote >= 0 ? p.vote : Pol.intention(S, p), q = Pol.PARTIES[k], P = Pol.ensure(S), g = Pol.PARTIES[P.gov];
    if (q && Pol.campaign(S)) {
      if (S.day === P.next) add(5, p.voted === P.next ? 'Voted. Now there’s nothing to do but mind.' : `Must get to ${hall} before it shuts.`, `${q.n}. I’m nearly sure. ${q.leader} had better mean it.`);
      else if (hash(p.id, S.day + 9) < .4) add(1.5, `Another leaflet. ${Pol.PARTIES[(k + 1) % 4].leader} looks so sincere on it that it’s gone in the recycling.`, `I’m for ${q.n} this time. Don’t tell my family.`, `${q.leader} was on again. I shouted “yes” at a radio.`, 'They all want the same cross in different boxes.');
    } else if (g) {
      if (k === P.gov) add(1, `Say what you like, ${g.n} are trying.`, `I voted for ${g.n}. I’m keeping the receipt.`); else add(1, `${g.leader} on the news again. Muted it.`, `It’d be different under ${q.n}. Probably. Somewhat.`);
      if (P.prop) add(1.6, `${g.n} want to change ${LAW[P.prop.id].name.toLowerCase()}. Will it actually happen?`);
    } else if (P.next - S.day < 20) add(1, 'Election soon. I should probably find out what any of them are for.');
  }
}

// ---- what goes through your head outside, in a ward or a cell, and in the town you live in
const OUT = {
  stroll: ['Just round the block. Maybe twice.', 'Fresh air. It was free last time I checked.', 'Every window has the telly on.'],
  dog: ['That’s the same lamp post. Every single day.', 'Who is walking who here?', 'Come on. It’s only a crisp packet.'],
  run: ['One more lamp post, then I’ll stop. Liar.', 'My lungs would like a word.', 'Look at me. Running. Voluntarily.'],
  smoke: ['I really am giving these up.', 'Five minutes where nobody wants anything.', 'Cold out. Worth it.'],
  natter: ['I only came out to put the bins round.', 'Twenty minutes on the step and we haven’t said goodbye once.', 'You’ll never guess who’s moved in.'],
  playout: ['Car! Everyone off the road!', 'Five more minutes, I’m counting slowly.', 'That was never out. NEVER.'],
  ward: ['The lights never fully go off in here.', 'A nurse remembered my name. Silly how much that helps.', 'When can I go home?'],
  custody: ['They’ve taken my phone off me.', 'The clock in here is definitely slow.', 'I should have just walked away.'],
  trial: ['Stand up straight. Look at the judge. Breathe.', 'They say my name like it’s somebody else’s.'],
  wedding: ['Don’t cry. Don’t cry. I’m crying.', 'She looks so happy it hurts my teeth.', 'I give the cake ten out of ten.'],
  funeral: ['I keep expecting them to walk in late.', 'Somebody should have worn a brighter tie. They’d have liked that.'],
  party: ['Who let Grandad near the music?', 'My shoes came off an hour ago.'],
  fair: ['One more go. I nearly had it.', 'Everyone I’ve ever met is here.', 'I can smell onions frying. I’m lost to it.'],
  market: ['Three for a pound. Do I need three? No.', 'He says they’re fresh. He said that last week.'],
  duty: ['Radio’s quiet. I don’t trust it.', 'You never know what the next call is.', 'Boots on, head clear.'],
};
const TOWN_LINES = {
  0: ['Steelworks has been humming since before I was born.', 'You can see my window from the bus stop. I checked.', 'Every block looks the same until you live in one.', 'The lift is working. Tell everybody.', 'My granddad poured the steel in that bridge.', 'At night the furnace makes the clouds go orange.', 'Third floor has a new carpet. We are all very jealous.', 'You can hear three televisions and one argument from my balcony.', 'The estate has a hum. You only notice it when you go away.', 'Somebody has planted roses by the garages. Actual roses.'],
  1: ['The dome catches the light and I still stop to look.', 'Another motorcade. I only wanted to cross the road.', 'Ministers walk past my door and not one says good morning.', 'The river smells of rain and old coins today.'],
  3: ['Gulls. Always the gulls.', 'You can set your watch by the ferry. A slow watch.'],
  5: ['Washing out, then the works let off. Grey again.', 'The shunting wakes me up less than the silence would.', 'Half the street works where I work.', 'You can tell the time by which chimney’s going.'],
  6: ['I came here for the sea air. Forty years ago.', 'The big wheel’s turning. Summer isn’t quite over.', 'A gull has had my chips. The whole portion.', 'Nobody hurries on the promenade. It’s a rule.'],
  9: ['That tower has more glass than I’ve had hot dinners.', 'Everyone here walks as if they’re late.', 'The monorail goes past my eye line. I wave. Nobody waves.', 'A coffee costs what my gran earned in a morning.'],
};
function outAndAbout(S, p, a, add) {
  if (a < 7 || p.act === 'sleep' || S.dis) return;
  const act = acting(p); if (OUT[act]) add(5, ...OUT[act]);
  if (TOWN_LINES[TOWN] && hash(p.id, Math.floor(S.t / 200)) < .4) add(.9, ...TOWN_LINES[TOWN]);
}
