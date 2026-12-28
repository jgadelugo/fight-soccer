'use strict';
// Made-up people for Play Live. Not a check itself, and nobody's real save. The careers and
// crews are those of tools/crewfixture.js; here is who plays whom, and what may arrive that
// should not. docs/legends/play-live.md
//   const lx = require('./livefixture.js')(FS); // after the game's files are loaded
//   lx.PAIRS                     { name: { host, guest, format, what } }, careers by name
//   lx.setup('mirror')           { host: Crew, guest: Crew, format, venue }
//   lx.code('barcelona')         the FS-C1- code that career brings
//   lx.BAD                       [{ name, code, why }], codes that must not get in, and why
//   lx.wire(A, B)                two sessions of FS.LiveAgree with only text between them
module.exports = function (FS) {
  const cx = require('./crewfixture.js')(FS);
  const copy = (o) => JSON.parse(JSON.stringify(o));

  // Everything the feature has to show, each once.
  const PAIRS = {
    rookies: { host: 'barcelona', guest: 'madrid', format: 'trained', what: 'Rookie against Rookie, both trained' },
    classics: { host: 'classic', guest: 'classictwo', format: 'trained', what: 'Classic against Classic' },
    mixed: { host: 'classic', guest: 'barcelona', format: 'level', what: 'Classic against Rookie: Level Field only' },
    mixedback: { host: 'madrid', guest: 'classictwo', format: 'level', what: 'the same, with the Rookie as host' },
    level: { host: 'maxed', guest: 'fresh', format: 'level', what: 'a veteran and a beginner on Level Field' },
    uneven: { host: 'maxed', guest: 'fresh', format: 'trained', what: 'a veteran and a beginner As Trained: allowed, not suggested' },
    mirror: { host: 'barcelona', guest: 'mirror', format: 'trained', what: 'the same four and the same captain, trained another way, same name and shirt' },
    twins: { host: 'barcelona', guest: 'barcelona', format: 'trained', what: 'exactly the same crew twice' },
    captains: { host: 'home', guest: 'madrid', format: 'trained', what: 'two captains of their own, the longest names there are' },
    powers: { host: 'madrid', guest: 'maxed', format: 'trained', what: 'switched powers and keeper moves on both sides' },
    duos: { host: 'maxed', guest: 'barcelona', format: 'trained', what: 'a wall and engines on both sides' },
  };
  const setup = (name, venue) => {
    const p = PAIRS[name];
    return { host: cx.crew(p.host), guest: cx.crew(p.guest), format: p.format, venue: venue || 'rio' };
  };
  const code = (name) => FS.CrewCode.encode({ v: 1, crew: typeof name === 'string' ? cx.crew(name) : name, format: 'trained', venue: 'rio', claim: null });

  // A code with these changes in its array and a checksum that fits: what a cheat would send.
  function forged(name, change) {
    const text = code(name);
    const body = text.slice(6, -7);
    const list = JSON.parse(Buffer.from(body, 'base64url').toString('utf8'));
    change(list);
    const next = Buffer.from(JSON.stringify(list), 'utf8').toString('base64url');
    let h = 2166136261;
    for (let i = 0; i < next.length; i++) h = Math.imul(h ^ next.charCodeAt(i), 16777619) >>> 0;
    return 'FS-C1-' + next + h.toString(36).padStart(7, '0');
  }
  const one = code('barcelona');
  const BAD = [
    { name: 'nothing', code: '', why: 'empty' },
    { name: 'chat', code: 'hello, want to play?', why: 'empty' },
    { name: 'cut off', code: one.slice(0, 90), why: 'broken' },
    { name: 'one letter changed', code: one.slice(0, 40) + (one[40] === 'A' ? 'B' : 'A') + one.slice(41), why: 'broken' },
    { name: 'older format', code: one.replace('FS-C1-', 'FS-C0-'), why: 'old' },
    { name: 'newer format', code: one.replace('FS-C1-', 'FS-C9-'), why: 'new' },
    { name: 'other rules', code: forged('barcelona', (a) => (a[0] = FS.CrewCode.GAME + 1)), why: 'new' },
    { name: 'a star this game has not got', code: forged('barcelona', (a) => (a[8][1] = 'nobody')), why: 'new' },
    { name: 'the same star twice', code: forged('barcelona', (a) => (a[8][2] = a[8][1])), why: 'rules' },
    { name: 'a legendary move at level 1', code: forged('fresh', (a) => (a[11][0] = FS.MoveList.of('loco')[3].id.split('.')[1])), why: 'rules' },
    { name: 'training nobody was offered', code: forged('fresh', (a) => (a[10][0] = a[10][0] ? a[10][0] + '.ref' : 'ref')), why: 'rules' },
    { name: 'far too long', code: 'FS-C1-' + 'A'.repeat(9000), why: 'big' },
  ];

  // Two sessions joined by text. o.host, o.guest: more for FS.LiveAgree.create (begin, over ...).
  // Nothing arrives until step() is called, one message a call, so that things can cross:
  //   const w = lx.wire({ host: { begin }, guest: { begin } }); w.host.bring(crew); w.run();
  function wire(o) {
    const w = { log: [], queue: [], refused: [], edit: null, changes: { host: 0, guest: 0 } };
    const make = (role) => FS.LiveAgree.create(Object.assign({
      role,
      send: (msg) => w.queue.push({ to: role === 'host' ? 'guest' : 'host', text: JSON.stringify(msg) }),
      refuse: () => w.refused.push(role),
      changed: () => w.changes[role]++,
      begin: (setup, seeds) => (role === 'host' ? [1, 2, 3, 4, 5, 6, 7, 8] : Array.isArray(seeds)),
      over: () => {},
    }, (o || {})[role]));
    w.host = make('host');
    w.guest = make('guest');
    w.step = () => {
      const q = w.queue.shift();
      if (!q) return false;
      let msg = JSON.parse(q.text);
      if (w.edit) msg = w.edit(msg, q.to);
      if (!msg) return true;
      w.log.push({ to: q.to, msg });
      w[q.to].hear(msg);
      return true;
    };
    w.run = (max) => {
      for (let i = 0; i < (max || 200) && w.step(); i++);
      return w.queue.length === 0;
    };
    return w;
  }
  return Object.assign({}, cx, { PAIRS, setup, code, forged, BAD, wire });
};
