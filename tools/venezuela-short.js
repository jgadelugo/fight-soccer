'use strict';
// Venezuela's short trip, for the preview only: patio, a postcard, the derby and the
// final, on the rules of the full chapter (js/chapters/venezuela.js). The postcard
// stands in for the two regional matches, and your rival plays the tactic of the
// other one. The game never loads this file.
(function () {
  const FS = window.FS;
  const STOPS = ['cabina', 'rayo'];
  const NEEDS = { derbi: 'patio', salto: 'derbi' };

  const SHORT = {
    short: true,
    ids: ['patio', 'derbi', 'salto'],
    stops: STOPS,
    screens: ['post', 'reveal'],
    acts: ['post'],
    key: 'pick',
    fresh: () => '',
    readKey: (v) => (v === '' || STOPS.includes(v) ? v : null),
    needs: (s, e, done) => e === 'patio' || (done(s, NEEDS[e]) && s.pick !== ''),
    // A postcard is only ever picked once the patio is behind you.
    extra: (s, done) => !s.pick || done(s, 'patio'),
    tactic: (s) => (s.pick ? STOPS.find((e) => e !== s.pick) : null),
    next(s, done) {
      if (done(s, 'salto')) return '';
      if (!done(s, 'patio')) return 'patio';
      if (!s.pick) return ''; // a postcard first
      return done(s, 'derbi') ? 'salto' : 'derbi';
    },
    stage: (s, done) => (done(s, 'salto') ? 'cleared' : done(s, 'patio') && !s.pick ? 'post' : 'match'),
    to: (s, e) => (e === 'patio' ? 'post' : e === 'salto' ? 'champion' : 'map'),
    // The choice is final once made.
    act(s, a, done) {
      if (a.a !== 'post' || s.pick || !done(s, 'patio') || !STOPS.includes(a.e)) return false;
      s.pick = a.e;
      return true;
    },
  };

  FS.VenezuelaShort = { chapter: () => FS.Venezuela.trip(SHORT) };
})();
