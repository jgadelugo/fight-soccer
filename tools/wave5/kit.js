'use strict';
// Wave 5: the script the browser checks put into the game's page to play whole matches by themselves.
// playcheck.js and sharecheck.js use it, so both play the very same ones.

// Runs in the page. A whole match in one go, so nothing else gets a turn: seeded dice, the
// game's own tick, and keys pressed by a rule: he runs, he shoots, he takes his penalties. The
// same seed is the same match. No keys in a fight: how fast he is there goes by the real clock.
// So does the sound, which starts at the first real press and takes numbers from the same dice.
const KIT = `window.T5 = {
  seed(n) { let a = n >>> 0; Math.random = () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; T5.draws++; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; },
  draws: 0,
  real: Math.random,
  clock: 0,
  // The game keeps the part of a step that its last real frame left over. On a busy computer the
  // very first frame can leave less than nothing, and the match would start a step late. So:
  // always from half a step.
  even() {
    const A = FS.App;
    const t = A.t;
    for (let i = 0; i < 2000 && A.t === t; i++) A.tick(1 / 1920, 0);
    A.tick(1 / 240, 0);
  },
  go(o) {
    const A = FS.App;
    A.toTitle();
    T5.even();
    T5.draws = 0;
    T5.seed(o.seed);
    Object.assign(A.cfg, { mode: o.two ? 1 : 0, venue: 0, t1: 0, t2: 1, diff: 2, len: 0, fight: 0, stars: 0, replay: 0, end: o.end || 0 });
    FS.Playtest.frame();
    if (o.begin) o.begin(A);
    else A.startMatch(null, o.squads);
    FS.Playtest.frame();
    const m = A.match;
    let i = 0;
    const held = new Set();
    const key = (code, yes) => {
      if (yes === held.has(code)) return;
      yes ? held.add(code) : held.delete(code);
      window.dispatchEvent(new KeyboardEvent(yes ? 'keydown' : 'keyup', { code, bubbles: true }));
    };
    for (; i < 20000 && A.state === 'match' && !(o.until && o.until(m, i)); i++) {
      const play = m.phase === 'play' && !m.fight && !m.magic;
      for (const [run, shoot, aim] of o.two ? [['KeyD', 'KeyJ', 'KeyW'], ['ArrowLeft', 'Comma', 'ArrowDown']] : [['KeyD', 'KeyJ', 'KeyW']]) {
        const press = play && i % 60 > 40 && i % 60 < 52;
        key(run, play && (m.pens ? i % 60 < 41 : i % 90 < 50));
        key(shoot, press);
        key(aim, press && !!m.pens && (i / 60 | 0) % 3 === 0); // some into the corner
      }
      if (m.fight) FS.App.skip = i % 9 === 0;
      A.tick(1 / 30, 1000 + i * 33);
      if (i % 40 === 0) FS.App.skip = m.phase === 'break';
      FS.Playtest.frame();
    }
    for (const code of [...held]) key(code, false);
    Math.random = T5.real;
    return { state: A.state, i, draws: T5.draws, score: m.score, winner: m.winner, stats: m.stats, time: m.time, clock: m.clock, pens: m.pens && m.pens.n, people: m.players.map((p) => [p.x, p.y, p.z, p.state, p.stamina, p.yellow]), ball: [m.ball.x, m.ball.y, m.ball.z, m.ball.kickId] };
  },
  // A new Rookie career, from the title to the kick-off of its first match, with Enter alone.
  career(A) {
    FS.Road.open('rookie');
    for (let i = 0; i < 6000 && !(A.state === 'match' && A.match.career); i++) {
      if (i % 24 === 0) window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Enter', bubbles: true }));
      if (i % 24 === 2) window.dispatchEvent(new KeyboardEvent('keyup', { code: 'Enter', bubbles: true }));
      A.tick(1 / 30, 1000 + i * 33);
      FS.Playtest.frame();
    }
    window.dispatchEvent(new KeyboardEvent('keyup', { code: 'Enter', bubbles: true }));
    if (!A.match.career) throw new Error('no career match: ' + A.state);
  },
  // Lets the store finish what it was given: a write took a third of a second on a busy computer.
  // So at least 0.3 s, and until nothing has been under way for 0.15 s.
  writing: 0,
  async settle() {
    const pause = (ms) => new Promise((r) => setTimeout(r, ms));
    await pause(150);
    for (let quiet = 0, i = 0; quiet < 6 && i < 400; i++) {
      await pause(25);
      quiet = T5.writing ? 0 : quiet + 1;
    }
    if (T5.writing) throw new Error('the store does not come to an end');
    return FS.Playtest.status();
  },
  store() { return JSON.stringify(Object.fromEntries(Object.keys(localStorage).sort().map((k) => [k, localStorage.getItem(k)]))); },
};
if (window.IDBDatabase && !IDBDatabase.prototype.counted) {
  const real = IDBDatabase.prototype.transaction;
  IDBDatabase.prototype.counted = true;
  IDBDatabase.prototype.transaction = function (...a) {
    const tx = real.apply(this, a);
    const t = T5;
    t.writing++;
    for (const end of ['complete', 'abort']) tx.addEventListener(end, () => t.writing--);
    return tx;
  };
}
FS.Audio.unlock = () => {}; 1`;

module.exports = { KIT };
