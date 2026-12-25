'use strict';
// Headless check of the pitch that grows with the number of people: the sizes,
// matches of different sizes side by side (as on the server), and whether the
// game stays about as lively on every size.
//   node tools/pitchcheck.js [matches a size]
const path = require('path');

globalThis.window = globalThis;
window.addEventListener = () => {};
const js = (f) => path.join(__dirname, '..', 'js', f);
require(js('core.js'));
require(js('data.js'));
window.FS.Audio = new Proxy({}, { get: () => () => {} });
for (const f of ['game', 'stars', 'ending', 'draft', 'net']) require(js(f + '.js'));

const FS = window.FS;
const N = Number(process.argv[2]) || 24;
const STEP = 1 / 120;
let bad = 0;
const check = (ok, what) => {
  if (!ok) bad++;
  console.log((ok ? '  ok    ' : '  FAIL  ') + what);
};
const seats = (n) => Array.from({ length: n }, (v, i) => ({ team: i % 2, name: 'P' + i, col: i, remote: true }));
const make = (n, o) => new FS.Match(Object.assign({ venue: 'rio', teams: [0, 1], duration: 150, items: [], seats: seats(n) }, o));

console.log('the size:');
{
  const w = [1, 2, 3, 4, 5, 6, 7, 8].map((n) => (make(n), FS.PITCH.w));
  check(w[0] === 1250 && w[0] === w[1] && w[1] < w[2] && w[2] === w[3] && w[3] < w[4] && w[4] === w[5] && w[5] < w[6] && w[6] === w[7], '1 to 8 people: ' + w.join(', ') + ' wide');
  const g = make(6).goal(1);
  check(g.y1 - g.y0 === 140 && Math.abs(g.cy - FS.PITCH.h / 2) < 0.01 && g.x === FS.PITCH.w, 'the goals stay the same, in the middle of the line');
  new FS.Match({ venue: 'rio', teams: [0, 1], humans: [0, 1] });
  check(FS.PITCH.w === 1250, 'two people on one computer, or playing online: as before');
  const c = [0, 1].map((k) => {
    FS.setPitch([1, 1.2][k]);
    const P = FS.PITCH;
    return [FS.project(0, 0, 0), FS.project(P.w, P.h, 0)].map((q) => Math.round(q.x) + ',' + Math.round(q.y)).join(' ');
  });
  check(c[0] === c[1], 'the corners are in the same place on the screen (' + c[0] + ')');
}

console.log('side by side:');
{
  const list = [2, 4, 6, 8].map((n) => ({ n, m: make(n) }));
  for (const q of list) for (const s of q.m.seats) q.m.setAway(s.i, true); // the computer plays them all
  const far = list.map(() => 0);
  let out = 0;
  for (let i = 0; i < 120 * 60; i++) {
    list.forEach((q, k) => {
      q.m.update(STEP);
      const P = FS.PITCH;
      for (const p of q.m.players) {
        far[k] = Math.max(far[k], p.x);
        if (p.state !== 'bin' && (p.x < -15 || p.x > P.w + 15 || p.y < -15 || p.y > P.h + 15 || !Number.isFinite(p.x + p.y))) out++;
      }
    });
  }
  check(!out && far[3] > far[0] + 100, 'four matches at once, each on its own pitch (furthest right: ' + far.map(Math.round).join(', ') + ')');
  // A phone's stand-in match gets the same size from the same seats.
  const s = JSON.parse(JSON.stringify(FS.Net.encode(list[2].m)));
  FS.setPitch(1);
  const g = make(6);
  g.net = { side: 0, seat: 0 };
  g.room = true;
  FS.Net.apply(g, s);
  check(g.size === list[2].m.size && FS.PITCH.size === g.size, 'a phone works out the same size by itself');
}

console.log('how it plays, computer against computer:');
{
  const rows = [1, 1.08, 1.15, 1.2].map((size) => {
    const r = { goals: 0, shots: 0, fights: 0 };
    for (let i = 0; i < N; i++) {
      const m = new FS.Match({ venue: FS.VENUE_ORDER[i % 3], teams: [i % 6, (i + 1) % 6], attract: true, duration: 150, size });
      let c = 0;
      while (!m.done && c++ < 120 * 900) m.update(STEP);
      if (!m.done) check(false, 'a match never finished');
      r.goals += (m.score[0] + m.score[1]) / N;
      r.shots += (m.stats[0].shots + m.stats[1].shots) / N;
      r.fights += m.fightCount / N;
    }
    console.log('        size ' + size.toFixed(2) + '  goals ' + r.goals.toFixed(1) + '  shots ' + r.shots.toFixed(1) + '  fights ' + r.fights.toFixed(1));
    return r;
  });
  check(rows.every((r) => r.goals > rows[0].goals * 0.6 && r.goals < rows[0].goals * 1.4), 'goals stay in the same range');
}

console.log(bad ? bad + ' FAILED' : 'OK');
process.exit(bad ? 1 : 0);
