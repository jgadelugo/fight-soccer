'use strict';
// Fight Soccer — Play Live: two devices agreeing on one match. docs/legends/play-live.md
// Messages cross on the way, so nothing counts unless it names the agreement it was meant
// for: the host numbers every one (rev), and a Ready or a start carries its key.
// No screen, storage, net, timer or random number: only what create() is given. Other parts
// of FS are only used inside functions.
(function () {
  const FS = window.FS;
  const LA = (FS.LiveAgree = { PROTO: 1, FORMATS: ['trained', 'level'] });

  // The most that is taken in from the other side.
  const CODE_MAX = 20000;
  const WORD_MAX = 200;
  const LIST_MAX = 32;
  const REV_MAX = 1e9;
  const WHYS = ['empty', 'big', 'broken', 'old', 'new', 'rules'];
  const UNKNOWN = 'Your friend’s game cannot play this one.';

  const obj = (o) => !!o && typeof o === 'object' && !Array.isArray(o);
  const word = (s) => typeof s === 'string' && s !== '' && s.length <= WORD_MAX;
  const copy = (o) => (o === null || o === undefined ? null : JSON.parse(JSON.stringify(o)));
  const seedsOk = (s) => Array.isArray(s) && s.length === 8 && s.every((n) => Number.isFinite(n));

  // FNV-1a, 32 bits.
  LA.sum = function (text) {
    const s = String(text);
    let h = 2166136261;
    for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619) >>> 0;
    return h.toString(36);
  };

  LA.hello = (want) => ({ live: LA.PROTO, want: want ? 1 : 0 });

  LA.meets = function (mine, theirs) {
    const a = obj(mine) ? mine : {};
    const b = obj(theirs) ? theirs : {};
    const wanted = a.want === 1 || b.want === 1;
    if (!wanted) return 'usual';
    if (b.live === a.live) return 'live';
    return Number.isInteger(b.live) && b.live > a.live ? 'new' : 'old';
  };

  LA.create = function (o) {
    const host = o.role === 'host';
    let closed = false;
    let mine = null; // { code, crew }
    let myBad = ''; // why the other side cannot use mine
    let theirs = null; // { code, crew, why, game, formats }
    // The settings: the host's own, on the guest the last it was told.
    let format = LA.FORMATS[0];
    let venue = FS.VENUE_ORDER[0];
    let rev = 0; // host: the last one sent. guest: the last one seen
    let cfg = null; // the agreement one can be ready for: { key, format, venue }
    let you = false; // ready
    let them = false;
    let going = false;
    let match = null; // the match being played: { key, format, venue }
    let pledge = null; // guest: { key, setup } of the crewgo it sent back
    let started = ''; // guest: the key of the last match
    let matches = 0;
    let cleared = '';
    let trouble = '';
    let agreed = false; // there has been an agreement, so a change is news
    let crewMoved = false; // guest: a crew changed since the last crewcfg
    let outbox = [];
    let sending = false;
    let depth = 0;
    let broken = false; // refuse() is owed

    // ------------------------------------------------------------ what can be played
    function formats() {
      const list = FS.CrewMatch.formats(mine && mine.crew, theirs && theirs.crew);
      return list.map((f) => {
        const known = !theirs || !theirs.crew || theirs.formats.includes(f.id);
        return { id: f.id, name: f.name, text: f.text, off: f.off || (known ? '' : UNKNOWN) };
      });
    }
    const playable = (id) => formats().some((f) => f.id === id && !f.off);
    const both = () => !!(mine && theirs && theirs.crew && !myBad);
    const setupOf = (f, v) => ({ host: copy(host ? mine.crew : theirs.crew), guest: copy(host ? theirs.crew : mine.crew), format: f, venue: v });
    const keyOf = (n, f, v, print) => LA.sum([n, host ? mine.code : theirs.code, host ? theirs.code : mine.code, f, v, print].join('|'));
    function printOf(setup) {
      try {
        const p = FS.LiveMatch.print(setup);
        return word(p) ? p : '';
      } catch (e) {
        return '';
      }
    }

    // ------------------------------------------------------------ state
    function phase() {
      if (closed) return 'closed';
      if (match) return 'match';
      if (going) return 'going';
      if (!mine) return 'pick';
      return both() ? 'agree' : 'wait';
    }
    function state() {
      const ph = phase();
      const open = ph === 'pick' || ph === 'wait' || ph === 'agree';
      const list = formats();
      const now = match || cfg;
      let f = now ? now.format : format;
      if (!now && list.some((q) => q.id === f && q.off)) f = 'level';
      // One of them at a time: your own first, which you can do something about.
      const bad = myBad ? { who: 'you', why: myBad } : theirs && theirs.why ? { who: 'them', why: theirs.why } : null;
      return {
        role: o.role,
        phase: ph,
        you: copy(mine && mine.crew),
        them: copy(theirs && theirs.crew),
        bad,
        format: f,
        venue: now ? now.venue : venue,
        formats: list,
        venues: FS.VENUE_ORDER.slice(),
        ready: { you, them },
        may: { bring: open, set: host && open, ready: ph === 'going' || (ph === 'agree' && !!cfg) },
        cleared,
        trouble,
        matches,
        key: now ? now.key : '',
      };
    }

    // ------------------------------------------------------------ in and out
    const send = (msg) => outbox.push(msg);
    function flush() {
      if (sending) return;
      sending = true;
      try {
        while (outbox.length && !closed) o.send(outbox.shift());
      } finally {
        sending = false;
      }
    }
    // Everything that can change something goes through here, so that messages leave and
    // changed() is called only when the change is complete.
    function act(fn) {
      const before = depth ? '' : JSON.stringify(state());
      let result;
      depth++;
      try {
        result = fn();
      } finally {
        depth--;
      }
      if (depth) return result;
      flush();
      const after = JSON.stringify(state());
      if (broken) {
        broken = false;
        o.refuse();
      }
      if (after !== before) o.changed();
      return result;
    }
    function shut() {
      closed = true;
      outbox = [];
      going = false;
      you = them = false;
      match = pledge = cfg = null;
    }
    // What the other side wants cannot be done here.
    function refuse() {
      shut();
      broken = true;
    }

    // Nobody is ready for anything until there is an agreement again.
    function unready() {
      you = them = going = false;
      cfg = null;
    }
    function moved(what) {
      if (agreed) cleared = what;
      trouble = '';
    }

    // Host: something changed, so this is a new agreement.
    function propose() {
      if (!host || match) return;
      unready();
      if (!playable(format) && playable('level')) format = 'level';
      if (!both() || !playable(format)) return;
      const print = printOf(setupOf(format, venue));
      if (!print) return void refuse();
      rev++;
      cfg = { key: keyOf(rev, format, venue, print), format, venue };
      agreed = true;
      send({ t: 'crewcfg', rev, format, venue, host: LA.sum(mine.code), guest: LA.sum(theirs.code), print });
    }

    function go() {
      going = true;
      send({ t: 'crewgo', key: cfg.key });
    }
    // Host: both have said go, twice.
    function start() {
      const setup = setupOf(cfg.format, cfg.venue);
      const now = { key: cfg.key, format: cfg.format, venue: cfg.venue };
      unready();
      match = now;
      let seeds = null;
      try {
        seeds = o.begin(setup);
      } catch (e) {
        seeds = null;
      }
      if (closed) return;
      if (seedsOk(seeds)) return void send({ t: 'crewstart', key: now.key, seeds: seeds.slice() });
      match = null;
      send({ t: 'crewready', on: false, key: now.key, why: 'match' });
      cleared = trouble = 'match';
      propose();
    }
    function finish() {
      match = null;
      matches++;
      cleared = trouble = '';
      unready();
    }

    // ------------------------------------------------------------ what arrives
    const HEAR = {
      crew(msg) {
        const { code, game, formats: list } = msg;
        if (typeof code !== 'string' || code.length > CODE_MAX || !Number.isInteger(game) || !Array.isArray(list) || list.length > LIST_MAX) return;
        // The host's crew cannot change while the match it is in runs. The guest's can have:
        // it may have been swapped just before the start arrived.
        if (!host && match) return;
        const known = LA.FORMATS.filter((f) => list.includes(f));
        if (theirs ? theirs.code === code && theirs.game === game && theirs.formats.join() === known.join() : code === '') return;
        if (code === '') theirs = null;
        else {
          const got = game === FS.CrewCode.GAME ? FS.CrewCode.decode(code) : { ok: false, why: game > FS.CrewCode.GAME ? 'new' : 'old' };
          theirs = { code, game, formats: known, crew: got.ok ? got.challenge.crew : null, why: got.ok ? '' : got.why };
          if (!got.ok) send({ t: 'crewbad', why: got.why, sum: LA.sum(code) });
        }
        moved('them');
        if (host) return void propose();
        crewMoved = true;
        pledge = null;
        unready();
      },

      crewbad(msg) {
        if (!mine || !WHYS.includes(msg.why) || msg.sum !== LA.sum(mine.code) || myBad === msg.why) return;
        myBad = msg.why;
        if (host) return void propose();
        if (!match) unready();
      },

      crewcfg(msg) {
        if (host || match) return;
        const { rev: n, format: f, venue: v, print } = msg;
        if (!Number.isInteger(n) || n <= rev || n > REV_MAX) return;
        if (!LA.FORMATS.includes(f) || !FS.VENUE_ORDER.includes(v) || !word(print) || !word(msg.host) || !word(msg.guest)) return;
        rev = n;
        pledge = null; // the host can no longer start what came before
        unready();
        // Meant for a crew that has been swapped since: another one is on its way.
        if (!both() || msg.host !== LA.sum(theirs.code) || msg.guest !== LA.sum(mine.code) || !playable(f)) return;
        if (printOf(setupOf(f, v)) !== print) return void refuse();
        if (!crewMoved && f !== format) moved('format');
        else if (!crewMoved && v !== venue) moved('venue');
        crewMoved = false;
        format = f;
        venue = v;
        cfg = { key: keyOf(n, f, v, print), format: f, venue: v };
        agreed = true;
      },

      crewready(msg) {
        if (match || typeof msg.on !== 'boolean' || typeof msg.key !== 'string') return;
        const now = cfg && cfg.key === msg.key;
        // The host could not build the match.
        if (!host && msg.why === 'match' && !msg.on) {
          if (!now && !(pledge && pledge.key === msg.key)) return;
          you = them = going = false;
          pledge = null;
          cleared = trouble = 'match';
          return;
        }
        if (!now) return;
        them = msg.on;
        if (!them) going = false;
        else if (host && you && !going) go();
      },

      crewgo(msg) {
        if (match || !cfg || msg.key !== cfg.key) return;
        if (host) {
          if (going) start();
          return;
        }
        if (going || !you) return;
        them = going = true;
        // Kept even if a Ready is taken back now: the host may have started by then.
        pledge = { key: cfg.key, setup: setupOf(cfg.format, cfg.venue) };
        send({ t: 'crewgo', key: cfg.key });
      },

      crewstart(msg) {
        if (host) return;
        const fits = !match && pledge && pledge.key === msg.key;
        if (!fits) {
          if (msg.key !== started || !started) refuse();
          return;
        }
        if (!seedsOk(msg.seeds)) return void refuse();
        const { key, setup } = pledge;
        pledge = null;
        unready();
        match = { key, format: setup.format, venue: setup.venue };
        started = key;
        format = setup.format;
        venue = setup.venue;
        let done = false;
        try {
          done = o.begin(copy(setup), msg.seeds.slice());
        } catch (e) {
          done = false;
        }
        if (!done && !closed) refuse();
      },

      crewend(msg) {
        if (host || !match || msg.key !== match.key) return;
        const { t, key, ...body } = msg;
        o.over(body);
        if (!closed) finish();
      },

      // They would rather play the usual way: there is nothing left to agree on.
      crewoff() {
        shut();
      },
    };

    // ------------------------------------------------------------ the session
    return {
      state,

      bring(crew) {
        return act(() => {
          if (!state().may.bring) return false;
          const checked = FS.CrewCode.check(crew).crew;
          const code = checked && FS.CrewCode.encode({ v: 1, crew: checked, format: LA.FORMATS[0], venue: FS.VENUE_ORDER[0], claim: null });
          if (!code) return false;
          if (mine && mine.code === code) return true;
          // As the other side will read it, so that both work from the same thing.
          const got = FS.CrewCode.decode(code);
          if (!got.ok) return false;
          mine = { code, crew: got.challenge.crew };
          myBad = '';
          send({ t: 'crew', code, game: FS.CrewCode.GAME, formats: LA.FORMATS.slice() });
          moved('you');
          if (host) propose();
          else {
            crewMoved = true;
            unready();
          }
          return true;
        });
      },

      take() {
        return act(() => {
          if (!state().may.bring || !mine) return false;
          mine = null;
          myBad = '';
          send({ t: 'crew', code: '', game: FS.CrewCode.GAME, formats: LA.FORMATS.slice() });
          moved('you');
          if (host) propose();
          else {
            crewMoved = true;
            unready();
          }
          return true;
        });
      },

      set(want) {
        return act(() => {
          if (!state().may.set || !obj(want)) return false;
          const f = want.format === undefined ? format : want.format;
          const v = want.venue === undefined ? venue : want.venue;
          if (want.format === undefined && want.venue === undefined) return false;
          if (want.format !== undefined && !(LA.FORMATS.includes(f) && playable(f))) return false;
          if (!FS.VENUE_ORDER.includes(v)) return false;
          if (f === format && v === venue) return true;
          moved(f !== format ? 'format' : 'venue');
          format = f;
          venue = v;
          propose();
          return true;
        });
      },

      ready(on) {
        return act(() => {
          const ph = phase();
          if (ph === 'going') {
            if (on) return false;
          } else if (ph !== 'agree' || !cfg) return false;
          if (you === !!on) return true;
          you = !!on;
          send({ t: 'crewready', on: you, key: cfg.key });
          if (!you) going = false;
          else {
            cleared = trouble = '';
            if (host && them) go();
          }
          return true;
        });
      },

      end(body) {
        return act(() => {
          if (closed || !host || !match) return false;
          send(Object.assign({}, copy(body), { t: 'crewend', key: match.key }));
          finish();
          propose();
          return true;
        });
      },

      hear(msg) {
        if (!obj(msg) || typeof msg.t !== 'string' || !Object.prototype.hasOwnProperty.call(HEAR, msg.t)) return false;
        if (!closed) act(() => HEAR[msg.t](msg));
        return true;
      },

      close() {
        act(shut);
      },
    };
  };
})();
