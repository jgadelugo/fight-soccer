'use strict';
// Venezuela's short trip, for the preview only: the patio, two regional towns of three in
// any order, the derby and the final. The choice, and everything else, is the full
// chapter's own (js/chapters/venezuela.js), without the photo and the riverside warm-up:
// your rival plays the tactic of the town you leave, and that town opens after the derby.
// The game never loads this file.
(function () {
  const FS = window.FS;
  const V = FS.Venezuela;

  const SHORT = Object.assign({}, V.FULL, {
    short: true,
    ids: V.FULL.ids.filter((e) => e !== 'foto' && e !== 'pase'),
    screens: ['post', 'reveal'],
    needs: (s, e, done) => (e === 'derbi' ? s.route.length === 2 : e === 'salto' ? done(s, 'derbi') : V.FULL.needs(s, e, done)),
    next(s, done) {
      if (done(s, 'salto')) return '';
      if (!done(s, 'patio')) return 'patio';
      if (s.route.length < 2) return ''; // the postcards
      return done(s, 'derbi') ? 'salto' : 'derbi';
    },
    to(s, e) {
      if (e === 'salto') return 'champion';
      if (e === 'patio' || (s.route.length === 1 && s.route[0] === e)) return 'post';
      return s.route[1] === e ? 'reveal' : 'map'; // moved is false for a replay, and then it is the map
    },
  });

  FS.VenezuelaShort = { chapter: () => V.trip(SHORT) };
})();
