// Emergency services: incidents, crews and vehicles that really travel there. All state is plain data on S so it saves.
// S.units:     { id, svc, home (place id), veh, crew: [person ids], state, inc (incident id or 0), path (from roadPath, or null), t0, t1 (when it sets off and arrives), x, z, a (where it is when still) }
//              svc: police | fire | ambulance | coastguard | rescue | drugs | army. veh: police | fire | ambulance | lifeboat | rescue | van | truck | tank | prison
//              state: 'base' (parked out of sight), 'out' (lights and siren on, driving there), 'scene' (stopped there, lights on), 'back' (driving home, no lights), 'patrol' (driving about, no lights)
// S.incidents: { id, type, x, z, place, t, stage: 'reported'|'attended'|'cleared', r (cordon radius in metres, 0 = none), units: [unit ids], who: [person ids], text (one line for the player), end }
//              type: crime | raid | fire | medical | crash | collapse | flood | riot | drowning | missing | checkpoint
import { DAY } from './util.js';
export function ready(S) { } // new game, loaded save or arrival in a town: create the units, restore cordons
export function next(S) { return Infinity; } // time of the next thing that must happen exactly on time
export function tick(S) { } // called after every small step of time
export function hour(S, h) { }
export function onCrime(S, p, kind, victim) { return false; } // true if a real response takes over from the dice roll
export function plan(S, p, day, add, H) { return false; } // true if the service decides this person's day
export function pos(S, p, t, o) { return -1; } // people on duty: 0 hidden, 1 walking, 3 standing; -1 = not ours
export function unitAt(S, u, o) { return 0; } // fills o with [x, z, angle]; returns 0 when parked out of sight, 1 driving, 2 stopped at a scene
export function unitOf(S, p) { return (S.units || []).find(u => u.id === p.duty) || null; }
export function leaveTown(S) { for (const p of S.people) p.duty = 0; }
