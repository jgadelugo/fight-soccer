'use strict';
// View models for every screen of js/crewview.js, made from the careers of
// tools/crewfixture.js. Not a check itself. js/crewmatch.js makes the real ones; these
// only have the shapes of docs/legends/crew-interface.md. It runs in the browser too,
// for tools/crewview-preview.js.
(function (root) {
  function make(FS, cx) {
    const copy = (o) => JSON.parse(JSON.stringify(o));
    const mem = (data) => ({ getItem: (k) => (Object.prototype.hasOwnProperty.call(data, k) ? data[k] : null), setItem() {}, removeItem() {} });
    const made = {};
    // The four a career walks out with, as its own screens draw them.
    function cardsOf(save, rules) {
      const data = { [FS.CareerSave.keyOf(rules)]: JSON.stringify(save), [FS.CareerSave.SLOT]: rules };
      const c = FS.Career.create({ slot: rules, storage: mem(data) });
      c.load(true);
      const t = c.view().team;
      return [t.gk, t.captain].concat(t.out);
    }
    function team(name, format) {
      const level = format === 'level';
      const key = name + (level ? ':level' : '');
      if (made[key]) return copy(made[key]);
      const crew = cx.crew(name);
      const spec = copy(cx.CAREERS[name]);
      if (level) Object.assign(spec, { rules: 'rookie', level: 1, lv: {}, mv: {}, duos: [] });
      const save = cx.make(spec);
      const cards = cardsOf(save, save.rules === 'rookie' ? 'rookie' : 'classic');
      const duos = level ? [] : crew.duos.map((d) => {
        const q = FS.Chemistry.DUOS[d.id];
        const n = (k) => cards.find((c) => c.key === k).n;
        return { id: d.id, name: q.name, icon: q.icon, color: q.color, text: q.text, tier: d.tier, a: d.a, b: d.b, who: [n(d.a), n(d.b)] };
      });
      made[key] = {
        name: crew.name, short: crew.short, full: crew.full, kit: crew.kit, emblem: null, rules: crew.rules, captain: crew.captain, cards,
        ovr: Math.round(cards.reduce((a, c) => a + c.ovr, 0) / 4), top: cards.reduce((a, c) => (c.ovr > a.ovr ? c : a)).key, duos,
      };
      return copy(made[key]);
    }

    const formats = (you, them) => [
      { id: 'trained', name: 'As Trained', text: 'Real levels, moves and duos.', off: you && them && you.rules !== them.rules ? 'one crew is Classic and one is Rookie.' : '' },
      { id: 'level', name: 'Level Field', text: 'Everybody starts as a rookie. No duos.', off: '' },
    ];
    function changes(name) {
      const crew = cx.crew(name);
      const t = team(name);
      const out = [];
      for (const c of t.cards) {
        if (crew.lv[c.key] > 1) out.push({ key: c.key, n: c.n, icon: '⬇️', text: 'Level ' + crew.lv[c.key] + ' plays as level 1, with no training.' });
        if (c.move && c.move.slot > 1) out.push({ key: c.key, n: c.n, icon: c.move.icon, text: c.move.name + ' sits out. Rookies do not have it.' });
      }
      for (const d of t.duos) out.push({ key: d.a, n: d.who.join(' + '), icon: d.icon, text: d.name + ' is off.' });
      return out;
    }
    const venues = () => FS.VENUE_ORDER.map((id) => ({ id, name: FS.VENUES[id].name }));
    const slots = () => [{ id: 'rookie', name: 'Azotea', captain: 'Ñandúçãõéíóú', on: true }, { id: 'classic', name: 'London', captain: 'Gaffer Jo', on: false }];
    const code = 'FS-C1-' + 'WzEsInJvb2tpZSIsIkJhcmNlbG9uYSIsIkJDTiIsIlJvbXBlb2xhcyJd'.repeat(9) + 'x7Qa';
    const share = (state, o) => Object.assign({ can: true, state: state || '', code: state === 'failed' ? code : '', message: '' }, o);

    const poster = (name, o) => Object.assign({
      you: team(name, o && o.format), format: 'trained', formats: formats(), venue: 'rio', venues: venues(), slots: [], reply: null, share: share(),
    }, o);
    function received(you, them, o) {
      const mixed = you && cx.crew(you).rules !== cx.crew(them).rules;
      const format = (o && o.format) || (mixed ? 'level' : 'trained');
      const a = you ? team(you, format) : null;
      const b = team(them, format);
      const far = a && Math.abs(a.ovr - b.ovr) > 4;
      return Object.assign({
        you: a, them: b, format, formats: formats(you ? cx.crew(you) : null, cx.crew(them)),
        suggest: far ? { id: 'level', why: 'your teams are far apart.' } : { id: format, why: '' },
        changes: { you: you ? changes(you) : [], them: changes(them) }, venue: venues()[1], said: '', slots: [], share: share(),
      }, o);
    }
    function result(you, them, o) {
      const a = team(you);
      const b = team(them);
      const duo = (team) => (d) => ({ team, name: d.name, icon: d.icon, color: d.color, n: 3 - team * 2 });
      return Object.assign({
        you: a, them: b, format: 'trained', venue: venues()[1], score: [3, 2], pens: null, winner: 0,
        highlights: [
          { id: 'winner', icon: '⚽', title: 'The winner', text: a.cards[1].n + ' scored the goal that decided it.', team: 0, key: 'captain' },
          { id: 'saves', icon: '🧤', title: 'Wall of gloves', text: b.cards[0].n + ' stopped 5 shots.', team: 1, key: b.cards[0].key },
          { id: 'move', icon: a.cards[2].special.icon, title: a.cards[2].special.name, text: a.cards[2].n + ' used it twice.', team: 0, key: a.cards[2].key },
          { id: 'fight', icon: '🥊', title: 'Fight night', text: a.cards[3].n + ' won a fight and kept the ball.', team: 0, key: a.cards[3].key },
        ],
        duos: a.duos.map(duo(0)).concat(b.duos.slice(0, 1).map(duo(1))),
      }, o);
    }
    const trouble = (kind, them, acts, o) => Object.assign({ kind, them: them ? team(them) : null, acts, share: share() }, o);

    // Every screen and state, by name. Each call gives new objects.
    const reply = (to, message) => ({ to, message });
    const cases = {
      poster: () => ['poster', poster('barcelona')],
      'poster-madrid': () => ['poster', poster('madrid', { venue: 'par' })],
      'poster-long': () => ['poster', poster('home', { venue: 'bue', slots: slots() })],
      'poster-fresh': () => ['poster', poster('fresh')],
      'poster-maxed': () => ['poster', poster('maxed', { venue: 'par' })],
      'poster-classic': () => ['poster', poster('classic', { slots: slots() })],
      'poster-level': () => ['poster', poster('maxed', { format: 'level' })],
      'poster-copied': () => ['poster', poster('barcelona', { share: share('copied') })],
      'poster-shared': () => ['poster', poster('barcelona', { share: share('shared') })],
      'poster-busy': () => ['poster', poster('barcelona', { share: share('busy') })],
      'poster-cannot': () => ['poster', poster('barcelona', { share: share('', { can: false }) })],
      'poster-failed': () => ['poster', poster('barcelona', { share: share('failed') })],
      'poster-reply': () => ['poster', poster('madrid', { venue: 'bue', reply: reply('Barcelona', 'I beat your Barcelona 3-2. Can you beat my Madrid?') })],
      'poster-reply-long': () => ['poster', poster('home', { slots: slots(), reply: reply('Ñandúçãõéíóú', 'I played your Ñandúçãõéíóú 10-9 on penalties. Can you beat my Los de Arriba?') })],
      received: () => ['received', received('madrid', 'barcelona', { said: 'I beat your Madrid 3-2. Can you beat my Barcelona?' })],
      'received-quiet': () => ['received', received('madrid', 'barcelona')],
      'received-twins': () => ['received', received('mirror', 'barcelona')],
      'received-long': () => ['received', received('home', 'maxed', { slots: slots(), said: 'I beat your Ñandúçãõéíóú 12-11 on penalties. Can you beat mine?' })],
      'received-mixed': () => ['received', received('classic', 'madrid')],
      'received-level': () => ['received', received('fresh', 'maxed', { format: 'level' })],
      'received-nocareer': () => ['received', received(null, 'barcelona', { said: 'I beat your Madrid 3-2. Can you beat my Barcelona?' })],
      'received-nocareer-long': () => ['received', received(null, 'home', { share: share('copied') })],
      'received-nocareer-failed': () => ['received', received(null, 'barcelona', { share: share('failed') })],
      paste: () => ['paste', { error: '' }],
      result: () => ['result', result('madrid', 'barcelona')],
      'result-lost': () => ['result', result('barcelona', 'madrid', { score: [1, 2], winner: 1 })],
      'result-pens': () => ['result', result('home', 'maxed', { score: [2, 2], pens: [5, 4], winner: 0 })],
      'result-quiet': () => ['result', result('fresh', 'classic', { score: [0, 1], winner: 1, highlights: [], duos: [] })],
      'trouble-save': () => ['trouble', trouble('save', 'barcelona', ['road', 'copy', 'back'])],
      'trouble-match': () => ['trouble', trouble('match', 'home', ['level', 'copy', 'back'])],
      'trouble-none': () => ['trouble', trouble('none', null, ['paste', 'road', 'back'])],
      'trouble-failed': () => ['trouble', trouble('save', 'madrid', ['road', 'copy', 'back'], { share: share('failed') })],
    };
    for (const kind of ['empty', 'big', 'broken', 'old', 'new', 'rules']) {
      cases['paste-' + kind] = () => ['paste', { error: kind }];
      cases['trouble-' + kind] = () => ['trouble', trouble(kind, null, kind === 'old' || kind === 'new' ? ['back'] : ['paste', 'back'])];
    }
    return { team, poster, received, result, trouble, share, cases };
  }
  if (typeof module === 'object' && module.exports) module.exports = make;
  else root.crewViewFixture = make;
})(this);
