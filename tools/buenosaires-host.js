'use strict';
// Chapter 2's dev host: stands in for the shared career engine, in the preview page
// only (tools/buenosaires-preview.js). It takes over FS.Road's functions there.
//   ?show=<screen>:<sample>[:<home>[:<event>]]   a screen filled from tools/buenosaires-fixture.js
//     screens: map event bracket paper offer champion.  samples: see vm() in the fixture
(function () {
  const FS = window.FS;
  const App = FS.App;
  const q = new URLSearchParams(location.search);
  const show = q.get('show');
  if (!show) return;
  const fx = window.BueFixture(FS);
  const [screen, name, home, e] = show.split(':');
  const vm = fx.vm(name || 'mid', home || 'barcelona');
  const next = vm.events.find((x) => x.state === 'next') || vm.events[7];
  const V = FS.BueView;
  V.on = (a) => console.log('ACTION ' + JSON.stringify(a));
  FS.Road.step = (M, dt) => V.step(M, dt);
  FS.Road.tap = (x, y) => V.tap(x, y);
  FS.Road.draw = (ctx) => V.draw(ctx);
  App.state = 'career';
  App.t = 0;
  FS.Audio.music('bue');
  V.open(screen, vm, screen === 'event' ? { e: e || next.e } : screen === 'paper' ? { outcome: fx.outcome(e || 'dirt', q.get('lost') === null) } : {});
})();
