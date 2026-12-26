'use strict';
// Venezuela's short trip, for the preview only: patio, Mérida or Lake Maracaibo, the
// derby and the final, on the rules of the full chapter (js/chapters/venezuela.js). Your
// rival plays the tactic of the town you leave, and that town opens after the derby.
// The game never loads this file.
(function () {
  const FS = window.FS;
  const STOPS = ['cabina', 'rayo'];

  const SHORT = {
    short: true,
    ids: ['patio', 'cabina', 'rayo', 'derbi', 'salto'],
    screens: ['post', 'reveal'],
    acts: [],
    key: 'pick',
    fresh: () => '',
    readKey: (v) => (v === '' || STOPS.includes(v) ? v : null),
    needs(s, e, done) {
      if (e === 'patio') return true;
      if (STOPS.includes(e)) return done(s, 'patio') && (!s.pick || s.pick === e || done(s, 'derbi'));
      return e === 'derbi' ? s.pick !== '' : done(s, 'derbi');
    },
    // The stop in `pick` was played, and the other one not before the derby.
    extra: (s, done) => (!s.pick || done(s, s.pick)) && STOPS.every((e) => !done(s, e) || (s.pick !== '' && (s.pick === e || done(s, 'derbi')))),
    tactic: (s) => (s.pick ? STOPS.find((e) => e !== s.pick) : null),
    next(s, done) {
      if (done(s, 'salto')) return '';
      if (!done(s, 'patio')) return 'patio';
      if (!s.pick) return ''; // one of two: the postcards
      return done(s, 'derbi') ? 'salto' : 'derbi';
    },
    stage: (s, done) => (done(s, 'salto') ? 'cleared' : done(s, 'patio') && !s.pick ? 'post' : 'match'),
    // Only a finished match makes the choice, and it is final. Walking out does not.
    after(s, e) {
      if (STOPS.includes(e) && !s.pick) s.pick = e;
    },
    to: (s, e) => (e === 'patio' ? 'post' : e === 'salto' ? 'champion' : e === s.pick ? 'reveal' : 'map'),
  };

  FS.VenezuelaShort = { chapter: () => FS.Venezuela.trip(SHORT) };
})();
