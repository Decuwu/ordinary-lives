// The time controls in the dock. G.speed is the chosen speed, SPEEDS the list, G.trueRate what is really being reached, G.slowed() whether it falls short.
// Also the two settings rows in the game menu: the miniature look and sound.
import { SPEEDS } from './time.js';
import { postOn, setPost } from './post.js';
import * as Audio from './audio.js';

const SHORT = ['', 'Real', '10 s', '1 m', '10 m', '1 h', '1 d'];
let hide = 0, line = null, speed = -1, last = 0, count = 0, showing = false, rate = 0;

export function build(G) {
  const el = document.querySelector('#speed'), btn = (i, inner) => `<button data-s="${i}" aria-label="${SPEEDS[i].label}" aria-pressed="${i === G.speed}">${inner}</button>`;
  el.innerHTML = `<p id="rate"></p><div class="bar2">${btn(0, '<svg class="pause" viewBox="0 0 24 24"><path d="M9 6v12M15 6v12"/></svg><svg class="play" viewBox="0 0 24 24"><path d="M8 5l11 7-11 7z"/></svg>')}<div class="scale">${SPEEDS.slice(1).map((s, i) => btn(i + 1, `<span>${SHORT[i + 1]}</span><i></i>`)).join('')}</div></div>`;
  line = el.querySelector('#rate');
  // pressing pause while paused starts time again at the speed it had
  el.addEventListener('click', e => { const b = e.target.closest('[data-s]'); if (!b) return; if (+b.dataset.s === 0 && G.speed === 0 && speed === 0) { e.stopPropagation(); G.setSpeed(G.last); } queueMicrotask(() => update(G)); });
  import('./ui.js').then(m => Object.assign(m.ACTS, {
    look: ui => { setPost(!postOn()); ui.G.V.dirty = true; ui.render(1); },
    sound: ui => { Audio.toggle(!Audio.isOn()); ui.render(1); },
  }));
  speed = -1; update(G);
}
const say = (n, unit) => `${n} ${unit}${n === 1 ? '' : 's'}`;
const words = r => r < .95 ? say(Math.max(1, Math.round(r * 60)), 'second') : r < 59 ? say(Math.round(r), 'minute') : r < 1400 ? say(Math.round(r / 60), 'hour') : say(Math.round(r / 144) / 10, 'day');

export function update(G) { // a few times a second
  if (!line) return; const now = performance.now();
  if (G.speed !== speed) { speed = G.speed; count = 0; showing = false; rate = 0; last = now; write(); line.classList.add('show'); clearTimeout(hide); hide = setTimeout(() => line.classList.remove('show'), 1800); return; }
  if (now - last < 1000) return; last = now;
  // two slow seconds in a row before saying so, and two good ones before taking it back
  const slow = G.speed > 0 && G.slowed(); count = slow ? Math.min(2, count + 1) : Math.max(0, count - 1); showing = showing ? count > 0 : count > 1;
  if (slow && (!rate || Math.abs(G.trueRate - rate) > rate * .12)) rate = G.trueRate;
  write();
}
function write() {
  const s = SPEEDS[speed], text = showing ? `Running at ${words(rate)} a second` : s.label; if (line.textContent !== text) line.textContent = text; line.classList.toggle('slow', showing);
}
export function settingsHtml() {
  const row = (a, on, title, sub) => `<button class="row" data-a="${a}" aria-pressed="${on}"><span>${title}<small>${sub}</small></span><span class="switch"><i></i>${on ? 'On' : 'Off'}</span></button>`;
  return '<h3>Looks and sound</h3>' + row('look', postOn(), 'Miniature look', 'Soft focus near the edges and a glow after dark. Turn it off if your phone is slow.') + row('sound', Audio.isOn(), 'Sound', 'The town, the weather and passing sirens. All made on your device.');
}
