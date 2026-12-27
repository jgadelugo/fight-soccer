'use strict';
// Play Live in two real browsers, each its own program with its own profile and its own save:
// a computer that hosts with mouse, keys and a pretend controller, and a phone that joins with
// a finger. Made-up careers, and a pretend matchmaker inside this program
// (tools/live-preview.js): nothing leaves this computer. docs/legends/play-live.md
//   node tools/live-browsercheck.js                 all of it
//   node tools/live-browsercheck.js pairs rookies   one pairing. Also: whole, changes, refused, lines
//   SHOTS=folder node ...                           pictures of both screens go there
const path = require('path');
const { browser, wait } = require('./venezuela-shot.js');
const { serve } = require('./live-preview.js');
const lx = require('./livefixture.js')(require('./headless.js')().FS);

const SHOTS = process.env.SHOTS;
let bad = 0;
let checks = 0;
const ok = (yes, what) => {
  checks++;
  if (!yes && bad++ < 40) console.log('  FAIL ' + what);
  return !!yes;
};
const json = JSON.stringify;
const same = (a, b, what) => ok(json(a) === json(b), what + ': ' + String(json(a)).slice(0, 260) + ' / ' + String(json(b)).slice(0, 260));
const door = () => new Promise((go) => {
  const s = serve();
  s.listen(0, '127.0.0.1', () => go(s));
});

// What the page is asked: where it is, what can be pressed, and what is in the match.
const HELP = `window.T = {
  where() { const A = FS.App; return A.state === 'live' ? 'live/' + FS.LiveView.screen : A.state === 'online' ? 'online/' + A.sub : A.state; },
  items() { return Array.from(FS.App.state === 'live' ? FS.LiveView.items() : FS.App.state === 'career' ? FS.CareerView.items() : []); },
  spot(id) {
    const r = document.getElementById('game').getBoundingClientRect();
    const at = (x, y) => [r.left + x * r.width / FS.W, r.top + y * r.height / FS.H];
    const s = FS.App.state, b = FS.UI.BTN[id];
    if (id.startsWith('key:')) { const p = FS.UI.PAD, i = p.keys.indexOf(id.slice(4)); return at(p.x + (i % 5) * (p.w + p.gap) + p.w / 2, p.y + Math.floor(i / 5) * (p.h + p.gap) + p.h / 2); }
    if (s === 'live' || s === 'career') { const q = T.items().find((o) => o.id === id && !o.off); return q ? at(q.x + q.w / 2, q.y + q.h / 2) : null; }
    return b ? at(b[0] + b[2] / 2, b[1] + b[3] / 2) : null;
  },
  save() { const o = {}; for (const k of Object.keys(localStorage).sort()) if (k !== 'fightSoccerTapFix') o[k] = localStorage.getItem(k); return JSON.stringify(o); },
  men(m) { return m.players.map((p) => [p.name, p.team, p.role, p.num, p.look, p.perk, p.mv, p.sig && (p.sig.mv || p.sig.key || p.sig.name)]); },
  about() {
    const m = FS.App.match;
    return { men: T.men(m), venue: m.venueKey, time: m.duration, live: !!m.live, crew: !!m.crew, career: !!m.career, counted: !!m.counted,
      teams: m.teams.map((t) => [t.def.name, t.def.short, t.def.c1, t.def.c2, t.def.gk]), duos: m.chem ? m.chem.duos.map((d) => [d.team, d.id, d.tier]) : [] };
  },
  // Everything that shows during a match, kept as it goes by.
  watch() {
    T.seen = { mv: {}, duo: {}, power: {}, keeper: {} };
    if (T.on) return;
    T.on = true;
    const look = () => {
      const m = FS.App.match;
      if (m && FS.App.state === 'match') {
        for (const e of m.mvs || []) if (e) T.seen.mv[e.k] = 1;
        if (m.chem) m.chem.duos.forEach((d) => { if (d.on || d.fired) T.seen.duo[d.team + d.id] = 1; });
        for (const p of m.players) if (p.eff.star > 0) T.seen[p.role === 'gk' ? 'keeper' : 'power'][p.team + ' ' + p.name + ' ' + p.sig.name] = 1;
      }
      requestAnimationFrame(look);
    };
    look();
  },
}; true`;

// ---------------------------------------------------------------- two devices
async function pair() {
  const [a, b] = await Promise.all([browser(door), browser(door)]);
  const [host, guest] = await Promise.all([
    a.page('', { w: 1280, h: 720 }),
    b.page('', { w: 844, h: 390, scale: 2, phone: true }),
  ]);
  host.name = 'host';
  guest.name = 'guest';
  host.press = async (x, y) => {
    for (const type of ['mouseMoved', 'mousePressed', 'mouseReleased']) {
      await host.say('Input.dispatchMouseEvent', { type, x, y, button: type === 'mouseMoved' ? 'none' : 'left', clickCount: 1 });
      if (type === 'mousePressed') await wait(0.05);
    }
  };
  guest.press = (x, y) => guest.touch(x, y);
  const w = { host, guest, both: [host, guest] };
  w.close = () => Promise.all([a.close(), b.close()]);
  return w;
}
const where = (p) => p.run('T.where()');
async function at(p, s, what, secs) {
  const got = await p.until('T.where() === ' + json(s), secs || 15);
  return ok(got, what + ': ' + p.name + ' should be at ' + s + ', is at ' + (got ? s : await where(p) + ' ' + (await p.run('FS.Net.error'))));
}
async function hit(p, id, what) {
  await p.until('T.spot(' + json(id) + ')', 8);
  // A button has to have been seen before it can be pressed, in the game's own time: a busy
  // computer draws fewer frames.
  await p.run('new Promise((go) => { let n = 30; const f = () => (n-- ? requestAnimationFrame(f) : go(1)); f(); })');
  await wait(0.4);
  const s = await p.run('T.spot(' + json(id) + ')');
  if (ok(s, what + ': no ' + id + ' for ' + p.name + ' at ' + (await where(p)))) await p.press(s[0], s[1]);
}
const shot = (p, name) => (SHOTS ? p.shot(path.join(SHOTS, name + '-' + p.name + '.png')) : null);
const shots = (w, name) => Promise.all(w.both.map((p) => shot(p, name)));

// A device with these careers, freshly loaded, at My Crew. title: it stays at the title.
async function sit(p, names, title) {
  const store = names.length ? lx.store(...names) : {};
  await p.run('localStorage.clear(); sessionStorage.clear(); Object.entries(' + json(store) + ').forEach(([k, v]) => localStorage.setItem(k, v)); true');
  await p.run('window.OLD = 1');
  await p.say('Page.reload');
  await p.until('!window.OLD && document.readyState === "complete" && window.FS && FS.App && FS.App.state', 30);
  await p.run(HELP);
  if (names.length) {
    await p.run('FS.Road.open(); true');
    await p.until('FS.App.state === "career"', 10);
    await p.run('FS.CareerView.on({ a: "go", to: "lineup" }); true');
    await p.until('T.items().some((q) => q.id === "live")', 10);
  }
  if (title) await p.run('FS.App.toTitle(); true');
  p.before = await p.run('T.save()');
}
async function unchanged(w, what) {
  for (const p of w.both) same(await p.run('T.save()'), p.before, what + ': something was written on the ' + p.name);
  for (const p of w.both) same(await p.run('FS.PlayStore.open().status().then((s) => [s.ok, s.matches])'), [true, 0], what + ': matches recorded on the ' + p.name);
}
// To the crews of both. The guest may come through the online menu instead of My Crew.
async function meet(w, hostHas, guestHas, what, menu) {
  await Promise.all([sit(w.host, [].concat(hostHas)), sit(w.guest, [].concat(guestHas), menu)]);
  await shots(w, what + '-0-start');
  await hit(w.host, 'live', what);
  await at(w.host, 'live/start', what);
  await hit(w.host, 'host', what);
  await w.host.until('FS.Net.status === "waiting" && FS.Net.code', 15);
  const code = await w.host.run('FS.Net.code');
  if (menu) {
    await hit(w.guest, 'online', what);
    await shot(w.guest, what + '-0-menu');
    await hit(w.guest, 'live', what);
  } else await hit(w.guest, 'live', what);
  await at(w.guest, 'live/start', what);
  await hit(w.guest, 'join', what);
  await at(w.guest, 'online/join', what);
  await wait(0.3);
  for (const ch of code) {
    const s = await w.guest.run('T.spot("key:' + ch + '")');
    await w.guest.press(s[0], s[1]);
  }
  for (const p of w.both) await at(p, 'live/pick', what);
}
async function bring(w, what) {
  await Promise.all(w.both.map((p) => hit(p, 'bring', what)));
  for (const p of w.both) await at(p, 'live/lobby', what);
}
const S = 'FS.Live.peek().state';
async function kickoff(w, what, id) {
  await hit(w.guest, id || 'ready', what);
  ok(await w.host.until(S + '.ready.them', 6), what + ': the host sees the first Ready');
  ok((await where(w.host)) !== 'match' && (await where(w.guest)) !== 'match', what + ': one Ready is not enough');
  await hit(w.host, id || 'ready', what);
  for (const p of w.both) await at(p, 'match', what);
  await Promise.all(w.both.map((p) => p.run('T.watch(); true')));
  const [a, b] = await Promise.all(w.both.map((p) => p.run('T.about()')));
  same(a, b, what + ': the match on both screens');
  ok(a.live && a.crew && a.counted && !a.career, what + ': a live friendly');
  return a;
}
// The specials of all eight, the keepers' moves and a duo, set off in the host's own match.
async function specials(w, secs) {
  const t0 = Date.now();
  let i = 0;
  while (Date.now() - t0 < secs * 1000 && (await where(w.host)) === 'match') {
    await w.host.run(`(() => { const m = FS.App.match; m.skipReplay(); if (m.phase !== 'play' || m.fight || m.magic) return;
      m.meter[0] = m.meter[1] = 1;
      const gk = m.players.filter((p) => p.role === 'gk')[${i} % 2];
      if (m.time >= gk.cdSig) m.keeperSignature(gk);
      // A ball won by the keeper's partner is what sets off BRICK WALL.
      if (m.chem) for (const d of m.chem.duos) if (d.id === 'wall' && d.wait <= 0) m.credit(d.a.role === 'gk' ? d.b : d.a, 'steal');
      const can = m.players.filter((p) => p.sig && m.canSignature(p));
      if (can.length) m.signature(can[${i++} % can.length], 0.6, 0.2); })(); true`);
    if (i % 4 === 0) await wait(0.7); // time for one to be seen before the next
    await w.host.key(['ArrowRight', 'KeyJ', 'KeyK', 'ArrowUp'][i % 4], 120);
  }
}
async function finish(w, what, hurry) {
  // The recorder is on unless somebody said no, and leaves a match with a friend alone: it is
  // their crew too.
  for (const p of w.both) same(await p.run('[!!FS.Playtest.on, FS.Playtest.playing(), !!FS.App.match.net]'), [true, false, true], what + ': the recorder on the ' + p.name);
  if (hurry) {
    await w.host.until('(FS.App.match.skipReplay(), FS.App.match.phase === "play" && !FS.App.match.fight && !FS.App.match.magic)', 25);
    await w.host.run('(() => { const m = FS.App.match; m.score = [3, 2]; m.clock = 0.5; })(); true');
  }
  const t0 = Date.now();
  while (Date.now() - t0 < 200000 && (await where(w.host)) === 'match') {
    // Pressing one button does not win a match: after a while, or a kick each in a shootout,
    // the computer plays for both.
    const tired = !hurry && Date.now() - t0 > 25000;
    await w.host.run('(() => { const m = FS.App.match; if (!m) return; m.skipReplay(); if (' + tired + ' || (m.pens && m.pens.m[0].length && m.pens.m[1].length)) for (const s of m.seats) m.setAway(s.i, true); })(); true');
    await w.host.key('KeyJ', 80);
    await wait(0.3);
  }
  for (const p of w.both) await at(p, 'live/result', what, 20);
  await wait(1.6);
  await shots(w, what + '-4-result');
  const [a, b] = await Promise.all(w.both.map((p) => p.run('FS.Live.peek().st.last')));
  if (!ok(a && b, what + ': no result')) return null;
  same(a.score, b.score.slice().reverse(), what + ': the score from both sides');
  same(a.pens, b.pens && b.pens.slice().reverse(), what + ': the penalties');
  ok(a.winner === 1 - b.winner, what + ': one winner');
  same(a.highlights.map((h) => h.text), b.highlights.map((h) => h.text), what + ': highlights');
  same(a.duos.map((d) => [d.id, d.n]), b.duos.map((d) => [d.id, d.n]), what + ': duos');
  return a;
}
const quiet = (w, what) => {
  for (const p of w.both) {
    same(p.errors, [], what + ': errors on the ' + p.name);
    p.errors.length = 0;
  }
};

const PARTS = {
  // Every pairing: meet, agree, play, the same on both, a rematch for some, and no save touched.
  async pairs(only) {
    const w = await pair();
    const names = Object.keys(lx.PAIRS).filter((n) => !only.length || only.includes(n));
    try {
      for (const [i, name] of names.entries()) {
        const p = lx.PAIRS[name];
        await meet(w, p.host, p.guest, name, i % 3 === 1);
        await shots(w, name + '-1-pick');
        await bring(w, name);
        if ((await w.host.run(S + '.format')) !== p.format) await hit(w.host, 'format:' + p.format, name);
        ok(await w.guest.until(S + '.format === ' + json(p.format), 6), name + ': the guest sees the format');
        await hit(w.host, 'venue:' + ['bue', 'par', 'rio'][i % 3], name);
        await wait(0.8);
        await shots(w, name + '-2-lobby');
        const about = await kickoff(w, name);
        if (p.format === 'level') ok(!about.duos.length, name + ': no duos on Level Field');
        await wait(1);
        await specials(w, 9);
        await shots(w, name + '-3-match');
        const [a, b] = await Promise.all(w.both.map((q) => q.run('T.seen')));
        const missing = Object.keys(a.mv).filter((k) => !b.mv[k]);
        ok(missing.length <= 1, name + ': powers the guest did not see: ' + missing); // the newest may still be on its way
// A power lasts seconds and a picture comes every 33 ms: all but the newest were seen by both.
        for (const kind of ['power', 'keeper']) {
          const late = Object.keys(a[kind]).filter((k) => !b[kind][k]);
          ok(late.length <= 1, name + ': the guest did not see ' + late);
        }
        ok(Object.keys(b.keeper).length >= 1, name + ': no keeper used a move on the guest');
        if (name === 'powers') ok(Object.keys(b.keeper).length === 2 && Object.keys(b.mv).length >= 3, name + ': powers on the guest: ' + Object.keys(b.power).concat(Object.keys(b.keeper), Object.keys(b.mv)));
        if (name === 'duos') ok(Object.keys(b.duo).length >= 1, name + ': duos on the guest: ' + Object.keys(b.duo));
        const r = await finish(w, name, true);
        if (i % 4 === 0 && r) {
          const again = await kickoff(w, name + '-rematch', 'rematch');
          same(again.men, about.men, name + ': the same crews in the rematch');
          await specials(w, 3);
          await finish(w, name + '-rematch', true);
        }
        await unchanged(w, name);
        await hit(w.guest, 'done', name);
        ok(await w.host.until('FS.Live.peek().st.gone', 8), name + ': the host reads that the friend has gone');
        await hit(w.host, 'done', name);
        for (const q of w.both) await at(q, i % 3 === 1 && q === w.guest ? 'title' : 'career', name + ', the way back');
        await unchanged(w, name + ', at the end');
        quiet(w, name);
        console.log('  ' + name + ': ' + (r ? r.score.join('-') : '?') + ', seen by the guest: ' + Object.keys(b.power).concat(Object.keys(b.keeper)).join(', ') + ', effects: ' + Object.keys(b.mv).join(' ') + (Object.keys(b.duo).length ? ', duos: ' + Object.keys(b.duo).join(' ') : ''));
      }
    } finally {
      await w.close();
    }
  },

  // One match from the first second to the last with nobody touching the clock, then a rematch.
  async whole() {
    const w = await pair();
    const t = 'whole';
    try {
      await meet(w, 'barcelona', 'madrid', t);
      await bring(w, t);
      await kickoff(w, t);
      const t0 = Date.now();
      const r = await finish(w, t);
      const secs = Math.round((Date.now() - t0) / 1000);
      ok(secs >= 60, t + ': it was over after ' + secs + ' s');
      console.log('  a whole match: ' + (r && r.score.join('-') + (r.pens ? ' pens ' + r.pens.join('-') : '')) + ' in ' + secs + ' s');
      await kickoff(w, t + '-rematch', 'rematch');
      await finish(w, t + '-rematch', true);
      await unchanged(w, t);
      quiet(w, t);
    } finally {
      await w.close();
    }
  },

  // Settings changed after Ready, a crew taken back, keys and a controller instead of the mouse.
  async changes() {
    const w = await pair();
    const t = 'changes';
    const none = async (what) => {
      for (const p of w.both) ok(await p.until('!' + S + '.ready.you && !' + S + '.ready.them', 6), t + ': ' + what + ' clears Ready on the ' + p.name);
    };
    try {
      await meet(w, 'barcelona', ['madrid', 'classic'], t);
      await bring(w, t);
      await hit(w.guest, 'ready', t);
      await w.host.until(S + '.ready.them', 6);
      await shots(w, t + '-1-ready');
      await hit(w.host, 'venue:par', t);
      await none('another street');
      await wait(0.4);
      await shots(w, t + '-2-cleared');
      await hit(w.guest, 'ready', t);
      await hit(w.host, 'format:level', t);
      await none('another way to play');
      await hit(w.host, 'ready', t);
      await hit(w.guest, 'repick', t);
      await at(w.guest, 'live/pick', t);
      await hit(w.guest, 'slot:classic', t);
      await hit(w.guest, 'bring', t);
      for (const p of w.both) await at(p, 'live/lobby', t);
      await none('another crew');
      ok(await w.host.run(S + '.format === "level" && !!' + S + '.formats.find((q) => q.id === "trained").off'), t + ': Classic against Rookie is Level Field only');
      await wait(0.5);
      await shots(w, t + '-3-mixed');
      // The host with keys: an arrow shows the ring, Enter presses READY.
      await wait(0.8);
      await w.host.key('ArrowRight');
      const on = () => w.host.run('(T.items().find((q) => q.on) || {}).id');
      for (let i = 0; i < 12 && (await on()) !== 'ready'; i++) await w.host.key(['ArrowDown', 'ArrowRight'][i % 2]);
      ok((await on()) === 'ready', t + ': the arrows reach READY, not ' + (await on()));
      await wait(0.8);
      await w.host.key('Enter');
      ok(await w.guest.until(S + '.ready.them', 6), t + ': Enter on READY');
      await shot(w.host, t + '-4-keys');
      // And with a controller: B takes nobody out at once, A presses.
      await w.host.run(`(() => { const pad = { connected: true, index: 0, id: 'pretend', mapping: 'standard', axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) };
        T.pad = pad; navigator.getGamepads = () => [pad, null, null, null]; T.push = (i, on) => { pad.buttons[i] = { pressed: on, value: on ? 1 : 0 }; }; })(); true`);
      const push = async (i) => {
        await w.host.run('T.push(' + i + ', true); true');
        await wait(0.12);
        await w.host.run('T.push(' + i + ', false); true');
        await wait(0.2);
      };
      await wait(0.8);
      await push(0);
      ok(await w.guest.until('!' + S + '.ready.them', 6), t + ': A on the controller takes READY back');
      await wait(0.9);
      await push(0);
      ok(await w.guest.until(S + '.ready.them', 6), t + ': A on the controller presses READY');
      await hit(w.guest, 'ready', t);
      for (const p of w.both) await at(p, 'match', t);
      await finish(w, t, true);
      await unchanged(w, t);
      quiet(w, t);
    } finally {
      await w.close();
    }
  },

  // Crews that must not get in, and a game that does not know Play Live.
  async refused() {
    const w = await pair();
    try {
      for (const b of lx.BAD.filter((q) => ['one letter changed', 'newer format', 'the same star twice', 'a legendary move at level 1', 'far too long'].includes(q.name))) {
        const t = 'refused ' + b.name;
        await meet(w, 'barcelona', 'madrid', t.replace(/ /g, '-'));
        await w.guest.run('(() => { const send = FS.Net.send; const c = FS.Net.conn, was = c.send; c.send = (m) => was.call(c, m && m.t === "crew" ? Object.assign({}, m, { code: ' + json(b.code) + ' }) : m); })(); true');
        await hit(w.host, 'bring', t);
        await hit(w.guest, 'bring', t);
        ok(await w.host.until(S + '.bad', 8), t + ': the host noticed');
        same(await w.host.run(S + '.bad'), { who: 'them', why: b.why }, t);
        ok((await where(w.host)) === 'live/pick', t + ': no lobby, no match');
        await wait(0.6);
        await shots(w, t.replace(/ /g, '-'));
        await unchanged(w, t);
        quiet(w, t);
      }
      const t = 'refused-old-game';
      await Promise.all([sit(w.host, ['barcelona']), sit(w.guest, ['madrid'], true)]);
      await w.guest.run('FS.Live.hello = () => null; FS.Live.met = () => {}; true'); // a game from before Play Live
      await hit(w.host, 'live', t);
      await hit(w.host, 'host', t);
      await w.host.until('FS.Net.status === "waiting" && FS.Net.code', 15);
      const code = await w.host.run('FS.Net.code');
      await hit(w.guest, 'online', t);
      await hit(w.guest, 'join', t);
      await wait(0.4);
      for (const ch of code) await w.guest.press(...(await w.guest.run('T.spot("key:' + ch + '")')));
      await at(w.host, 'live/trouble', t);
      await wait(0.5);
      await shots(w, t);
      await hit(w.host, 'usual', t);
      for (const p of w.both) await at(p, 'setup', t);
      await unchanged(w, t);
      quiet(w, t);
    } finally {
      await w.close();
    }
  },

  // Leaving, a line that dies, a match that is left: said plainly, nothing kept.
  async lines() {
    const w = await pair();
    try {
      for (const [t, step, end, why] of [
        ['lines-leave-lobby', 'lobby', 'leave', 'left'],
        ['lines-cut-lobby', 'lobby', 'cut', 'lost'],
        ['lines-cut-match', 'match', 'cut', 'lost'],
        ['lines-quit-match', 'match', 'quit', 'left'],
      ]) {
        await meet(w, 'barcelona', 'madrid', t);
        await bring(w, t);
        if (step === 'match') {
          await kickoff(w, t);
          await specials(w, 2);
        }
        if (end === 'leave') await hit(w.guest, 'leave', t);
        else if (end === 'quit') await w.guest.run('FS.App.quitMatch(); true');
        else await w.guest.run('FS.Net.peer.ws.close(); true');
        await at(w.host, 'live/trouble', t, 45);
        ok((await w.host.run('FS.Net.why')) === why, t + ': why: ' + (await w.host.run('FS.Net.why')));
        await wait(0.6);
        await shots(w, t);
        await unchanged(w, t);
        await hit(w.host, 'again', t);
        await at(w.host, 'live/start', t);
        quiet(w, t);
      }
      // Cancelled before anybody came.
      const t = 'lines-cancel';
      await sit(w.host, ['barcelona']);
      await hit(w.host, 'live', t);
      await hit(w.host, 'host', t);
      await w.host.until('FS.Net.status === "waiting"', 15);
      await shot(w.host, t);
      await w.host.key('Escape');
      await at(w.host, 'live/start', t);
      ok(await w.host.run('FS.Net.role === null'), t + ': nobody is waiting any more');
      await unchanged({ both: [w.host] }, t);
    } finally {
      await w.close();
    }
  },
};

(async () => {
  const words = process.argv.slice(2);
  const parts = Object.keys(PARTS).filter((p) => !words.some((q) => PARTS[q]) || words.includes(p));
  for (const p of parts) {
    const t0 = Date.now();
    await PARTS[p](words.filter((q) => lx.PAIRS[q]));
    console.log(p + ': ' + Math.round((Date.now() - t0) / 1000) + 's');
  }
  console.log(bad ? bad + ' of ' + checks + ' failed' : 'OK: ' + checks + ' checks');
  process.exit(bad ? 1 : 0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
