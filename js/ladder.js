'use strict';
// Fight Soccer — the boss ladder (five made-up bosses, climbed in order) and
// fusion (two of your powers made into one). Both are screens of their own,
// App states 'ladder' and 'fuse'; js/main.js only passes input and drawing on.
(function () {
  const FS = window.FS;
  const L = FS.Legends;
  const Lad = (FS.Ladder = {});

  // ---------------------------------------------------------------- the bosses
  // level: the CPU level, 1 normal and 2 hard. tweak: the one twist, using rules
  // the game already has (which power-ups drop, fight style, match length, ties).
  // Each legend is written out whole and spends the full budget, and each wears
  // the thing you win from him.
  Lad.BOSSES = [
    {
      id: 'salsa', acc: 'patch', icon: '🏴‍☠️', venue: 'rio', level: 1,
      taunt: 'I put hot sauce on my hot sauce!',
      twist: 'Only FUEGO and TURBO drop', tweak: { items: ['fuego', 'turbo'] },
      legend: {
        n: 'Capt. Salsa', num: 3, pos: 'fwd',
        look: { skin: 3, hair: 'long', hc: '#111111', beard: '#d43b2a', stache: true, acc: 'patch', ac: '#ff4b4b' },
        stats: { spd: 89, sho: 91, pas: 83, skl: 87, str: 82 }, perk: 'speed',
        power: { act: 'throw', fx: 'dizzy', size: 2, cost: 'none', name: 'SALSA SPLASH', shout: '¡PICANTE!', color: '#ff4b4b', icon: '🌶️', by: 'Capt. Salsa' },
      },
    },
    {
      id: 'toro', acc: 'horns', icon: '😈', venue: 'bue', level: 1,
      taunt: 'I do not go round people. I go through.',
      twist: 'Fights are BLOCK & DODGE', tweak: { fight: 'moves' },
      legend: {
        n: 'Big Moo', num: 2, pos: 'def',
        look: { skin: 4, hair: 'ring', hc: '#2b1a0e', beard: '#2b1a0e', stache: false, acc: 'horns', ac: '#f2f2f2' },
        stats: { spd: 87, sho: 86, pas: 78, skl: 78, str: 99 }, perk: 'brawn',
        power: { act: 'dash', fx: 'knock', size: 3, cost: 'slow', name: 'STAMPEDE', shout: 'MOOOVE!', color: '#ff6a1f', icon: '🐮', by: 'Big Moo' },
      },
    },
    {
      id: 'pigeon', acc: 'wings', icon: '🕊️', venue: 'par', level: 1,
      taunt: 'Coo. That ball looks like bread to me.',
      twist: 'Only the CHICKEN BALL drops', tweak: { items: ['gallina'] },
      legend: {
        n: 'Lady Pigeon', num: 21, pos: 'fwd',
        look: { skin: 1, hair: 'bun', hc: '#f2f2f2', beard: '', stache: false, acc: 'wings', ac: '#f2f2f2' },
        stats: { spd: 93, sho: 85, pas: 90, skl: 92, str: 74 }, perk: 'quick',
        power: { act: 'pull', fx: 'push', size: 2, cost: 'none', name: 'BREADCRUMBS', shout: 'COO COO!', color: '#c79bff', icon: '🍞', by: 'Lady Pigeon' },
      },
    },
    {
      id: 'angel', acc: 'halo', icon: '😇', venue: 'rio', level: 2,
      taunt: 'Smile! You are about to lose in high definition.',
      twist: 'A short, sharp 90 second match', tweak: { len: 0 },
      legend: {
        n: 'Saint Selfie', num: 1, pos: 'fwd',
        look: { skin: 0, hair: 'quiff', hc: '#d9b45a', beard: '', stache: false, acc: 'halo', ac: '#ffd60a' },
        stats: { spd: 88, sho: 93, pas: 79, skl: 89, str: 73 }, perk: 'sweet',
        power: { act: 'shot', fx: 'freeze', size: 3, cost: 'miss', name: 'BLINDING SELFIE', shout: 'CHEESE!', color: '#7fe9ff', icon: '🤳', by: 'Saint Selfie' },
      },
    },
    {
      id: 'king', acc: 'crown', icon: '👑', venue: 'par', level: 2,
      taunt: 'Kneel. Or hop. I accept both.',
      twist: 'No power-ups at all', tweak: { items: [] },
      legend: {
        n: 'King Ribbit', num: 99, pos: 'def',
        look: { skin: 2, hair: 'bald', hc: '#6dfc9a', beard: '', stache: true, acc: 'crown', ac: '#ffd60a' },
        stats: { spd: 88, sho: 87, pas: 82, skl: 80, str: 89 }, perk: 'tough',
        power: { act: 'wave', fx: 'fool', size: 3, cost: 'slow', name: 'ROYAL CROAK', shout: 'RIBBIT!', color: '#6dfc9a', icon: '🐸', by: 'King Ribbit' },
      },
    },
  ];
  const LEVEL = [null, 'NORMAL', 'HARD'];

  const boss = (id) => Lad.BOSSES.find((b) => b.id === id) || null;
  Lad.beaten = (i) => L.store.beaten.includes(Lad.BOSSES[i].id);
  // Open: beaten ones, to play again, and the first one still standing.
  Lad.unlocked = (i) => !!Lad.BOSSES[i] && (i === 0 || Lad.beaten(i) || Lad.beaten(i - 1));
  Lad.next = () => Lad.BOSSES.findIndex((b, i) => !Lad.beaten(i));

  // ---------------------------------------------------------------- the match
  // The player's own setup, kept while a boss's rules are in its place.
  let kept = null;
  Lad.restore = function () {
    if (!kept) return;
    Object.assign(FS.App.cfg, kept);
    kept = null;
  };
  let exit = null; // where BACK on the ladder goes

  function rules(b) {
    const App = FS.App;
    const c = App.cfg;
    const t = b.tweak;
    c.venue = FS.VENUE_ORDER.indexOf(b.venue);
    c.diff = b.level;
    // A boss has to be beaten or not, so no draws.
    if (FS.UI.ENDS[c.end].key === 'draw') c.end = FS.UI.ENDS.findIndex((e) => e.key === 'pens');
    if (t.len !== undefined) c.len = t.len;
    if (t.items) c.items = FS.ITEM_KEYS.reduce((a, k, i) => (t.items.includes(k) ? a | (1 << i) : a), 0);
    // Keeps the player's own easy zones, if they had them on.
    if (t.fight) c.fight = FS.UI.FIGHTS.findIndex((f) => f.style === t.fight && f.wide === FS.UI.FIGHTS[c.fight].wide);
    if (c.t2 === c.t1) c.t2 = (c.t1 + 1) % FS.TEAMS.length;
  }

  // Into the draft against this boss. false if he is still locked.
  Lad.fight = function (id) {
    const i = Lad.BOSSES.findIndex((b) => b.id === id);
    if (!Lad.unlocked(i)) return false;
    const App = FS.App;
    const b = Lad.BOSSES[i];
    Lad.restore();
    const own = Object.assign({}, App.cfg);
    if (own.mode === 2) own.mode = 0; // an online game is hung up on the way in
    App.legendDraft(b.legend, { boss: b.id, back: () => Lad.open(undefined, i) });
    kept = own;
    rules(b);
    return true;
  };

  // Gives the prizes, once. The result screen may ask as often as it likes.
  Lad.ended = function (m) {
    const b = m && m.done && boss(m.boss);
    if (!b) return null;
    if (m.ladder) return m.ladder;
    const won = m.winner === 0;
    let first = false;
    if (won) {
      const s = L.store;
      first = !s.accs.includes(b.acc);
      if (!s.beaten.includes(b.id)) s.beaten.push(b.id);
      if (first) {
        s.accs.push(b.acc);
        L.keepPower(b.legend.power);
      }
      L.save();
    }
    Lad.restore();
    return (m.ladder = { won, first });
  };

  // What the result screen shows for a boss match, or null for any other.
  // buttons[0] is the main one (ENTER), buttons[1] the other (ESCAPE).
  Lad.after = function (m) {
    const r = Lad.ended(m);
    if (!r) return null;
    const i = Lad.BOSSES.findIndex((b) => b.id === m.boss);
    const b = Lad.BOSSES[i];
    const ladder = { label: 'LADDER', go: () => Lad.open(undefined, r.won ? undefined : i) };
    let buttons;
    if (!r.won) buttons = [{ label: 'REMATCH', go: () => Lad.fight(b.id) }, ladder];
    else if (Lad.BOSSES[i + 1]) buttons = [{ label: 'NEXT BOSS', go: () => Lad.fight(Lad.BOSSES[i + 1].id) }, ladder];
    else buttons = [ladder, { label: 'MENU', go: () => FS.App.toTitle() }];
    return {
      won: r.won,
      first: r.first,
      boss: b,
      prizes: r.won && r.first ? [{ icon: b.icon, kind: 'NEW LOOK', name: L.ACCS[b.acc].name }, { icon: b.legend.power.icon, kind: 'NEW POWER', name: b.legend.power.name }] : [],
      buttons,
      draw: (ctx, t) => drawAfter(ctx, t, b, r),
    };
  };

  // ---------------------------------------------------------------- the ladder
  // back: what BACK does (kept while you play). at: the boss to show.
  Lad.open = function (back, at) {
    const App = FS.App;
    Lad.restore();
    if (back) exit = back;
    FS.Legends.enter(null, null);
    App.state = 'ladder';
    App.t = 0;
    App.paused = false;
    const next = Lad.next();
    Lad.sel = Lad.unlocked(at) ? at : next < 0 ? Lad.BOSSES.length - 1 : next;
    FS.Audio.music('rio');
    FS.Audio.crowd(0.6);
  };
  function leave() {
    FS.Audio.sfx('back');
    if (exit) exit();
    else if (FS.Workshop && FS.Workshop.open) FS.Workshop.open();
    // Nowhere to go back to: the title.
    if (FS.App.state === 'ladder' || FS.App.state === 'fuse') FS.App.toTitle();
  }

  const BACK = [30, 18, 150, 58];
  const rung = (i) => [30, 98 + (4 - i) * 120, 450, 112]; // boss 1 at the bottom
  const FIGHT = [690, 622, 380, 80];
  const inside = (x, y, b) => x >= b[0] && x <= b[0] + b[2] && y >= b[1] && y <= b[1] + b[3];

  function show(i) {
    if (i < 0 || i >= Lad.BOSSES.length || i === Lad.sel) return;
    Lad.sel = i;
    FS.Audio.sfx('menu');
  }
  function go() {
    if (Lad.unlocked(Lad.sel)) {
      FS.Audio.sfx('ok');
      Lad.fight(Lad.BOSSES[Lad.sel].id);
    } else FS.Audio.sfx('back');
  }
  function ladderTap(x, y) {
    if (inside(x, y, BACK)) leave();
    else if (inside(x, y, FIGHT)) go();
    else for (let i = 0; i < Lad.BOSSES.length; i++) if (inside(x, y, rung(i))) show(i);
  }

  // ---------------------------------------------------------------- fusion
  const same = (a, b) => a.name === b.name && a.act === b.act && a.fx === b.fx && a.size === b.size && a.cost === b.cost;
  // Powers of the saved Legends and the ones kept for later, each once.
  Lad.powers = function () {
    const all = L.store.list.map((l) => l.power).concat(L.store.powers);
    return all.filter((w, i) => all.findIndex((q) => same(q, w)) === i);
  };
  const COLS = 4;
  const PAGE = 12;
  const SLAM = 1.7;
  let F = null; // the fusion screen
  Lad.fusion = () => F;

  Lad.fuse = function (done) {
    const App = FS.App;
    Lad.restore();
    F = { done, list: Lad.powers(), stage: 'pick', picks: [], cur: 0, page: 0, three: [], sel: 1, msg: '' };
    App.state = 'fuse';
    App.t = 0;
    App.paused = false;
    FS.Audio.sfx('ok');
  };
  function finish(w) {
    const done = F.done;
    if (done) done(w);
    if (FS.App.state !== 'fuse') return;
    if (exit) exit();
    else if (FS.Workshop && FS.Workshop.open) FS.Workshop.open();
    if (FS.App.state === 'fuse') FS.App.toTitle();
  }
  const pages = () => Math.max(1, Math.ceil(F.list.length / PAGE));
  const card = (n) => [30 + (n % COLS) * 308, 112 + Math.floor(n / COLS) * 140, 296, 128];
  const PREV = [30, 632, 120, 68];
  const NEXT = [290, 632, 120, 68];
  const MIX = [880, 626, 370, 80];
  const choice = (i) => [40 + i * 408, 130, 384, 440];
  const KEEP = [450, 610, 380, 84];
  // Where the keyboard is: a card (0 and up), or the FUSE button.
  const ON_MIX = -1;

  function pick(n) {
    if (n < 0 || n >= F.list.length) return;
    const at = F.picks.indexOf(n);
    if (at >= 0) F.picks.splice(at, 1);
    else {
      if (F.picks.length > 1) F.picks.pop();
      F.picks.push(n);
    }
    F.cur = n;
    FS.Audio.sfx('menu');
  }
  function turn(d) {
    const p = (F.page + d + pages()) % pages();
    F.page = p;
    F.cur = p * PAGE;
    FS.Audio.sfx('menu');
  }
  function mix() {
    if (F.picks.length < 2 || !FS.Forge || !FS.Forge.fuse) {
      F.msg = F.picks.length < 2 ? 'Pick two powers first' : 'The forge is cold. Try again later.';
      FS.Audio.sfx('back');
      return;
    }
    const me = L.current();
    const [a, b] = F.picks.map((i) => F.list[i]);
    const three = FS.Forge.fuse(a, b, me ? me.n : '');
    if (!Array.isArray(three) || !three.length) {
      F.msg = 'Those two will not mix. Try another pair.';
      FS.Audio.sfx('back');
      return;
    }
    F.three = three.slice(0, 3).map(L.cleanPower);
    F.sel = Math.min(1, F.three.length - 1);
    F.stage = 'slam';
    F.boomed = false;
    FS.App.t = 0;
    FS.Audio.sfx('whoosh');
  }
  function reveal() {
    F.stage = 'choose';
    FS.App.t = 0;
    FS.Audio.sfx('full');
  }
  function keep() {
    const w = F.three[F.sel];
    L.keepPower(w);
    L.save();
    FS.Audio.sfx('final');
    finish(w);
  }
  function fuseBack() {
    FS.Audio.sfx('back');
    if (F.stage === 'pick') finish(null);
    else {
      F.stage = 'pick';
      FS.App.t = 0;
    }
  }
  function fuseTap(x, y) {
    if (inside(x, y, BACK)) return fuseBack();
    if (F.stage === 'slam') {
      if (FS.App.t > 0.3) reveal();
    } else if (F.stage === 'choose') {
      if (inside(x, y, KEEP)) {
        if (FS.App.t > 0.3) keep();
        return;
      }
      for (let i = 0; i < F.three.length; i++) {
        if (inside(x, y, choice(i))) {
          F.sel = i;
          FS.Audio.sfx('menu');
        }
      }
    } else if (F.list.length >= 2) {
      if (inside(x, y, MIX)) return mix();
      if (pages() > 1 && inside(x, y, PREV)) return turn(-1);
      if (pages() > 1 && inside(x, y, NEXT)) return turn(1);
      for (let k = 0; k < PAGE; k++) if (inside(x, y, card(k))) pick(F.page * PAGE + k);
    } else if (inside(x, y, KEEP)) finish(null);
  }
  function moveCur(dx, dy) {
    const n = F.list.length;
    if (F.cur === ON_MIX) {
      if (dy < 0 || dx) F.cur = Math.min(n - 1, F.page * PAGE + PAGE - 1);
    } else {
      let i = F.cur + dx + dy * COLS;
      if (dy > 0 && (i >= n || Math.floor(i / PAGE) !== F.page)) i = ON_MIX;
      else i = FS.clamp(i, 0, n - 1);
      F.cur = i;
      if (i !== ON_MIX) F.page = Math.floor(i / PAGE);
    }
    FS.Audio.sfx('menu');
  }
  function fuseInput(M) {
    if (M.back) return fuseBack();
    if (F.stage === 'slam') {
      if (!F.boomed && FS.App.t > SLAM * 0.6) {
        F.boomed = true;
        FS.Audio.sfx('boom');
      }
      if (FS.App.t > SLAM || (M.ok && FS.App.t > 0.3)) reveal();
    } else if (F.stage === 'choose') {
      if (M.left || M.right) {
        F.sel = (F.sel + (M.right ? 1 : -1) + F.three.length) % F.three.length;
        FS.Audio.sfx('menu');
      }
      if (M.ok && FS.App.t > 0.3) keep();
    } else if (F.list.length < 2) {
      if (M.ok) finish(null);
    } else {
      const dx = M.right ? 1 : M.left ? -1 : 0;
      const dy = M.down ? 1 : M.up ? -1 : 0;
      if (dx || dy) moveCur(dx, dy);
      if (M.ok && FS.App.t > 0.2) {
        if (F.cur === ON_MIX) mix();
        else {
          pick(F.cur);
          if (F.picks.length === 2 && F.picks[1] === F.cur) F.cur = ON_MIX;
        }
      }
    }
  }

  // ---------------------------------------------------------------- input
  Lad.tap = function (x, y) {
    if (FS.App.state === 'ladder') ladderTap(x, y);
    else if (FS.App.state === 'fuse') fuseTap(x, y);
  };
  Lad.update = function (M) {
    if (FS.App.state === 'fuse') return fuseInput(M);
    if (M.back) leave();
    else if (M.up) show(Lad.sel + 1);
    else if (M.down) show(Lad.sel - 1);
    else if (M.ok && FS.App.t > 0.3) go();
  };

  // ---------------------------------------------------------------- drawing
  const SANS = 'Arial, "Helvetica Neue", sans-serif';
  function word(ctx, s, x, y, size, color, o) {
    FS.Render.txt(ctx, s, x, y, size, color, Object.assign({ stroke: false }, o));
  }
  // Text squeezed narrower until it fits w.
  function fit(ctx, s, x, y, size, color, w, o) {
    ctx.save();
    ctx.translate(x, y);
    ctx.font = (o && o.italic ? 'italic ' : '') + size + 'px "Arial Black", Impact, sans-serif';
    const got = ctx.measureText(s).width;
    if (got > w) ctx.scale(w / got, 1);
    word(ctx, s, 0, 0, size, color, o);
    ctx.restore();
  }
  // Wrapped at about max characters a line. Returns the y under the last line.
  function para(ctx, s, x, y, size, color, max, align) {
    let line = '';
    const out = () => {
      word(ctx, line, x, y, size, color, { align, font: SANS });
      y += size * 1.3;
    };
    for (const w of s.split(' ')) {
      if (line && (line + ' ' + w).length > max) {
        out();
        line = w;
      } else line = line ? line + ' ' + w : w;
    }
    out();
    return y;
  }
  function panel(ctx, b, fill, edge, lw) {
    ctx.fillStyle = fill;
    FS.Render.rr(ctx, b[0], b[1], b[2], b[3], 14);
    ctx.fill();
    if (!edge) return;
    ctx.strokeStyle = edge;
    ctx.lineWidth = lw || 3;
    ctx.stroke();
  }
  function button(ctx, b, label, on, size) {
    panel(ctx, b, on ? '#ffe600' : '#34344a', '#111111', 4);
    fit(ctx, label, b[0] + b[2] / 2, b[1] + b[3] / 2 + 1, size || 34, on ? '#111111' : 'rgba(255,255,255,0.6)', b[2] - 20, { italic: true });
  }
  const touch = () => !!(FS.Touch && FS.Touch.on);
  function backdrop(ctx, venue) {
    ctx.drawImage(FS.Venues.get(venue), 0, 0, FS.W, FS.H);
    ctx.fillStyle = 'rgba(8,6,20,0.85)';
    ctx.fillRect(0, 0, FS.W, FS.H);
  }
  function person(ctx, b, x, y, sc, pose, t) {
    const R = FS.Render;
    const st = L.star(b.legend);
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(sc, sc);
    R.figure(ctx, { look: st, kit: FS.TEAMS[(Lad.BOSSES.indexOf(b) + 1) % FS.TEAMS.length], pose, t, a: t * 6, seed: st.num });
    ctx.restore();
  }

  function drawLadder(ctx, t) {
    const R = FS.Render;
    const sel = Lad.sel;
    const b = Lad.BOSSES[sel];
    const open = Lad.unlocked(sel);
    const next = Lad.next();
    const w = b.legend.power;
    backdrop(ctx, b.venue);
    button(ctx, BACK, '◀ BACK', false, 24);
    word(ctx, 'BOSS LADDER', 210, 48, 48, '#ffe600', { align: 'left', italic: true, stroke: '#111111' });
    const won = Lad.BOSSES.filter((q, i) => Lad.beaten(i)).length;
    word(ctx, next < 0 ? 'YOU ARE THE CHAMPION  👑' : won + ' of 5 beaten', 1250, 48, 24, next < 0 ? '#ffd60a' : '#ffffff', { align: 'right' });

    // The climb.
    Lad.BOSSES.forEach((q, i) => {
      const r = rung(i);
      const beat = Lad.beaten(i);
      const can = Lad.unlocked(i);
      const glow = i === next ? 0.16 + Math.sin(t * 5) * 0.06 : 0;
      panel(ctx, r, i === sel ? '#2f2f52' : 'rgba(14,14,26,0.92)', i === sel ? '#ffe600' : i === next ? 'rgba(255,230,0,0.6)' : 'rgba(255,255,255,0.18)', i === sel ? 5 : 2);
      if (glow) panel(ctx, r, 'rgba(255,230,0,' + glow + ')');
      ctx.save();
      R.rr(ctx, r[0], r[1], 100, r[3], 14);
      ctx.clip();
      ctx.globalAlpha = can ? 1 : 0.35;
      person(ctx, q, r[0] + 52, r[1] + 118, 1.15, 'idle', t);
      ctx.restore();
      fit(ctx, (i + 1) + '. ' + q.legend.n.toUpperCase(), r[0] + 108, r[1] + 30, 26, can ? '#ffffff' : 'rgba(255,255,255,0.55)', 270, { align: 'left' });
      word(ctx, beat ? '✓ BEATEN' : i === next ? 'UP NEXT' : 'LOCKED', r[0] + 108, r[1] + 62, 20, beat ? '#6dfc9a' : i === next ? '#ffe600' : 'rgba(255,255,255,0.5)', { align: 'left' });
      fit(ctx, (beat ? 'Won: ' : 'Win: ') + L.ACCS[q.acc].name + ' + power', r[0] + 108, r[1] + 90, 17, 'rgba(255,255,255,0.75)', 270, { align: 'left', font: SANS });
      ctx.globalAlpha = beat || can ? 1 : 0.5;
      R.emoji(ctx, can ? q.icon : '🔒', r[0] + r[2] - 40, r[1] + 56, 44);
      ctx.globalAlpha = 1;
    });

    // The one being looked at.
    panel(ctx, [500, 98, 750, 508], 'rgba(10,10,18,0.9)', w.color, 4);
    fit(ctx, b.legend.n.toUpperCase(), 875, 140, 54, '#ffffff', 710, { italic: true });
    fit(ctx, FS.VENUES[b.venue].name + '  ·  CPU ' + LEVEL[b.level], 875, 184, 21, b.level > 1 ? '#ff6b5a' : '#5cc8ff', 700);
    ctx.save();
    if (!open) ctx.globalAlpha = 0.4;
    person(ctx, b, 625, 460 + (open ? Math.abs(Math.sin(t * 3)) * -8 : 0), 2.6, open ? 'cheer' : 'idle', t);
    ctx.restore();
    // What he says.
    panel(ctx, [750, 206, 480, 74], '#ffffff');
    para(ctx, '“' + b.taunt + '”', 990, b.taunt.length > 38 ? 231 : 243, 20, '#111111', 40, 'center');
    word(ctx, 'THE TWIST', 750, 310, 17, '#ffe600', { align: 'left' });
    fit(ctx, b.twist, 750, 338, 24, '#ffffff', 480, { align: 'left' });
    word(ctx, 'THE POWER', 750, 380, 17, '#ffe600', { align: 'left' });
    fit(ctx, w.icon + ' ' + w.name, 750, 410, 30, w.color, 480, { align: 'left' });
    para(ctx, L.describe(w), 750, 444, 18, '#ffffff', 50, 'left');
    ctx.fillStyle = 'rgba(255,255,255,0.1)';
    ctx.fillRect(520, 522, 710, 2);
    word(ctx, Lad.beaten(sel) ? 'YOU WON' : 'BEAT ' + b.legend.n.toUpperCase() + ' TO WIN', 875, 546, 17, '#ffe600');
    fit(ctx, b.icon + ' ' + L.ACCS[b.acc].name + '     +     ' + w.icon + ' ' + w.name, 875, 578, 26, '#ffffff', 700);
    button(ctx, FIGHT, !open ? '🔒 BEAT ' + Lad.BOSSES[sel - 1].legend.n.toUpperCase() : Lad.beaten(sel) ? 'PLAY AGAIN ▶' : 'FIGHT ▶', open, 40);
    if (!touch()) word(ctx, 'UP/DOWN · ENTER · ESC', 1250, 700, 15, 'rgba(255,255,255,0.55)', { align: 'right', font: SANS });
  }

  // The middle of the full-time screen after a boss match.
  function drawAfter(ctx, t, b, r) {
    panel(ctx, [250, 344, 780, 262], '#10101c', r.won ? '#ffe600' : b.legend.power.color, 4);
    const name = b.legend.n.toUpperCase();
    fit(ctx, r.won ? name + ' IS BEATEN!' : name + ' WINS THIS ONE', 640, 380, 36, r.won ? '#ffe600' : '#ffffff', 740, { italic: true });
    if (r.won && r.first) {
      const w = b.legend.power;
      [[270, b.icon, 'NEW THING TO WEAR', L.ACCS[b.acc].name, 'Put it on your Legend', '#ffffff'], [650, w.icon, 'NEW POWER', w.name, L.describe(w), w.color]].forEach((p) => {
        panel(ctx, [p[0], 408, 360, 186], 'rgba(255,255,255,0.08)');
        FS.Render.emoji(ctx, p[1], p[0] + 180, 440 + Math.sin(t * 4 + p[0]) * 4, 42);
        word(ctx, p[2], p[0] + 180, 478, 15, 'rgba(255,255,255,0.7)');
        fit(ctx, p[3], p[0] + 180, 506, 26, p[5], 340);
        para(ctx, p[4], p[0] + 180, 534, 16, '#ffffff', 40, 'center');
      });
    } else {
      person(ctx, b, 350, 580, 1.6, r.won ? 'down' : 'cheer', t);
      para(ctx, r.won ? 'Beaten again. Your prizes are safe at home.' : '“' + b.taunt + '”', 700, 470, 26, '#ffffff', 34, 'center');
    }
  }

  function powerCard(ctx, b, w, on, cur) {
    panel(ctx, b, on ? '#3a3a18' : '#1b1b2c', cur ? '#ffffff' : on ? '#ffe600' : 'rgba(255,255,255,0.18)', cur || on ? 5 : 2);
    FS.Render.emoji(ctx, w.icon, b[0] + 42, b[1] + 44, 40);
    fit(ctx, w.name, b[0] + 80, b[1] + 32, 20, w.color, b[2] - 90, { align: 'left' });
    fit(ctx, L.ACTS[w.act].name + ' · ' + L.FX[w.fx].name, b[0] + 80, b[1] + 60, 16, '#ffffff', b[2] - 90, { align: 'left', font: SANS });
    word(ctx, L.SIZES[w.size].name + '  ·  ' + L.powerPts(w) + ' points', b[0] + 14, b[1] + 100, 17, 'rgba(255,255,255,0.7)', { align: 'left', font: SANS });
    if (on) word(ctx, '✓', b[0] + b[2] - 22, b[1] + 100, 28, '#ffe600');
  }

  function drawFuse(ctx, t) {
    const R = FS.Render;
    const age = FS.App.t;
    backdrop(ctx, 'par');
    button(ctx, BACK, '◀ BACK', false, 24);
    word(ctx, 'FUSE TWO POWERS', 640, 48, 44, '#ffe600', { italic: true, stroke: '#111111' });
    if (F.stage === 'pick' && F.list.length < 2) {
      R.emoji(ctx, '⚗️', 640, 230, 120);
      word(ctx, 'NOT ENOUGH TO MIX YET', 640, 360, 44, '#ffffff', { italic: true });
      para(ctx, 'You need two different powers. Make another Legend, or beat a boss and take theirs.', 640, 430, 24, 'rgba(255,255,255,0.85)', 60, 'center');
      button(ctx, KEEP, 'GOT IT', true);
    } else if (F.stage === 'pick') {
      word(ctx, F.picks.length < 2 ? 'Pick ' + (2 - F.picks.length) + ' more' : 'Ready!', 1250, 48, 26, '#ffffff', { align: 'right' });
      for (let k = 0; k < PAGE; k++) {
        const n = F.page * PAGE + k;
        if (n < F.list.length) powerCard(ctx, card(k), F.list[n], F.picks.includes(n), F.cur === n);
      }
      if (pages() > 1) {
        button(ctx, PREV, '◀', false);
        button(ctx, NEXT, '▶', false);
        word(ctx, F.page + 1 + ' / ' + pages(), 220, 666, 24, '#ffffff');
      }
      // The two going in.
      const names = F.picks.map((i) => F.list[i].icon + ' ' + F.list[i].name).join('  +  ');
      fit(ctx, names || F.msg || (touch() ? 'Tap two powers' : 'Arrows and ENTER to pick two'), 645, 666, 24, '#ffffff', 440);
      button(ctx, MIX, '⚡ FUSE! ⚡', F.picks.length === 2, 40);
      if (F.cur === ON_MIX) panel(ctx, MIX, 'rgba(255,255,255,0.12)', '#ffffff', 5);
      if (names && F.msg) word(ctx, F.msg, 645, 700, 17, '#ff9d5c', { font: SANS });
    } else if (F.stage === 'slam') {
      const hit = SLAM * 0.6;
      const u = Math.min(1, age / hit);
      const d = 460 * (1 - u * u);
      const shake = age > hit ? (1 - Math.min(1, (age - hit) / 0.5)) * 14 : 0;
      ctx.save();
      ctx.translate(Math.sin(age * 90) * shake, Math.cos(age * 70) * shake);
      F.picks.forEach((i, k) => {
        const w = F.list[i];
        const x = 640 + (k ? d : -d) + (age < hit ? (k ? 70 : -70) : 0);
        if (age > hit) return;
        ctx.fillStyle = w.color;
        ctx.globalAlpha = 0.25;
        ctx.beginPath();
        ctx.arc(x, 370, 130 + Math.sin(t * 20) * 8, 0, FS.TAU);
        ctx.fill();
        ctx.globalAlpha = 1;
        R.emoji(ctx, w.icon, x, 360, 130);
        fit(ctx, w.name, x, 500, 30, w.color, 360, { stroke: '#111111' });
      });
      if (age > hit) {
        const v = (age - hit) / (SLAM - hit);
        for (let n = 0; n < 24; n++) {
          const a = (n / 24) * FS.TAU + n;
          ctx.fillStyle = F.list[F.picks[n % 2]].color;
          ctx.beginPath();
          ctx.arc(640 + Math.cos(a) * v * (260 + (n % 5) * 70), 370 + Math.sin(a) * v * (200 + (n % 3) * 60), 16 * (1 - v * 0.7), 0, FS.TAU);
          ctx.fill();
        }
        R.emoji(ctx, '💥', 640, 370, 160 + v * 180);
        ctx.fillStyle = 'rgba(255,255,255,' + Math.max(0, 0.9 - v * 2.5) + ')';
        ctx.fillRect(-20, -20, FS.W + 40, FS.H + 40);
      }
      ctx.restore();
    } else {
      word(ctx, 'IT WORKED! KEEP ONE.', 640, 100, 26, '#ffffff');
      F.three.forEach((w, i) => {
        const b = choice(i);
        const on = F.sel === i;
        const pop = FS.easeOutBack(Math.max(0, Math.min(1, (age - i * 0.1) / 0.35)));
        const x = b[0] + b[2] / 2;
        ctx.save();
        ctx.translate(x, b[1] + b[3] / 2);
        ctx.scale(pop, pop);
        ctx.translate(-x, -(b[1] + b[3] / 2));
        panel(ctx, b, on ? '#2f2f52' : '#161626', on ? '#ffe600' : w.color, on ? 7 : 3);
        R.emoji(ctx, w.icon, x, b[1] + 80, on ? 92 + Math.sin(t * 6) * 6 : 82);
        fit(ctx, w.name, x, b[1] + 165, 34, w.color, b[2] - 30, { italic: true });
        fit(ctx, L.ACTS[w.act].name + ' · ' + L.FX[w.fx].name + ' · ' + L.SIZES[w.size].name, x, b[1] + 208, 18, 'rgba(255,255,255,0.75)', b[2] - 30);
        para(ctx, L.describe(w), x, b[1] + 254, 22, '#ffffff', 28, 'center');
        word(ctx, L.powerPts(w) + ' points', x, b[1] + 408, 28, '#ffe600');
        ctx.restore();
      });
      button(ctx, KEEP, 'KEEP IT', true, 42);
    }
  }

  Lad.draw = function (ctx) {
    const t = performance.now() / 1000;
    if (FS.App.state === 'fuse') drawFuse(ctx, t);
    else drawLadder(ctx, t);
  };
})();
