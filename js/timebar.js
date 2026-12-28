// The time controls in the dock. G.speed is the chosen speed, SPEEDS the list, G.trueRate what is really being reached, G.slowed() whether it falls short.
import { SPEEDS } from './time.js';
export function build(G) { document.querySelector('#speed').innerHTML = SPEEDS.map((s, i) => `<button data-s="${i}" aria-label="${s.label}">${i ? s.short : '<svg viewBox="0 0 24 24"><path d="M9 6v12M15 6v12"/></svg>'}</button>`).join(''); }
export function update(G) { } // a few times a second
