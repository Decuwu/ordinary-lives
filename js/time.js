// How fast time runs. rate = game minutes per real second. walk = metres per game minute, car = multiplier on traffic speed.
// Real walking is about 80 m a minute. When time is sped up a little, people keep a pace the eye can follow; past an hour a second nobody is drawn walking at all.
export const SPEEDS = [
  { id: 'pause', label: 'Paused', short: '||', rate: 0 },
  { id: 'real', label: 'Real time', short: '1s', rate: 1 / 60, walk: 80, car: 28 },
  { id: '10s', label: '10 seconds a second', short: '10s', rate: 1 / 6, walk: 20, car: 4 },
  { id: '1m', label: '1 minute a second', short: '1m', rate: 1, walk: 8, car: 1.2 },
  { id: '10m', label: '10 minutes a second', short: '10m', rate: 10, walk: 8, car: 1 },
  { id: '1h', label: '1 hour a second', short: '1h', rate: 60, walk: 80, car: 20, coarse: 1 },
  { id: '1d', label: '1 day a second', short: '1d', rate: 1440, walk: 80, car: 20, coarse: 1, flat: 1 }, // flat: hold the light steady so day and night never flash
];
export const DEFAULT_SPEED = 2;
