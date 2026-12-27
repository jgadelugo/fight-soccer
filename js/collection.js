'use strict';
// Fight Soccer — Road to Legend: the album: every star ever signed, over all
// careers. docs/legends/career-interface.md
// It only ever grows: merging is a union, so two tabs, a restore or a new career
// can add to it and never take anything away. FS.Career loads after this file.
(function () {
  const FS = window.FS;
  const G = FS.CareerGrowth;
  const Col = (FS.Collection = { KEY: 'fightsoccer.collection.v1', VERSION: 1 });

  const obj = (o) => !!o && typeof o === 'object' && !Array.isArray(o);
  const word = (s) => typeof s === 'string' && s !== '' && s.length <= 60;
  const id = (s) => typeof s === 'string' && s !== '__proto__' && /^[\w-]{1,24}$/.test(s);
  const ids = (a) => (Array.isArray(a) ? a.filter(id) : []);
  const union = (a, b) => [...new Set(ids(a).concat(ids(b)))].sort();
  const bigger = (a, b) => (!word(a) ? (word(b) ? b : '') : word(b) && b > a ? b : a);
  const star = (k) => FS.STARS.find((s) => s.id === k) || null;

  // ---------------------------------------------------------------- the stars
  const tier = (k, name, color, icon, n) => ({ id: k, name, color, icon, n });
  Col.RARITY = {
    common: tier('common', 'COMMON', '#c9c9d6', '●', 1),
    rising: tier('rising', 'RISING', '#6dfc9a', '▲', 2),
    star: tier('star', 'STAR', '#5cc8ff', '★', 3),
    elite: tier('elite', 'ELITE', '#c79bff', '◆', 4),
    legend: tier('legend', 'LEGEND', '#ffd60a', '👑', 5),
  };
  const TIERS = {
    common: ['tarzan', 'becks', 'bala', 'rainha'],
    rising: ['loco', 'dibu', 'arana', 'capitano'],
    star: ['juancho', 'caroloca', 'josedelu', 'kyky', 'chipi'],
    elite: ['dinho', 'zizou', 'bicho', 'magic', 'migue', 'oscar'],
    legend: ['rei', 'diez', 'pulga'],
  };
  const RANK = Object.keys(TIERS);
  Col.rarity = (k) => RANK.find((t) => TIERS[t].includes(k)) || 'common';

  const CLUES = {
    tarzan: 'Ships with every new crew. Came with the vines.',
    becks: 'Ships with every new crew. So did his hair gel.',
    bala: 'Your rival borrows him first. Take him back.',
    rainha: 'She bows to nobody. Try a scout pack.',
    loco: 'Already in your goal. He thinks he is a striker.',
    dibu: 'Dances on your rival’s line. Invite him over.',
    arana: 'Eight arms, one net. Scout the spider.',
    capitano: 'Still tackling in the pickup game.',
    juancho: 'Salsa’s bouncer. Ask politely, from far away.',
    caroloca: 'Gone before you finish asking. Be quick.',
    josedelu: 'Waits for one perfect pass. Send it.',
    kyky: 'Too fast to scout. Scout anyway.',
    chipi: 'There are three of her. Sign the real one.',
    dinho: 'Looks left, goes right. Look for him right.',
    zizou: 'Very polite until the headbutt.',
    bicho: 'Only signs after a very good mirror check.',
    magic: 'Now you see him. Win, and you keep seeing him.',
    migue: 'Lightning strikes. Stand in the right street.',
    oscar: 'Survive OSCARZILLA. Then talk business.',
    rei: 'The King. Kings do not answer the first knock.',
    diez: 'The ref did not see him sign.',
    pulga: 'Small, quiet, impossible. Keep trying.',
  };
  Col.clue = (k) => CLUES[k] || 'Win them over in a scouting match.';

  const reward = (k, at, icon, name, text) => ({ id: k, at, icon, name, text });
  Col.REWARDS = [
    reward('friend', 6, '🤝', 'OLD FRIEND', 'A new career may bring one star from the album'),
    reward('headstart', 11, '🚀', 'HEAD START', 'A new crew starts with 40 XP each'),
    reward('reps', 16, '💪', 'EXTRA REPS', 'Training packs give 60 XP'),
    reward('house', 22, '🏆', 'FULL HOUSE', 'A new career opens with a Champion’s Pack'),
  ];

  // ---------------------------------------------------------------- the data
  // { v: 1, stars: { id: { careers: [id], best } }, cups: { id: { name, icon, careers } },
  //   careers: { id: { origin, chapters: [id] } }, seen: [starId] }
  // Keys and lists are sorted, so the same album is always the same text.
  const keys = (a, b) => union(Object.keys(obj(a) ? a : {}), Object.keys(obj(b) ? b : {}));
  const at = (o, k) => (obj(o) && Object.prototype.hasOwnProperty.call(o, k) && obj(o[k]) ? o[k] : {});
  const level = (v) => (Number.isInteger(v) && v >= 1 && v <= G.MAX ? v : 1);

  // Everything that is in either. Order does not matter and nothing ever goes down.
  Col.merge = function (a, b) {
    a = obj(a) ? a : {};
    b = obj(b) ? b : {};
    const out = { v: 1, stars: {}, cups: {}, careers: {}, seen: union(a.seen, b.seen) };
    for (const k of keys(a.stars, b.stars)) {
      const x = at(a.stars, k);
      const y = at(b.stars, k);
      const careers = union(x.careers, y.careers);
      if (careers.length) out.stars[k] = { careers, best: Math.max(level(x.best), level(y.best)) };
    }
    for (const k of keys(a.cups, b.cups)) {
      const x = at(a.cups, k);
      const y = at(b.cups, k);
      const name = bigger(x.name, y.name);
      if (name) out.cups[k] = { name, icon: bigger(x.icon, y.icon) || '🏆', careers: union(x.careers, y.careers) };
    }
    for (const k of keys(a.careers, b.careers)) {
      const x = at(a.careers, k);
      const y = at(b.careers, k);
      out.careers[k] = { origin: bigger(x.origin, y.origin), chapters: union(x.chapters, y.chapters) };
    }
    return out;
  };
  // Checked and copied, never null: anything unusable is left out.
  Col.read = (raw) => Col.merge(raw, null);
  Col.count = (data) => Object.keys(data.stars).filter((k) => !!star(k)).length;

  const json = (text) => {
    try {
      return JSON.parse(text);
    } catch (e) {
      return undefined;
    }
  };
  // An album from a newer game is used where it can be read, and never written over.
  const later = (o) => obj(o) && Number(o.v) > Col.VERSION;
  // Text that would not survive being written again: damaged, or with more in it than
  // this game keeps.
  const smaller = (o) => !obj(o) || !FS.Legends.covers(o, Col.read(o));

  // ---------------------------------------------------------------- the album
  Col.open = function (storage) {
    let held = Col.read(null); // what this page knows, stored or not
    const stored = () => {
      try {
        return storage.getItem(Col.KEY);
      } catch (e) {
        return null;
      }
    };
    const al = { saved: true };
    // Takes in whatever is stored now: another tab may have added to it.
    al.load = () => {
      const text = stored();
      if (text) held = Col.merge(held, json(text));
      return held;
    };
    // Reads first, then adds, then writes: two tabs only ever add.
    function write(add) {
      al.load();
      held = Col.merge(held, add);
      const before = stored();
      const o = before === null ? undefined : json(before);
      if (later(o)) return (al.saved = false);
      const text = JSON.stringify(held);
      if (text === before) return (al.saved = true);
      try {
        // Put aside first: if that does not fit, nothing is written over it.
        if (before !== null && smaller(o)) storage.setItem(Col.KEY + '.bad', before);
        storage.setItem(Col.KEY, text);
        al.saved = true;
      } catch (e) {
        al.saved = false;
      }
      return al.saved;
    }
    const times = (k) => (held.stars[k] ? held.stars[k].careers.length : 0);
    const frame = (n) => (n >= 7 ? 3 : n >= 4 ? 2 : n >= 2 ? 1 : 0);

    // Everything one career has to add, in one write. crew: [{ id, level }]
    al.add = function (career, crew, note, cups) {
      const add = { stars: {}, cups: {}, careers: {} };
      for (const q of crew || []) if (star(q.id)) add.stars[q.id] = { careers: [career], best: q.level };
      for (const c of cups || []) add.cups[c.id] = { name: c.name, icon: c.icon, careers: [career] };
      if (note) add.careers[career] = note;
      return write(add);
    };
    al.sign = function (starId, by) {
      al.load();
      const fresh = !times(starId);
      al.add((by && by.career) || 'any', [{ id: starId, level: 1 }], null);
      return { fresh, times: times(starId), frame: frame(times(starId)) };
    };
    al.best = (starId, n) => {
      al.load();
      if (held.stars[starId]) write({ stars: { [starId]: { careers: held.stars[starId].careers, best: n } } });
    };
    al.cup = (cup) => al.add(cup.career || 'any', [], null, [cup]);
    al.note = (career, note) => al.add(career, [], note);
    al.has = (starId) => {
      al.load();
      return times(starId) > 0 && !!star(starId);
    };
    // Every championship won on this device, by id.
    al.cups = () => Object.keys(al.load().cups);
    al.won = (rewardId) => {
      al.load();
      const r = Col.REWARDS.find((q) => q.id === rewardId);
      return !!r && Col.count(held) >= r.at;
    };
    // Who is new since the album was last looked at, and how far along it is.
    al.summary = () => {
      al.load();
      return { got: Col.count(held), of: FS.STARS.length, fresh: Object.keys(held.stars).filter((k) => !!star(k) && !held.seen.includes(k)) };
    };
    al.see = () => {
      al.load();
      write({ seen: Object.keys(held.stars) });
    };
    // cardOf: how a star looks in the career that is asking.
    al.view = function (cardOf) {
      al.load();
      const got = Col.count(held);
      const stars = FS.STARS.slice()
        .sort((a, b) => RANK.indexOf(Col.rarity(a.id)) - RANK.indexOf(Col.rarity(b.id)))
        .map((s) => {
          const best = held.stars[s.id] ? held.stars[s.id].best : 0;
          const n = times(s.id);
          return { id: s.id, card: (cardOf || FS.Career.albumCard)(s.id, best || 1), rarity: Col.rarity(s.id), got: n > 0, times: n, frame: frame(n), best, clue: Col.clue(s.id) };
        });
      const rewards = Col.REWARDS.map((r) => Object.assign({}, r, { got: got >= r.at }));
      return {
        got, of: stars.length, stars, rewards, next: rewards.find((r) => !r.got) || null,
        cups: Object.keys(held.cups).map((k) => ({ id: k, name: held.cups[k].name, icon: held.cups[k].icon, times: held.cups[k].careers.length || 1 })),
        careers: Object.keys(held.careers).length,
      };
    };
    // The newest text there is, for a backup. A newer game's text as it stands.
    al.data = () => {
      const text = stored();
      return text !== null && later(json(text)) ? text : JSON.stringify(al.load());
    };
    return al;
  };
})();
