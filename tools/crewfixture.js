'use strict';
// Made-up careers and crews for Bring Your Crew. Not a check itself, and nobody's real save.
//   const cx = require('./crewfixture.js')(FS); // after the game's files are loaded
//   cx.career('barcelona')   a career as it is saved
//   cx.crew('barcelona')     the Crew that career sends, by js/crewcareer.js
//   cx.store('barcelona')    what localStorage holds on a device with that career
//   cx.make({ ... })         a career to order, see below
// Every call gives a new object. docs/legends/crew-interface.md
module.exports = function (FS) {
  const rx = require('./rookiefixture.js')(FS);
  const copy = (o) => JSON.parse(JSON.stringify(o));
  const M = FS.MoveList;
  const L = FS.Legends;
  const C = FS.Chemistry;
  const XP = FS.CareerGrowth.XP;

  // Captains of their own.
  const look = (o) => Object.assign({ skin: 2, hair: 'bun', hc: '#111111', beard: '', stache: false, acc: 'none', ac: '#ffd60a' }, o);
  const power = (o) => Object.assign({ act: 'blast', fx: 'push', size: 2, cost: 'tired', name: 'HOT SOUP', shout: 'SLURP!', color: '#ff7a1f', icon: '🥣', by: '' }, o);
  const LEGENDS = {
    abuela: { n: 'Abuela', num: 9, pos: 'fwd', look: look(), stats: { spd: 76, sho: 75, pas: 77, skl: 78, str: 69 }, perk: 'power', power: power() },
    tito: { n: 'Tito Trapo', num: 4, pos: 'def', look: look({ skin: 4, hair: 'mohawk', hc: '#d43b2a', beard: '#2b1a0e', acc: 'chain' }), stats: { spd: 72, sho: 70, pas: 76, skl: 77, str: 80 }, perk: 'tough', power: power({ act: 'wave', fx: 'freeze', size: 3, cost: 'dizzy', name: 'WET SOCKS', shout: '¡SPLASH!', color: '#7fe9ff', icon: '🧦', by: 'Primo' }) },
    // As much text as a design may hold, in letters that take the most room.
    longest: { n: 'Ñandúçãõéíóú', num: 99, pos: 'def', look: look({ skin: 5, hair: 'mohawk', hc: '#d43b2a', beard: '#2b1a0e', stache: true, acc: 'shades' }), stats: { spd: 72, sho: 70, pas: 76, skl: 77, str: 80 }, perk: 'tough', power: power({ act: 'throw', fx: 'freeze', size: 3, cost: 'dizzy', name: 'ÑÁÉÍÓÚÜÇÃÕÑÁÉÍÓÚÜÇ', shout: '¡ÑÁÉÍÓÚÜÇÃÕÑÁÉ!', color: '#7fe9ff', icon: '🕵🏽‍♂️', by: 'Ñandúçãõéíóú' }) },
  };
  const legend = (id) => L.toRookie(LEGENDS[id]);

  const WHY = { engines: 'g', magic: 't', wall: 'd', force: 'f' };
  // o: { id, rules: 'rookie' | 'classic', origin: id or { name, crew, kit, ... }, captain: a key of LEGENDS or a ready id,
  //   gk, out: [a, b], bench: [ids], level, lv: { key: n }, mv: { key: moveId }, duos: [[a, b, kind, tier]] }
  function make(o) {
    const rules = o.rules || 'rookie';
    const rookie = rules === 'rookie';
    const G = FS.CareerGrowth.under(rules);
    const s = rookie ? rx.rookie() : rx.classic();
    s.id = o.id || 'crewfix';
    s.origin = copy(o.origin || 'barcelona');
    const custom = Object.prototype.hasOwnProperty.call(LEGENDS, o.captain);
    s.captain = custom ? { kind: 'custom', legend: rookie ? legend(o.captain) : L.full(LEGENDS[o.captain]) } : { kind: 'ready', id: o.captain };
    s.captainOpen = custom;
    s.captainDone = custom;
    const free = FS.STARS.filter((q) => ![o.gk].concat(o.out, o.bench || []).includes(q.id));
    const field = free.filter((q) => q.pos !== 'gk').map((q) => q.id);
    const bench = o.bench || [field[0]];
    const foes = field.filter((id) => !bench.includes(id));
    s.team = { gk: o.gk, out: o.out.slice(), bench: bench.slice() };
    s.signing = { you: bench[0], rival: null, replaced: null };
    const gk = free.find((q) => q.pos === 'gk').id;
    const theirs = FS.Career.pairOf(s.origin)[1];
    s.rival = { captain: theirs, gk, out: [foes[0], foes[1]], bench: [], people: {} };
    for (const k of [theirs, gk, foes[0], foes[1]]) s.rival.people[k] = { xp: 100 };
    s.people = {};
    for (const k of ['captain', o.gk].concat(o.out, bench)) {
      const base = k === 'captain' ? (custom ? L.star(s.captain.legend) : rookie ? L.star(FS.CareerRookie.captain(FS.Career.ready(o.captain))) : L.star(FS.Career.ready(o.captain))) : rookie ? FS.CareerRookie.star(k) : FS.STARS.find((q) => q.id === k);
      const level = (o.lv && o.lv[k]) || o.level || 1;
      let p = rx.person(XP[level - 1], [], k === 'captain' ? 'captain' : k === bench[0] ? 'pack' : 'start');
      if (rookie) p.picks = FS.CareerRookie.picks(base, level);
      else {
        for (;;) {
          const c = G.choice(p, base);
          const q = c && c.options.find((x) => !x.off);
          const next = q && G.pick(p, base, q.id);
          if (!next) break;
          p = next;
        }
      }
      s.people[k] = p;
    }
    if (rookie) {
      s.powers = { eq: copy(o.mv || {}), ch: {}, seen: [], got: {}, use: {} };
      for (const k of Object.keys(s.people)) s.powers.ch[k] = { n: 1, tags: [], easy: 0, by: G.levelOf(s.people[k].xp).level >= 10 ? 'feat' : '' };
      s.powers = FS.CareerMoves.sync(s.powers, Object.keys(s.people).map((key) => ({ key, level: G.levelOf(s.people[key].xp).level, evo: (s.people[key].picks.find((q) => q.l === M.EVO_LEVEL) || {}).id || null })), null);
    }
    s.chem = C.fresh();
    for (const [a, b, kind, tier] of o.duos || []) s.chem.you[C.key(a, b)] = { x: C.TIERS[tier].at, n: 9, w: 5, g: 0, t: 0, d: 0, f: 0, u: 1, k: kind, [WHY[kind]]: C.DUOS[kind].need };
    return copy(s);
  }

  const HOME = { name: 'Azotea', crew: 'Los de Arriba', kit: 6, rival: 'Sotano', rivalCrew: 'Los de Abajo', rivalKit: 3 };
  // The people of the examples. barcelona and madrid are the two cousins of the walkthrough.
  const CAREERS = {
    barcelona: { id: 'cxbcn', origin: 'barcelona', captain: 'abuela', gk: 'dibu', out: ['oscar', 'becks'], bench: ['chipi', 'arana'], lv: { captain: 8, dibu: 9, oscar: 7, becks: 7, chipi: 4 }, mv: { captain: 'c.cross', dibu: 'dibu.stare', becks: 'becks.corner' }, duos: [['captain', 'becks', 'engines', 2], ['dibu', 'oscar', 'wall', 1]] },
    madrid: { id: 'cxmad', origin: 'madrid', captain: 'tito', gk: 'dibu', out: ['bala', 'becks'], bench: ['rainha', 'loco'], lv: { captain: 7, dibu: 6, bala: 8, becks: 9, rainha: 3 }, mv: { dibu: 'dibu.fake', bala: 'bala.ricochet', becks: 'becks.backspin' }, duos: [['bala', 'becks', 'magic', 2]] },
    // The same four as barcelona, trained another way: a mirror.
    mirror: { id: 'cxmir', origin: 'barcelona', captain: 'abuela', gk: 'dibu', out: ['oscar', 'becks'], lv: { captain: 4, dibu: 3, oscar: 10, becks: 5 }, mv: { oscar: 'oscar.inferno' }, duos: [['captain', 'oscar', 'force', 3]] },
    fresh: { id: 'cxnew', origin: 'colombia', captain: 'trueno', gk: 'loco', out: ['tarzan', 'becks'], level: 1 },
    maxed: { id: 'cxmax', origin: 'brazil', captain: 'tito', gk: 'arana', out: ['juancho', 'magic'], level: 10, mv: { captain: 'c.full', arana: 'arana.' + M.of('arana')[3].id.split('.')[1], juancho: 'juancho.midnight', magic: 'magic.finale' }, duos: [['captain', 'magic', 'engines', 3], ['arana', 'juancho', 'wall', 3]] },
    home: { id: 'cxhom', origin: HOME, captain: 'longest', gk: 'loco', out: ['caroloca', 'migue'], level: 6, mv: { captain: 'c.lane' } },
    classic: { id: 'cxcls', rules: 'classic', origin: 'london', captain: 'gaffer', gk: 'loco', out: ['tarzan', 'zizou'], level: 7, duos: [['captain', 'zizou', 'engines', 2]] },
    classictwo: { id: 'cxcl2', rules: 'classic', origin: 'venezuela', captain: 'tito', gk: 'loco', out: ['zizou', 'migue'], level: 4 },
  };
  const career = (name) => make(copy(CAREERS[name]));
  const slotOf = (s) => (s.rules === 'rookie' ? 'rookie' : 'classic');
  // Through the save's own reader, as the game would.
  const read = (s) => FS.CareerSave.parse(JSON.stringify(s), slotOf(s));
  const ALL = () => FS.STARS.map((q) => q.id);
  const crew = (name) => FS.CrewCareer.from(read(typeof name === 'string' ? career(name) : name), ALL());
  // What is stored on a device with these careers, one for each set of rules. The first was played last.
  function store(...names) {
    const out = {};
    names.forEach((name, i) => {
      const s = career(name);
      const slot = slotOf(s);
      out[FS.CareerSave.keyOf(slot)] = JSON.stringify(s);
      if (!i) out[FS.CareerSave.SLOT] = slot;
    });
    return out;
  }
  const challenge = (name, o) => Object.assign({ v: 1, crew: crew(name), format: 'trained', venue: 'rio', claim: null }, o);
  return { LEGENDS, NAMES: Object.keys(CAREERS), CAREERS, legend, make, career, read, crew, store, challenge, copy };
};
