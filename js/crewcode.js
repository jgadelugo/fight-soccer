'use strict';
// Fight Soccer — Bring Your Crew: a challenge into a code and back. Whatever comes in is
// somebody else's text, so every field is checked and a fresh copy is handed on.
// docs/legends/crew-interface.md, "The code, byte by byte".
// Nothing here writes, draws or changes anything it is given. Other parts of FS are only
// used inside functions.
(function () {
  const FS = window.FS;
  const CC = (FS.CrewCode = { VERSION: 1, GAME: 1 });

  // The most that is looked at: a whole pasted message, one code, what is inside a code.
  const RAW_MAX = 10000;
  const CODE_MAX = 2200;
  const BYTES_MAX = 1600;
  const SUM = 7; // characters of checksum, always

  const RULES = ['classic', 'rookie']; // their places are in the code: only add at the end
  const FORMATS = ['trained', 'level'];
  const KIT = ['c1', 'c2', 'shorts', 'socks', 'gk'];
  const LOOK = ['skin', 'hair', 'hc', 'beard', 'stache', 'acc', 'ac'];
  const STATS = ['spd', 'sho', 'pas', 'skl', 'str'];
  const POWER = ['act', 'fx', 'size', 'cost', 'name', 'shout', 'color', 'icon', 'by'];
  // The emblems this game knows, once it has any. One it does not know is shown as none.
  const emblems = () => ((FS.CareerEmblem && FS.CareerEmblem.LIST) || []).map((q) => q.id);

  const has = (o, k) => typeof k === 'string' && Object.prototype.hasOwnProperty.call(o, k);
  const obj = (o) => !!o && typeof o === 'object' && !Array.isArray(o);
  const int = (v, lo, hi) => Number.isInteger(v) && v >= lo && v <= hi;
  // Stops a check and says why.
  const no = (why) => {
    throw { crewWhy: why };
  };
  const need = (yes, why) => yes || no(why || 'rules');
  const whyOf = (e) => (e && e.crewWhy) || 'broken';
  // A name from a list: a text that is not in it is from a newer game, anything else is junk.
  const known = (v, ok) => need(ok, typeof v === 'string' ? 'new' : 'rules');
  const version = (v, mine) => need(v === mine, Number.isInteger(v) ? (v > mine ? 'new' : 'old') : 'broken');
  // Words for other people's screens: already exactly what the creator would have kept.
  const word = (v, max) => typeof v === 'string' && v !== '' && v.length <= max * 2 && FS.Legends.text(v, max, null) === v;
  const words = (v, max) => (need(word(v, max)), v);
  const same = (a, b) => {
    if (a === b) return true;
    if (!obj(a) || !obj(b)) return false;
    const keys = Object.keys(a);
    return keys.length === Object.keys(b).length && keys.every((k) => has(b, k) && same(a[k], b[k]));
  };

  // ---------------------------------------------------------------- checking a crew
  function captainOf(c, rookie) {
    const L = FS.Legends;
    need(obj(c));
    const k = obj(c.look) ? c.look : {};
    const w = obj(c.power) ? c.power : {};
    for (const [v, list] of [[k.acc, L.ACCS], [c.perk, L.PERKS], [w.act, L.ACTS], [w.fx, L.FX], [w.cost, L.COSTS]]) known(v, has(list, v));
    known(k.hair, L.HAIRS.includes(k.hair));
    const l = L.clean(c);
    const clean = l && L.bare(l); // who he is on a device, and how he behaves, is not in a code
    need(clean && same(clean, c) && (!rookie || L.isRookie(clean)));
    return clean;
  }
  function starOf(id, keeper) {
    const s = FS.STARS.find((q) => q.id === id);
    known(id, !!s);
    need((s.pos === 'gk') === keeper);
    return id;
  }

  // Is this a pick at all, one this game has?
  function pickOf(q) {
    need(obj(q) && int(q.l, 0, 10) && q.l !== 1 && typeof q.id === 'string' && q.id.length <= 16);
    need(FS.CareerGrowth.read({ xp: 0, picks: [{ l: 2, id: q.id }] }).picks.length === 1, 'new');
    return { l: q.l, id: q.id };
  }
  // Rookie: the career's own second try at every pick must keep all of them.
  function rookieTraining(picks, level, base) {
    const G = FS.CareerGrowth.under('rookie');
    need(picks.every((q, i) => q.l >= 2 && q.l <= level && (!i || q.l > picks[i - 1].l)));
    need(G.reconcile({ xp: G.XP[level - 1], picks }, base).picks.length === picks.length);
  }
  // Classic keeps whatever was picked once. A captain may have been swapped since, so his
  // picks only have to be ones somebody could have taken: FS.CareerGrowth.grow leaves out
  // whatever does nothing on the one he is now. A star never changes, so his are replayed.
  function classicTraining(picks, level, base, captain) {
    const G = FS.CareerGrowth;
    const old = picks.filter((q) => q.l === 0);
    need(old.every((q) => q.id === 'pas') && old.length <= Math.min(2, level - 1));
    need(picks.every((q, i) => q.l <= level && (!q.l || !i || q.l > picks[i - 1].l)) && (!old.length || !picks.some((q) => q.l === 2)));
    if (captain) return;
    const kept = old.slice();
    for (const q of picks.slice(old.length)) {
      // Levels below that still wait are filled with nothing, to be offered this one.
      const before = kept.slice();
      for (let l = old.length ? 3 : 2; l < q.l; l++) if (!before.some((p) => p.l === l)) before.push({ l, id: '' });
      need(G.pick({ xp: G.XP[q.l - 1], picks: before }, base, q.id));
      kept.push(q);
    }
  }

  function crewOf(o) {
    const C = FS.Chemistry;
    const M = FS.MoveList;
    need(obj(o), 'broken');
    version(o.v, CC.VERSION);
    known(o.rules, RULES.includes(o.rules));
    const rookie = o.rules === 'rookie';
    const captain = captainOf(o.captain, rookie);
    const gk = starOf(o.gk, true);
    need(Array.isArray(o.out) && o.out.length === 2);
    const out = [starOf(o.out[0], false), starOf(o.out[1], false)];
    need(out[0] !== out[1]);
    const four = [gk, 'captain', out[0], out[1]];

    const name = words(o.name, 12);
    let short = o.short;
    if (!word(short, 3)) {
      // A home of your own is called by its first letters, which nobody typed and which
      // may spell something, or grow (ß). Those are shortened or swapped, never refused.
      const own = Array.from(name.replace(/ /g, '')).slice(0, 3).join('').toUpperCase();
      need(typeof short === 'string' && short === own);
      short = FS.Legends.text(Array.from(own).slice(0, 3).join(''), 3, 'YOU');
    }
    need(obj(o.kit) && KIT.every((k) => typeof o.kit[k] === 'string' && /^#[0-9a-f]{6}$/i.test(o.kit[k])));
    const kit = {};
    for (const k of KIT) kit[k] = o.kit[k].toLowerCase();

    need(obj(o.lv) && obj(o.up) && obj(o.mv));
    const lv = {};
    const up = {};
    const mv = {};
    for (const key of four) {
      need(has(o.lv, key) && int(o.lv[key], 1, 10));
      lv[key] = o.lv[key];
      if (has(o.up, key)) {
        const raw = o.up[key];
        need(Array.isArray(raw) && raw.length <= 11);
        const picks = raw.map(pickOf).sort((a, b) => a.l - b.l);
        if (picks.length) {
          const base = key !== 'captain' ? (rookie ? FS.CareerRookie.star(key) : FS.STARS.find((q) => q.id === key)) : FS.Legends.star(rookie ? FS.CareerRookie.captain(captain) : captain);
          if (rookie) rookieTraining(picks, lv[key], base);
          else classicTraining(picks, lv[key], base, key === 'captain');
          up[key] = picks;
        }
      }
      if (has(o.mv, key)) {
        const id = o.mv[key];
        known(id, !!M.get(id));
        need(rookie && M.fits(key, id, lv[key]) && (key === 'captain' || id !== M.first(key)));
        mv[key] = id;
      }
    }
    need(!rookie || has(mv, 'captain'));
    need(rookie || !Object.keys(o.mv).length);

    need(Array.isArray(o.duos) && o.duos.length <= C.SLOTS + 1);
    const busy = [];
    let friends = 0;
    let plays = 0;
    const duos = o.duos.map((q) => {
      need(obj(q));
      known(q.id, has(C.DUOS, q.id));
      const { id, a, b, tier } = q;
      need(four.includes(a) && four.includes(b) && a < b && int(tier, 1, 3));
      if (C.DUOS[id].play) {
        need(C.kinds(a, b).includes(id) && ++plays <= C.SLOTS && !busy.includes(a) && !busy.includes(b));
        busy.push(a, b);
      } else need(++friends <= 1 && (a === 'captain' || b === 'captain'));
      return { id, a, b, tier };
    });

    const emblem = emblems().includes(o.emblem) ? o.emblem : null;
    return { v: CC.VERSION, rules: o.rules, name, short, full: words(o.full, 18), kit, emblem, captain, gk, out, lv, up, mv, duos };
  }

  CC.check = function (crew) {
    try {
      return { crew: crewOf(crew), why: '' };
    } catch (e) {
      return { crew: null, why: whyOf(e) };
    }
  };

  function claimOf(q) {
    if (q === null || q === undefined) return null;
    need(obj(q) && int(q.you, 0, 99) && int(q.them, 0, 99));
    const pens = q.pens;
    need(pens === null || (Array.isArray(pens) && pens.length === 2 && int(pens[0], 0, 99) && int(pens[1], 0, 99)));
    return { you: q.you, them: q.them, pens: pens && [pens[0], pens[1]], name: words(q.name, 12) };
  }
  function challengeOf(o) {
    need(obj(o), 'broken');
    version(o.v, CC.VERSION);
    known(o.format, FORMATS.includes(o.format));
    known(o.venue, has(FS.VENUES, o.venue));
    return { v: CC.VERSION, crew: crewOf(o.crew), format: o.format, venue: o.venue, claim: claimOf(o.claim) };
  }

  // ---------------------------------------------------------------- the array in a code
  const fourOf = (c) => [c.gk, 'captain', c.out[0], c.out[1]];
  const prefixOf = (key) => (key === 'captain' ? 'c.' : key + '.'); // what a move id starts with
  const bare = (hex) => hex.slice(1); // '' stays ''
  const HEXES = ['hc', 'beard', 'ac'];
  // One player's picks: a ~ for each old passing pick, then the ids for level 2 upwards.
  function packPicks(picks) {
    let old = '';
    const at = [];
    for (const q of picks || []) {
      if (q.l) at[q.l - 2] = q.id;
      else old += '~';
    }
    return old + at.join('.'); // join leaves a gap empty
  }
  function pack(q) {
    const c = q.crew;
    const l = c.captain;
    const four = fourOf(c);
    const captain = [
      l.n,
      l.num,
      l.pos === 'def' ? 0 : 1,
      LOOK.map((k) => (k === 'stache' ? +l.look[k] : HEXES.includes(k) ? bare(l.look[k]) : l.look[k])),
      STATS.map((k) => l.stats[k]),
      l.perk,
      POWER.map((k) => (k === 'color' ? bare(l.power[k]) : l.power[k])),
      l.rk ? 1 : 0,
    ];
    return [
      CC.GAME,
      RULES.indexOf(c.rules),
      c.name,
      c.short,
      c.full,
      KIT.map((k) => bare(c.kit[k])).join(''),
      c.emblem || 0,
      captain,
      [c.gk, c.out[0], c.out[1]],
      four.map((k) => c.lv[k].toString(11)).join(''),
      four.map((k) => packPicks(c.up[k])),
      four.map((k) => (has(c.mv, k) ? c.mv[k].slice(prefixOf(k).length) : '')),
      c.duos.map((d) => d.id + '.' + four.indexOf(d.a) + four.indexOf(d.b) + d.tier),
      FORMATS.indexOf(q.format),
      q.venue,
      q.claim ? [q.claim.you, q.claim.them, q.claim.pens || 0, q.claim.name] : 0,
    ];
  }

  // Back into a challenge. Only the shape is looked at here: challengeOf judges the rest.
  const arr = (v, n) => (need(Array.isArray(v) && (n === undefined || v.length === n), 'broken'), v);
  const str = (v) => (need(typeof v === 'string', 'broken'), v);
  const hash = (v) => (typeof v === 'string' && /^[0-9a-f]{6}$/.test(v) ? '#' + v : v);
  const bit = (v, a, b) => (v === 0 ? a : v === 1 ? b : v);
  // A place in a list, written as its number.
  const at = (list, i) => (need(Number.isInteger(i), 'broken'), need(i >= 0 && i < list.length, 'new'), list[i]);
  function unpack(a) {
    need(a.length >= 16, 'broken'); // anything after these is a later game's and is not needed to play
    const [, rules, name, short, full, colors, emblem, cap, players, levels, ups, moves, pairs, format, venue, claim] = a;
    const [n, num, pos, looks, stats, perk, power, rk] = arr(cap, 8);
    arr(looks, LOOK.length);
    arr(stats, STATS.length);
    arr(power, POWER.length);
    const captain = { n, num, pos: bit(pos, 'def', 'fwd'), look: {}, stats: {}, perk, power: {} };
    LOOK.forEach((k, i) => (captain.look[k] = k === 'stache' ? bit(looks[i], false, true) : HEXES.includes(k) ? hash(looks[i]) : looks[i]));
    STATS.forEach((k, i) => (captain.stats[k] = stats[i]));
    POWER.forEach((k, i) => (captain.power[k] = k === 'color' ? hash(power[i]) : power[i]));
    if (rk !== 0) captain.rk = rk;

    const [gk, one, two] = arr(players, 3);
    const four = [str(gk), 'captain', str(one), str(two)];
    need(new Set(four).size === 4);
    need(/^[0-9a-f]{30}$/.test(str(colors)), 'broken');
    const kit = {};
    KIT.forEach((k, i) => (kit[k] = '#' + colors.slice(i * 6, i * 6 + 6)));
    need(str(levels).length === 4, 'broken');
    arr(ups, 4);
    arr(moves, 4);
    const lv = {};
    const up = {};
    const mv = {};
    // A key may be any text, so it is never set the plain way: '__proto__' stays a name.
    const set = (o, k, v) => Object.defineProperty(o, k, { value: v, enumerable: true, writable: true, configurable: true });
    four.forEach((key, i) => {
      set(lv, key, /^[1-9a]$/.test(levels[i]) ? parseInt(levels[i], 11) : 0);
      const [, old, rest] = /^(~{0,2})([a-z.]{0,80})$/.exec(str(ups[i])) || no('broken');
      const picks = Array.from(old, () => ({ l: 0, id: 'pas' }));
      (rest ? rest.split('.') : []).forEach((id, l) => id && picks.push({ l: l + 2, id }));
      if (picks.length) set(up, key, picks);
      if (str(moves[i])) set(mv, key, prefixOf(key) + moves[i]);
    });
    const duos = arr(pairs).map((q) => {
      const [, id, i, j, tier] = /^([a-z]{1,16})\.(\d)(\d)(\d)$/.exec(str(q)) || no('broken');
      return { id, a: four[i], b: four[j], tier: +tier };
    });
    let said = null;
    if (claim !== 0) {
      const [you, them, pens, who] = arr(claim, 4);
      said = { you, them, pens: pens === 0 ? null : pens, name: who };
    }
    const crew = { v: CC.VERSION, rules: at(RULES, rules), name, short, full, kit, emblem: emblem === 0 ? null : emblem, captain, gk, out: [one, two], lv, up, mv, duos };
    return { v: CC.VERSION, crew, format: at(FORMATS, format), venue, claim: said };
  }

  // ---------------------------------------------------------------- the text
  const toText = (s) => btoa(unescape(encodeURIComponent(s))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  // FNV-1a. Each step can be undone, so one changed character always changes the sum.
  const START = 2166136261;
  const more = (h, s, i) => Math.imul(h ^ s.charCodeAt(i), 16777619) >>> 0;
  const digits = (h) => h.toString(36).padStart(SUM, '0');
  function sum(s) {
    let h = START;
    for (let i = 0; i < s.length; i++) h = more(h, s, i);
    return digits(h);
  }
  const adds = (body) => body.length > SUM && sum(body.slice(0, -SUM)) === body.slice(-SUM);

  CC.encode = function (challenge) {
    try {
      const body = toText(JSON.stringify(pack(challengeOf(challenge))));
      const code = 'FS-C' + CC.VERSION + '-' + body + sum(body);
      return code.length <= CODE_MAX ? code : null;
    } catch (e) {
      return null;
    }
  };

  CC.link = (code, base) => base + '#crew=' + code;

  // What chat apps put inside a long word, and what they turn a hyphen into.
  const GAP = '[\\s\\u00ad\\u200b-\\u200d\\u2060]';
  const DASH = '[-\\u2010-\\u2015]';
  const PREFIX = ['F', 'S', DASH, 'C', '(\\d(?:' + GAP + '*\\d){0,2})', DASH].join(GAP + '*');
  CC.find = function (text) {
    if (typeof text !== 'string' || text.length > RAW_MAX) return '';
    const prefix = new RegExp(PREFIX, 'gi');
    const run = new RegExp('(?:[A-Za-z0-9_-]|' + GAP + ')*', 'y');
    const split = new RegExp(GAP + '+');
    let first = '';
    // A few places at most: a message of nothing but prefixes must not take for ever.
    for (let n = 0; n < 8; n++) {
      const m = prefix.exec(text);
      if (!m) break;
      const head = 'FS-C' + m[1].replace(/\D/g, '') + '-';
      run.lastIndex = prefix.lastIndex;
      const parts = run.exec(text)[0].split(split).filter(Boolean);
      // Where the code stops and the chat goes on is told by the checksum.
      let body = '';
      let found = '';
      const sums = [START]; // of the first 0, 1, 2 ... characters, so that no piece is summed twice
      for (const part of parts) {
        if (body.length + part.length > CODE_MAX) break;
        for (let i = 0; i < part.length; i++) sums.push(more(sums[sums.length - 1], part, i));
        body += part;
        let end = body.length; // without _italics_ and the like
        while (end && '-_'.includes(body[end - 1])) end--;
        if (end > SUM && digits(sums[end - SUM]) === body.slice(end - SUM, end)) found = body.slice(0, end);
      }
      if (found) return head + found;
      // Nothing adds up: hand on what is there, so that decode can say what is wrong.
      if (!first) first = head + (parts.find((p) => p.length > CODE_MAX) || parts.join('').slice(0, CODE_MAX - head.length));
    }
    return first;
  };

  CC.decode = function (text) {
    const fail = (why) => ({ ok: false, why });
    try {
      if (typeof text !== 'string' || !text) return fail('empty');
      if (text.length > RAW_MAX) return fail('big');
      const code = CC.find(text);
      if (!code) return fail('empty');
      const [head, v] = /^FS-C(\d+)-/.exec(code);
      if (+v !== CC.VERSION) return fail(+v > CC.VERSION ? 'new' : 'old');
      if (code.length > CODE_MAX) return fail('big');
      const body = code.slice(head.length);
      if (!adds(body)) return fail('broken');
      const raw = atob(body.slice(0, -SUM).replace(/-/g, '+').replace(/_/g, '/'));
      if (raw.length > BYTES_MAX) return fail('big');
      const a = JSON.parse(decodeURIComponent(escape(raw)));
      if (!Array.isArray(a)) return fail('broken');
      version(a[0], CC.GAME);
      return { ok: true, challenge: challengeOf(unpack(a)) };
    } catch (e) {
      return fail(whyOf(e));
    }
  };
})();
