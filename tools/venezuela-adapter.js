'use strict';
// Lends the Venezuela courts to the game, on the preview page and in the checks only.
// js/venues.js keeps its drawings to itself, so this puts eight more venues next to them
// for as long as the page is open. FS.VENUE_ORDER stays as it is: no menu and no online
// game can pick one. docs/legends/venezuela-interface.md. Development only.
(function () {
  const FS = window.FS;
  // Until js/chapters/venezuela-courts.js is there: Rio's picture under another name.
  const SPARE = {
    ccs: { key: 'ccs', name: 'CARACAS', sub: 'El patio', blurb: 'A patio under the cable cars', surface: 'Painted concrete' },
    ccn: { key: 'ccn', name: 'CARACAS', sub: 'El patio, de noche', blurb: 'The same patio at night', surface: 'Painted concrete' },
    mer: { key: 'mer', name: 'MÉRIDA', sub: 'La última estación', blurb: 'A court above the clouds', surface: 'Mountain stone' },
    yaq: { key: 'yaq', name: 'EL YAQUE', sub: 'La playa', blurb: 'A beach court at noon', surface: 'Packed sand' },
    mar: { key: 'mar', name: 'LAKE MARACAIBO', sub: 'El muelle', blurb: 'A wooden pier in a storm', surface: 'Wooden boards' },
    azo: { key: 'azo', name: 'CARACAS', sub: 'La azotea', blurb: 'A lit rooftop over the city', surface: 'Rubber tiles' },
    can: { key: 'can', name: 'CANAIMA', sub: 'La ribera', blurb: 'A riverside pitch at dusk', surface: 'Short grass' },
    sal: { key: 'sal', name: 'CANAIMA', sub: 'La Cascada', blurb: 'A riverside pitch at dawn', surface: 'Short grass' },
  };
  const courts = () => FS.VenezuelaCourts;
  const mine = (courts() && courts().VENUES) || {};
  for (const k of Object.keys(SPARE)) FS.VENUES[k] = Object.assign({}, FS.VENUES.rio, SPARE[k], mine[k]);

  const SEED = { ccs: 58, ccn: 58, mer: 58, mar: 58, yaq: 58, azo: 58, can: 8, sal: 8 }; // the patio is the same patio at night
  const K = 2; // painted at double size, as js/venues.js does
  const cache = {};
  let size = 0;
  const get = FS.Venues.get;
  FS.Venues.get = function (key) {
    if (!SPARE[key]) return get.call(this, key);
    if (!courts()) return get.call(this, 'rio');
    if (size !== FS.PITCH.size) {
      for (const k of Object.keys(cache)) delete cache[k];
      size = FS.PITCH.size;
    }
    if (!cache[key]) {
      const c = document.createElement('canvas');
      c.width = FS.W * K;
      c.height = FS.H * K;
      const ctx = c.getContext('2d');
      ctx.scale(K, K);
      courts().draw(key, ctx, FS.rng(SEED[key]));
      cache[key] = c;
    }
    return cache[key];
  };

  // The songs are not open either: the nearest of the three.
  const SONG = { ccs: 'rio', ccn: 'bue', mer: 'bue', mar: 'par', yaq: 'rio', azo: 'bue', can: 'rio', sal: 'rio', ven: 'rio' };
  const music = FS.Audio.music;
  FS.Audio.music = function (key) {
    return music.call(this, SONG[key] || key);
  };
  FS.VenezuelaAdapter = { keys: Object.keys(SPARE) };
})();
