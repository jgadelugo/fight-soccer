'use strict';
// Headless check of the two careers of one device: a Classic career is never touched by
// a Rookie one, whatever goes wrong, and copies, undo and the doors on the Legends screen
// know both. Every save in here is made up. docs/legends/rookie-interface.md
//   node tools/rookieslotcheck.js
const game = require('./headless.js');
const base = game();
const fx = require('./rookiefixture.js')(base.FS);
const Save = base.FS.CareerSave;
const L = base.FS.Legends;
const [CLASSIC, ROOKIE, ASIDE, SLOT, OLD] = [Save.KEY, Save.ROOKIE, Save.ASIDE, Save.SLOT, Save.OLD];
let bad = 0;
function ok(what, yes, more) {
  if (!yes) bad++;
  console.log((yes ? '  ok    ' : '  FAIL  ') + what + (yes || more === undefined ? '' : ': ' + JSON.stringify(more)));
}
const plain = (o) => JSON.parse(JSON.stringify(o));
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const text = (o) => JSON.stringify(o);
const shelf = (start) => {
  const mem = Object.assign({}, start);
  return { mem, getItem: (k) => (k in mem ? mem[k] : null), setItem: (k, v) => (mem[k] = String(v)), removeItem: (k) => delete mem[k] };
};
const make = (store, slot, FS) => (FS || base.FS).Career.create({ slot, storage: store, random: () => 0.4 });
const play = (c, won) => {
  const p = c.begin();
  return p && c.finish({ attempt: p.attempt, score: won ? [2, 1] : [0, 1], pens: null, winner: won ? 0 : 1 });
};

// ---------------------------------------------------------------- places
{
  const mem = shelf({ [CLASSIC]: text(fx.classic()) });
  const was = mem.mem[CLASSIC];
  const c = make(mem);
  const r = make(mem, 'rookie');
  ok('an old career opens as Classic', c.load() === 'ok' && c.view().rules === 'classic' && c.view().origin.name === 'Barcelona');
  ok('looking at it writes nothing', mem.mem[CLASSIC] === was);
  ok('beside it there is no Rookie career yet', r.load() === 'none' && !r.exists());
  ok('a Rookie career starts beside it', r.start('brazil') && r.view().rules === 'rookie' && mem.mem[CLASSIC] === was && JSON.parse(mem.mem[ROOKIE]).rules === 'rookie');
  play(r, true);
  ok('and is played beside it', JSON.parse(mem.mem[ROOKIE]).seq > 0 && mem.mem[CLASSIC] === was);
  const kept = mem.mem[ROOKIE];
  play(c, true);
  ok('the Classic one goes on, and never says what rules it has', mem.mem[ROOKIE] === kept && !('rules' in JSON.parse(mem.mem[CLASSIC])) && JSON.parse(mem.mem[CLASSIC]).rev > 7);
}
{
  const mem = shelf({ [CLASSIC]: text(fx.rookie()), [ROOKIE]: text(fx.classic()) });
  ok('a career in the wrong place is not read as the other kind', make(mem).load() === 'broken' && make(mem, 'rookie').load() === 'broken');
  for (const rules of ['legend', 2, null, {}, '']) {
    const odd = shelf({ [CLASSIC]: text(Object.assign(fx.classic(), { rules })), [ROOKIE]: text(Object.assign(fx.classic(), { rules })) });
    ok('rules nobody knows (' + text(rules) + ') are not an empty place', make(odd).load() === 'broken' && make(odd, 'rookie').load() === 'broken');
  }
}

// ---------------------------------------------------------------- a new one over an old one
{
  const mem = shelf({ [CLASSIC]: text(fx.classic()), [ROOKIE]: text(fx.long()) });
  const r = make(mem, 'rookie');
  r.load();
  const was = mem.mem[ROOKIE];
  ok('a replaced Rookie career is put aside as it was', r.start('argentina') && mem.mem[ASIDE] === was && JSON.parse(mem.mem[ROOKIE]).origin === 'argentina');
  const tight = shelf({ [CLASSIC]: text(fx.classic()), [ROOKIE]: text(fx.long()) });
  const set = tight.setItem;
  tight.setItem = (k, v) => {
    if (k === ASIDE) throw new Error('full');
    set(k, v);
  };
  const t = make(tight, 'rookie');
  t.load();
  const before = text(tight.mem);
  ok('with no room to put it aside nothing is replaced', t.start('argentina') === false && text(tight.mem) === before && t.view().origin.id === 'barcelona' && /room/.test(t.notice()));
  const torn = shelf({ [ROOKIE]: '{"v":9,"rules":"rookie"}' });
  const b = make(torn, 'rookie');
  ok('one that cannot be read is put aside too, under .bad', b.load() === 'broken' && b.start('brazil') && torn.mem[ROOKIE + '.bad'] === '{"v":9,"rules":"rookie"}' && !(ASIDE in torn.mem));
}

// ---------------------------------------------------------------- writing
{
  const full = shelf({ [CLASSIC]: text(fx.classic()), [ROOKIE]: text(fx.rookie()) });
  const both = [CLASSIC, ROOKIE].map((k) => full.mem[k]);
  const set = full.setItem;
  for (const [name, broken] of [['throws', () => { throw new Error('full'); }], ['says yes and keeps nothing', () => {}]]) {
    full.setItem = broken;
    const r = make(full, 'rookie');
    r.load();
    play(r, true);
    ok('storage that ' + name + ': it says so, the old save stays, and progress is held', !r.saved && r.unsaved() !== null && same(both, [CLASSIC, ROOKIE].map((k) => full.mem[k])));
    full.setItem = set;
    play(r, true);
    ok('and it is written once it fits (' + name + ')', r.saved && JSON.parse(full.mem[ROOKIE]).seq > JSON.parse(both[1]).seq && full.mem[CLASSIC] === both[0]);
    full.mem[ROOKIE] = both[1];
  }
  for (const slot of ['classic', 'rookie']) {
    const key = Save.keyOf(slot);
    const mem = shelf({ [CLASSIC]: text(fx.classic()), [ROOKIE]: text(fx.rookie()) });
    const c = make(mem, slot);
    c.load();
    mem.mem[key] = text(Object.assign(fx.rookie(), { v: 3 }));
    const newer = mem.mem[key];
    play(c, true);
    ok('a newer game wrote a ' + slot + ' career meanwhile: it is not written over', mem.mem[key] === newer && !c.saved && c.unsaved() !== null);
  }
  // Two tabs of the same career, and one of each.
  const mem = shelf({ [CLASSIC]: text(fx.classic()), [ROOKIE]: text(fx.rookie()) });
  const [a, b, old] = [make(mem, 'rookie'), make(mem, 'rookie'), make(mem)];
  [a, b, old].forEach((c) => c.load());
  play(a, true);
  const now = mem.mem[ROOKIE];
  const plan = b.begin();
  ok('a second tab takes what the first one saved', plan === null && mem.mem[ROOKIE] === now && b.view().team.captain.xp === a.view().team.captain.xp && /tab/.test(b.notice()));
  play(old, true);
  ok('and the other career never notices', mem.mem[ROOKIE] === now && a.sync() === false);
}

// ---------------------------------------------------------------- copies
{
  const S = base.FS.Save;
  const legends = text(L.cleanStore({ list: [L.fresh()] }));
  const full = shelf({ [CLASSIC]: text(fx.classic()), [ROOKIE]: text(fx.long()), 'fightsoccer.legends': legends });
  const snap = (s) => text([CLASSIC, ROOKIE, 'fightsoccer.legends'].map((k) => s.mem[k] || null));
  L.store = L.cleanStore(null);
  const data = S.fromText(S.toCode(S.collect(full))).data;
  const d = S.describe(data);
  ok('a copy holds both careers and says which is which', d.say.some((t) => /^Barcelona Classic career/.test(t)) && d.say.some((t) => /^Barcelona Rookie career/.test(t)) && !d.bad.length, d);
  const other = shelf();
  ok('and both go onto a new device', S.restore(other, data) && snap(other) === snap(full), other.mem);
  ok('and both can be undone', S.undo(other) && !(CLASSIC in other.mem) && !(ROOKIE in other.mem));

  // A copy made before there were Rookie careers.
  const older = { v: 1, career: Object.assign(fx.classic(), { id: 'before', origin: 'madrid' }) };
  const plan = S.plan(full, older);
  const was = full.mem[ROOKIE];
  const all = snap(full);
  ok('an old copy says what it replaces', plan.find((p) => p.name === 'career').use && plan.find((p) => p.name === 'career').title === 'Classic career' && !plan.find((p) => p.name === 'rookie').use);
  ok('an old copy leaves the Rookie career alone', S.restore(full, older) && full.mem[ROOKIE] === was && JSON.parse(full.mem[CLASSIC]).id === 'before');
  ok('and undo brings the Classic one back', S.undo(full) && snap(full) === all);
  ok('a copy with only a Rookie career leaves the Classic one alone', S.restore(full, { v: 1, rookie: fx.rookie() }) && full.mem[CLASSIC] === text(fx.classic()) && JSON.parse(full.mem[ROOKIE]).id === 'fixnew' && S.undo(full) && snap(full) === all);
  ok('careers in each other\'s place are refused and named', same(plain(S.describe({ career: fx.rookie(), rookie: fx.classic() }).bad), ['career', 'Rookie career']) && !S.restore(full, { career: fx.rookie(), rookie: fx.classic() }) && snap(full) === all);
  ok('the oldest saves still come in, as Classic', (() => {
    const v1 = shelf({ [OLD]: full.mem[OLD] || 'x' });
    return make(v1).load() === 'broken' && make(v1, 'rookie').load() === 'none';
  })());
  for (let room = 0; room < 5; room++) {
    for (const quiet of [false, true]) {
      const tight = shelf(plain(full.mem));
      const set = tight.setItem;
      let n = 0;
      tight.setItem = (k, v) => {
        if (n++ !== room) return set(k, v);
        if (!quiet) throw new Error('full');
      };
      const did = S.restore(tight, { v: 1, career: older.career, rookie: fx.rookie(), legends: L.cleanStore({ list: [L.fresh(), L.fresh()] }) });
      if (n > room) ok('a restore that fails at write ' + room + (quiet ? ' without a word' : '') + ' changes nothing', !did && snap(tight) === all);
    }
  }
  const swap = shelf({ [ROOKIE]: text(fx.rookie()), [ASIDE]: text(fx.long()), [CLASSIC]: text(fx.classic()) });
  ok('a replaced Rookie career can be brought back, and the other is kept', /Rookie/.test(S.aside(swap)) && S.swap(swap) && swap.mem[ROOKIE] === text(fx.long()) && swap.mem[ASIDE] === text(fx.rookie()) && swap.mem[CLASSIC] === text(fx.classic()));
  ok('nothing to bring back, nothing done', S.aside(full) === '' && !S.swap(full) && snap(full) === all);
}

// ---------------------------------------------------------------- the doors
const device = (mem) => Object.assign(game({ store: mem }), { mem });
const doors = (w) => Array.from(w.FS.Workshop.roadDoors(w.FS.Road.preview()), (d) => [d.id, d.slot]);
const act = (w, q) => {
  w.FS.CareerView.on(q);
  return w.FS.App.state + '/' + w.FS.CareerView.screen;
};
{
  const w = device({});
  ok('a new device has one door, to a Rookie career', same(doors(w), [['road', 'rookie']]));
  w.FS.Road.open();
  act(w, { a: 'start', origin: 'barcelona' });
  ok('and what it starts is a Rookie career', !!w.mem[ROOKIE] && !w.mem[CLASSIC] && same(doors(w), [['road', 'rookie']]));
}
{
  const mem = { [CLASSIC]: text(fx.classic()) };
  let w = device(mem);
  const was = w.mem[CLASSIC];
  ok('with an old career there are two, its own first', same(doors(w), [['road', 'classic'], ['road:rookie', 'rookie']]));
  ok('looking at them writes nothing', w.mem[CLASSIC] === was && Object.keys(w.mem).filter((k) => /career/.test(k)).length === 1);
  w.FS.Road.open('classic');
  ok('Classic opens where it was', act(w, { a: 'go', to: 'origin' }) === 'career/origin');
  ok('BACK from a new career leads back to it', act(w, { a: 'back' }) === 'career/hub' && w.FS.CareerView.kit.S.vm.rules === 'classic');
  act(w, { a: 'go', to: 'origin' });
  act(w, { a: 'start', origin: 'madrid' });
  ok('NEW CAREER there starts a Rookie one beside it', JSON.parse(w.mem[ROOKIE]).origin === 'madrid' && JSON.parse(w.mem[CLASSIC]).id === 'fixold' && w.FS.CareerView.kit.S.vm.rules === 'rookie');
  ok('the one played last comes first', same(doors(w), [['road', 'rookie'], ['road:classic', 'classic']]) && w.mem[SLOT] === 'rookie');
  w = device(w.mem);
  ok('also after a reload', same(doors(w), [['road', 'rookie'], ['road:classic', 'classic']]));
  w.FS.Road.open();
  act(w, { a: 'go', to: 'origin' });
  const said = w.FS.CareerView.kit.S.extra;
  ok('replacing a Rookie career names it', /Madrid Rookie/.test(said.replace) && said.classic === 'ok', said.replace);
  w.FS.Road.open('classic');
  ok('and back to Classic', w.FS.CareerView.kit.S.vm.origin.id === 'barcelona' && doors(w)[0][1] === 'classic');
}
{
  const w = device({ [CLASSIC]: '{"v":2,"rules":"later"}', [ROOKIE]: text(fx.rookie()) });
  const d = doors(w);
  ok('a Classic career that cannot be read still has its door', d.some((q) => q[1] === 'classic') && d[0][1] === 'rookie', d);
  let panel = 0;
  w.FS.Save.open = () => panel++;
  w.FS.Road.open('classic');
  ok('behind it is the panel that can put a copy back', panel === 1);
  w.FS.Road.open('rookie');
  act(w, { a: 'go', to: 'origin' });
  act(w, { a: 'start', origin: 'madrid' });
  ok('and nothing on the way writes over it', w.mem[CLASSIC] === '{"v":2,"rules":"later"}');
}

console.log(bad ? 'FAILED (' + bad + ')' : 'OK');
process.exit(bad ? 1 : 0);
