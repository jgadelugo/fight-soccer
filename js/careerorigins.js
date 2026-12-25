'use strict';
// Fight Soccer — Road to Legend: who is who. The fourteen homes and one of your own:
// crews, kits and ready-made captains. Data and checks only: the rules are js/career.js.
(function () {
  const FS = window.FS;
  const C = (FS.Career = {});
  const L = FS.Legends;
  const Ch = FS.CareerChapters;

  // ---------------------------------------------------------------- who is who
  const kit = (c1, c2, shorts, socks, gk) => ({ c1, c2, shorts, socks, gk });
  C.ORIGINS = {};
  C.PAIRS = {};
  C.CAPTAINS = { mareo: 'DJ Mareo', chancla: 'Tía Chancla', siesta: 'Profe Siesta', beto: 'Yeti Beto', iman: 'Don Imán', nonna: 'Nonna Cañón' };
  // Two crews that cannot stand each other. side: [id, name, kind, short, crew, kit, captain]
  function pair(a, b) {
    for (const [me, other] of [[a, b], [b, a]]) {
      const [id, name, kind, short, crew, colors, captain] = me;
      C.ORIGINS[id] = { id, name, kind, short, crew, kit: colors, rivalOrigin: other[0] };
      C.PAIRS[id] = [captain, other[6]];
    }
  }
  pair(
    ['barcelona', 'Barcelona', 'city', 'BCN', 'Rompeolas', kit('#12b5a6', '#fff3d6', '#0d3b4c', '#fff3d6', '#ff8a1f'), 'mareo'],
    ['madrid', 'Madrid', 'city', 'MAD', 'Gatos del Barrio', kit('#7a3ff2', '#ffd60a', '#22143f', '#ffd60a', '#6dfc9a'), 'chancla']
  );
  pair(
    ['brazil', 'Brazil', 'country', 'BRA', 'Faísca', kit('#ff7a1a', '#18181f', '#18181f', '#ff7a1a', '#19e6ff'), 'iman'],
    ['argentina', 'Argentina', 'country', 'ARG', 'La Yapa', kit('#e83e8c', '#ffffff', '#3a1030', '#ffffff', '#c7f000'), 'beto']
  );
  pair(
    ['portugal', 'Portugal', 'country', 'POR', 'Sete Ondas', kit('#0f8f6b', '#ffe3a3', '#08382b', '#ffe3a3', '#ff5d8f'), 'brisa'],
    ['spain', 'Spain', 'country', 'ESP', 'La Plazoleta', kit('#f4f1e8', '#2540b8', '#2540b8', '#f4f1e8', '#ff8a1f'), 'farol']
  );
  pair(
    ['mexico', 'Mexico', 'country', 'MEX', 'Los Tecolotes', kit('#5a2ea6', '#4ff0c0', '#1d0f38', '#4ff0c0', '#ffd60a'), 'cometa'],
    ['usa', 'USA', 'country', 'USA', 'Rooftop Rockets', kit('#c9d1de', '#e0482f', '#2b3245', '#e0482f', '#7dff6b'), 'mags']
  );
  pair(
    ['colombia', 'Colombia', 'country', 'COL', 'La Cuadra', kit('#f2c200', '#14532d', '#14532d', '#f2c200', '#e83e8c'), 'trueno'],
    ['venezuela', 'Venezuela', 'country', 'VEN', 'Los Turpiales', kit('#7c1f3f', '#ffb45e', '#2d0a18', '#ffb45e', '#38d9ff'), 'turpi']
  );
  pair(
    ['milan', 'Milan', 'city', 'MIL', 'Navigli Nove', kit('#111111', '#4cc9f0', '#111111', '#4cc9f0', '#f72585'), 'nebbia'],
    ['turin', 'Turin', 'city', 'TOR', 'Sotto i Portici', kit('#e9ecef', '#9d174d', '#9d174d', '#e9ecef', '#22c55e'), 'portico']
  );
  pair(
    ['london', 'London', 'city', 'LDN', 'Nutmeg Lane', kit('#1d4ed8', '#f97316', '#0b1d52', '#f97316', '#a3e635'), 'gaffer'],
    ['manchester', 'Manchester', 'city', 'MNC', 'Canal Rats', kit('#3f3f46', '#a3e635', '#18181b', '#a3e635', '#fb7185'), 'dynamo']
  );

  // The captains who are not street captains: made with the creator's parts.
  const LEGENDS = {};
  function captain(id, n, num, pos, build, perk, look, power) {
    const w = L.cleanPower(power);
    LEGENDS[id] = L.clean({ n, num, pos, look, stats: L.build(build, w), perk, power: w });
    C.CAPTAINS[id] = n;
  }
  const move = (act, fx, size, cost, name, shout, color, icon) => ({ act, fx, size, cost, name, shout, color, icon });
  captain('brisa', 'Capi Brisa', 7, 'fwd', 'striker', 'speed', { skin: 2, hair: 'long', hc: '#2b1a0e', acc: 'none' }, move('blast', 'push', 3, 'slow', 'SEA BREEZE', 'WHOOSH!', '#7fe9ff', '🌊'));
  captain('farol', 'Paco Farol', 5, 'def', 'bruiser', 'tough', { skin: 2, hair: 'short', hc: '#111111', stache: true }, move('throw', 'dizzy', 3, 'none', 'LAMPPOST', '¡LUZ!', '#ffe94a', '💡'));
  captain('cometa', 'Lupe Cometa', 11, 'fwd', 'engine', 'quick', { skin: 3, hair: 'pony', hc: '#111111' }, move('dash', 'knock', 2, 'none', 'COMET TAIL', '¡VOY!', '#c79bff', '☄️'));
  captain('mags', 'Big Mags', 4, 'def', 'bruiser', 'brawn', { skin: 4, hair: 'afro', hc: '#111111', acc: 'chain' }, move('grow', 'push', 2, 'slow', 'WATER TOWER', 'TIMBER!', '#ff6a1f', '🗼'));
  captain('trueno', 'Nico Trueno', 9, 'fwd', 'striker', 'power', { skin: 3, hair: 'curls', hc: '#2b1a0e' }, move('shot', 'knock', 2, 'tired', 'DRUM ROLL', '¡BUM!', '#ffe94a', '🥁'));
  captain('turpi', 'Maru Turpial', 6, 'def', 'engine', 'lungs', { skin: 3, hair: 'bun', hc: '#111111', acc: 'none' }, move('wave', 'dizzy', 2, 'dizzy', 'DAWN CHORUS', '¡PIO!', '#ffb45e', '🐦'));
  captain('nebbia', 'Sara Nebbia', 8, 'fwd', 'engine', 'sweet', { skin: 1, hair: 'mane', hc: '#d9b45a' }, move('wave', 'fool', 3, 'dizzy', 'THICK FOG', 'DOVE?', '#ffffff', '🌫️'));
  captain('portico', 'Bruno Arco', 3, 'def', 'bruiser', 'tough', { skin: 2, hair: 'bald', beard: '#2b1a0e' }, move('pull', 'push', 3, 'none', 'ARCHWAY', 'QUA!', '#ff4b4b', '🏛️'));
  captain('gaffer', 'Gaffer Jo', 10, 'fwd', 'engine', 'quick', { skin: 4, hair: 'cap', hc: '#111111' }, move('pull', 'fool', 3, 'none', 'NUTMEG', 'MEGS!', '#6dfc9a', '🥜'));
  captain('dynamo', 'Dee Dynamo', 2, 'def', 'striker', 'volley', { skin: 1, hair: 'mohawk', hc: '#d43b2a' }, move('blast', 'knock', 2, 'tired', 'LOCK GATES', 'SPLOSH!', '#7fe9ff', '🚣'));

  // Kits for a home of your own, each easy to tell from the others.
  C.KITS = [
    kit('#e23b3b', '#ffffff', '#8c1c1c', '#ffffff', '#ffd60a'),
    kit('#2563eb', '#ffffff', '#10275e', '#ffffff', '#ff8a1f'),
    kit('#16a34a', '#ffffff', '#0b4a22', '#ffffff', '#e83e8c'),
    kit('#facc15', '#18181f', '#18181f', '#facc15', '#19e6ff'),
    kit('#18181f', '#ffffff', '#18181f', '#ffffff', '#c7f000'),
    kit('#f4f4f5', '#3f3f46', '#d4d4d8', '#f4f4f5', '#7a3ff2'),
    kit('#7e22ce', '#ffffff', '#32176b', '#ffffff', '#6dfc9a'),
    kit('#ff6fb5', '#12343b', '#12343b', '#ff6fb5', '#ffe94a'),
  ];
  // '' for nothing left, or a word the creator would not put on a screen.
  C.cleanName = (text, max) => L.text(text, max || 12, '');
  const CUSTOM_PAIR = ['mareo', 'chancla'];
  const FIELDS = [['name', 12, 'Home'], ['crew', 18, 'Home Crew'], ['rival', 12, 'Away'], ['rivalCrew', 18, 'Away Crew']];
  const kitIndex = (v, d) => (Number.isInteger(v) && v >= 0 && v < C.KITS.length ? v : d);
  const same = (a, b) => a.toLowerCase() === b.toLowerCase();
  // A home of your own as asked for, or null when something about it is refused.
  C.custom = (o) => {
    if (!o || typeof o !== 'object') return null;
    const out = {};
    for (const [key, max] of FIELDS) out[key] = C.cleanName(o[key], max);
    out.kit = kitIndex(o.kit, -1);
    out.rivalKit = kitIndex(o.rivalKit, -1);
    const fine = FIELDS.every((f) => out[f[0]]) && out.kit >= 0 && out.rivalKit >= 0 && out.kit !== out.rivalKit && !same(out.name, out.rival) && !same(out.crew, out.rivalCrew);
    return fine ? out : null;
  };
  // The same from a save: whatever is wrong is replaced, so the career still plays.
  C.repair = (o) => {
    o = o && typeof o === 'object' ? o : {};
    const out = {};
    for (const [key, max, spare] of FIELDS) out[key] = C.cleanName(o[key], max) || spare;
    if (same(out.name, out.rival)) [out.name, out.rival] = ['Home', 'Away'];
    if (same(out.crew, out.rivalCrew)) [out.crew, out.rivalCrew] = ['Home Crew', 'Away Crew'];
    out.kit = kitIndex(o.kit, 0);
    out.rivalKit = kitIndex(o.rivalKit, 1);
    if (out.kit === out.rivalKit) out.rivalKit = (out.kit + 1) % C.KITS.length;
    return out;
  };
  // Your starting captain and your rival's, by where you are from. null: nowhere.
  C.pairOf = (origin) => (typeof origin === 'string' ? (Object.prototype.hasOwnProperty.call(C.PAIRS, origin) ? C.PAIRS[origin] : null) : origin ? CUSTOM_PAIR : null);
  // A ready-made captain's Legend, always a copy. ch: a chapter that may have its own.
  C.ready = (id, ch) => {
    const raw = typeof id === 'string' && (Object.prototype.hasOwnProperty.call(LEGENDS, id) ? LEGENDS[id] : Ch.captain(ch, id));
    return raw ? L.clean(raw) : null;
  };
})();
