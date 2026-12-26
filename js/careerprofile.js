'use strict';
// Fight Soccer — Road to Legend: the two screens about one player, the card up
// close (profile) and the choice of a new level (train), and how a Rookie career's captain
// behaves (voice). Loads after careerview.js.
(function () {
  const FS = window.FS;
  const C = FS.CareerCards;
  const V = FS.CareerView;
  const { S, SCREENS, item, main, backItem, send, moved, cancel, mine, rays, confetti, backdrop, title } = V.kit;
  const { SANS, MIN, YELLOW, GREEN, RED, PINK, SOFT, LONG, box, panel, say, lines, wrap, shout, bar, along, special } = C;

  // ---------------------------------------------------------------- profile
  // Everybody of your own, in the order the arrows go through them.
  const squad = () => (S.vm && S.vm.team ? [S.vm.team.gk, S.vm.team.captain].concat(S.vm.team.out, S.vm.team.bench) : []);
  const TABS = [['stats', 'NUMBERS'], ['picks', 'UPGRADES'], ['marks', 'MEMORIES'], ['cups', 'TROPHIES']];
  const PER = { stats: 15, picks: 5, marks: 5, cups: 5 };

  function entries(p, tab) {
    if (tab === 'stats') return p.st;
    if (tab === 'picks') return p.picks.map((q) => ({ icon: q.icon, name: 'LEVEL ' + q.level + '  ·  ' + q.name, text: q.text }));
    if (tab === 'marks') return p.marks.map((q) => ({ icon: q.icon, name: q.text, text: q.when }));
    return p.cups.map((c) => ({ icon: c.icon, name: c.name, text: 'Championship' })).concat(p.badges);
  }
  // MEMORIES tells a player's story when the career remembers it. docs/legends/career-passport.md
  const legacy = () => S.extra.profile.legacy || null;
  const telling = () => S.tab === 'marks' && !!legacy();
  const pages = () => (telling() ? layout(S.extra.profile).length : Math.max(1, Math.ceil(entries(S.extra.profile, S.tab).length / PER[S.tab])));

  // ---- the story: blocks of different heights, poured into as many pages as it takes
  const PX = 406;
  const PW = 844;
  const TOP = 174;
  const ROOM = 432;
  const two = (list) => Array.from({ length: Math.ceil(list.length / 2) }, (_, i) => list.slice(i * 2, i * 2 + 2));
  // Old marks go two to a row, and a wordy one has a row to itself.
  const wordy = (q) => q.text.length > 30;
  const markRows = (list) => two(list.filter((q) => !wordy(q))).concat(list.filter(wordy).map((q) => [q]));
  const gameOf = (m, mark) => !!m.match && m.match.title === mark.when;
  // A number that one of their titles gives already is not given twice.
  const titled = (l, label) => l.titles.some((q) => q.label === label);
  const winners = (l) => (titled(l, 'MATCH WINNER') ? 0 : l.winners);
  // An old mark that one of the moments has said already is not said again.
  function said(mark, l, key) {
    return l.moments.some((m) => {
      if (mark.text.startsWith('First goal') && [m.title].concat(m.also.map((a) => a.text.toUpperCase())).includes('FIRST GOAL OF THE CAREER')) return gameOf(m, mark);
      if (!gameOf(m, mark)) return false;
      const q = m.match;
      if (mark.text.startsWith('Hat-trick')) return q.goals.filter((g) => g.key === key).length >= 3;
      if (mark.text.startsWith('Saved everything')) return !!q.keeper && q.keeper.key === key && /save/.test(m.role || '');
      if (mark.text === 'Won it at the death') return !!q.winner && q.winner.key === key && /DEATH|LAST-GASP/i.test(m.title + m.also.map((a) => a.text).join());
      return mark.text === 'Player of the match' && m.role === 'Best on the pitch';
    });
  }
  function blocks(p) {
    const l = p.legacy;
    const out = [{ kind: 'journey', h: 92 }];
    two(l.titles).forEach((q) => out.push({ kind: 'titles', h: 66, list: q }));
    if (l.derby || winners(l) || l.bosses) out.push({ kind: 'feats', h: 76 });
    if (l.bonds.length) out.push({ kind: 'bonds', h: 128 });
    if (l.partly) out.push({ kind: 'partly', h: 30 });
    const marks = p.marks.filter((q) => !said(q, l, p.card.key));
    if (l.moments.length) out.push({ kind: 'head', h: 36, text: 'BIG MOMENTS', keep: true });
    l.moments.forEach((m, i) => out.push({ kind: 'moment', h: 84, m, i }));
    if (marks.length) out.push({ kind: 'head', h: 36, text: 'FIRSTS AND FEATS', keep: true });
    markRows(marks).forEach((q) => out.push({ kind: 'marks', h: 78, list: q }));
    if (!l.moments.length && !marks.length) out.push({ kind: 'none', h: 90 });
    return out;
  }
  function layout(p) {
    const out = [[]];
    let y = TOP;
    blocks(p).forEach((b, i, all) => {
      const need = b.h + (b.keep && all[i + 1] ? all[i + 1].h : 0);
      if (y + need > TOP + ROOM && out[out.length - 1].length) {
        out.push([]);
        y = TOP;
      }
      out[out.length - 1].push(Object.assign({ y }, b));
      y += b.h;
    });
    return out;
  }
  const onPage = () => {
    const all = layout(S.extra.profile);
    return all[S.page % all.length];
  };
  // A shootout is told shorter, so that a narrow row can hold it. The ticket has it all.
  function short(m) {
    let text = m.text.replace(' on penalties)', ' pens)');
    if (((m.role || '') + text).length > 56) text = text.replace(/ \([^)]* pens\)/, '');
    return Object.assign({}, m, { text });
  }
  // The match a chapter trophy was won in, when the memories know it.
  function wonIn(name) {
    const l = legacy();
    const Ch = FS.CareerChapters;
    return (l && l.moments.find((m) => m.match && m.title.endsWith(' IS YOURS') && Ch.get(m.match.chapter) && Ch.info(Ch.get(m.match.chapter)).name === name)) || null;
  }

  // The row whose ticket was held up, so the keys come back to it.
  let held = '';
  let whose = '';
  // Where a bond was opened from: coming back is to the same page of the same person.
  let left = null;
  // Somebody else starts from their first page.
  function arrive() {
    const key = S.extra.profile.card.key;
    if (key !== whose) {
      if (whose) S.page = 0;
      held = '';
    }
    whose = key;
    if (left && S.extra.back && left.key === key) Object.assign(S, { flip: true, tab: 'marks', page: left.page, focus: left.id });
    left = null;
  }
  const hold = (id, m) => () => {
    held = id;
    V.kit.keep.open(m);
  };

  function toBond(pair, id) {
    left = { key: S.extra.profile.card.key, page: S.page, id };
    send({ a: 'bonds', key: pair });
  }

  function flip() {
    S.flip = !S.flip;
    S.page = 0;
    moved('flip', 'card');
  }
  function cardSide(ctx, p, b, hot) {
    const c = p.card;
    if (!S.flip) return C.front(ctx, c, b.x, b.y, b.w, b.h, { kit: mine(), hot, t: S.t });
    const info = [['HOW THEY JOINED', p.how]];
    if (p.since) info.push(['SINCE', p.since]);
    // The bench is your crew too, so the memories know better than today's four.
    const still = p.legacy ? p.legacy.here : p.active;
    info.push(['NOW', still ? 'In your crew.' : p.legacy ? 'Used to play for you.' : 'Not in your crew any more.']);
    C.back(ctx, c, b.x, b.y, b.w, b.h, { kit: mine(), hot, lines: info, t: S.t });
    if (hot) box(ctx, b.x, b.y, b.w, b.h, null, YELLOW, 5);
  }
  function profileItems() {
    const p = S.extra.profile;
    if (V.kit.keep.on()) return V.kit.keep.items(p.card.key);
    const all = squad();
    const at = all.findIndex((c) => c.key === p.card.key);
    const out = [backItem()];
    out.push(item('card', 16, 86, 360, 524, p.card.n, flip, { draw: (ctx, b, hot) => cardSide(ctx, p, b, hot) }));
    const y = 628;
    const turn = (d) => () => send({ a: 'profile', key: all[(at + d + all.length) % all.length].key });
    if (at >= 0 && all.length > 1) out.push(item('prev', 16, y, 180, 80, '◀ PREV', turn(-1), { size: 32 }), item('nextp', 440, y, 180, 80, 'NEXT ▶', turn(1), { size: 32 }));
    const back = S.flip && held && ((S.tab === 'marks' && held.startsWith('moment:')) || (S.tab === 'cups' && held.startsWith('cup:')));
    out.push(item('flip', 210, y, 216, 80, '⟲ FLIP', flip, { size: 34, first: !back, fill: '#3d3670' }));
    // A Rookie's special moves. A Classic career has none, so there is no button.
    if (at >= 0 && p.card.move) {
      const mate = all[at].move || p.card.move;
      const go = () => FS.Road && FS.Road.openPowers && FS.Road.openPowers(p.card.key);
      out.push(item('powers', 830, 10, 260, 64, 'POWERS', go, { draw: (ctx, b, hot) => powers(ctx, b, hot, p.card.move, mate.ready) }));
    }
    if (S.flip) {
      TABS.forEach(([id, label], i) => {
        const on = S.tab === id;
        const pick = () => {
          S.tab = id;
          S.page = 0;
          held = '';
          moved('tab:' + id, 'menu');
        };
        out.push(item('tab:' + id, 392 + i * 220, 86, 212, 66, label, pick, { size: 28, fill: on ? YELLOW : '#2c2a46', fg: on ? '#111111' : '#ffffff' }));
      });
      const n = pages();
      if (n > 1) {
        const more = () => {
          S.page = (S.page + 1) % n;
          moved('more', 'menu');
        };
        out.push(item('more', 720, y, 250, 80, 'MORE ' + ((S.page % n) + 1) + '/' + n + ' ▶', more, { size: 30 }));
      }
      if (telling()) {
        for (const b of onPage()) {
          if (b.kind === 'bonds' && linked()) {
            p.legacy.bonds.slice(0, 3).forEach((q, i) => {
              out.push(item('bond:' + i, ...bondBox(i, b.y), q.name, () => toBond(q.pair, 'bond:' + i), { draw: (ctx, it, hot) => bond(ctx, q, it.x, it.y, it.w, it.h, hot) }));
            });
          }
          if (b.kind !== 'moment' || !V.kit.keep.can(b.m)) continue;
          const id = 'moment:' + b.i;
          out.push(item(id, PX, b.y, PW, 76, b.m.title, hold(id, b.m), { first: back && held === id, draw: (ctx, it, hot) => V.kit.keep.row(ctx, short(b.m), it.x, it.y, it.w, it.h, hot) }));
        }
      } else if (S.tab === 'cups') {
        const every = entries(p, 'cups');
        const start = (S.page % n) * PER.cups;
        every.slice(start, start + PER.cups).forEach((q, i) => {
          const m = start + i < p.cups.length && wonIn(q.name);
          if (!m) return;
          const id = 'cup:' + (start + i);
          out.push(item(id, PX, 174 + i * 84, PW, 76, q.name, hold(id, m), { first: back && held === id, draw: (ctx, it, hot) => entry(ctx, q, it.y, hot, true) }));
        });
      }
    }
    // Rookie careers: the nickname to wear, and for your captain how he behaves.
    if (!S.flip && at >= 0 && p.titles) {
      const cap = p.card.key === 'captain';
      out.push(item('titles', 634, y, cap ? 176 : 356, 80, '🏅 NICKNAME', () => send({ a: 'go', to: 'titles', key: p.card.key }), { size: cap ? 24 : 32, fill: '#3d3670' }));
      if (cap) out.push(item('voice', 818, y, 172, 80, '🎭 STYLE', () => send({ a: 'go', to: 'voice' }), { size: 28, fill: '#3d3670' }));
    }
    // Rookie careers: every choice again, whenever you like. Asked twice. In the
    // place of TRAIN, so only when nothing waits to be chosen.
    if (!S.flip && at >= 0 && p.card.retrain && !p.card.pending) {
      const sure = S.sel === 'retrain';
      const again = () => {
        if (sure) return send({ a: 'retrain', key: p.card.key });
        S.sel = 'retrain';
        moved('retrain');
      };
      out.push(item('retrain', 1004, y, 260, 80, sure ? 'SURE? IT IS FREE' : '⟲ RETRAIN', again, { size: 30, fill: sure ? YELLOW : '#2c2a46', fg: sure ? '#111111' : '#ffffff' }));
    }
    if (p.card.pending > 0) out.push(main('train', 1004, y, 260, 80, '▲ TRAIN', () => send({ a: 'go', to: 'train', key: p.card.key }), { first: false, fill: GREEN }));
    return out;
  }

  // The way to the player's special moves, with the one in use written on it.
  function powers(ctx, b, hot, move, ready) {
    box(ctx, b.x + 4, b.y + 5, b.w, b.h, 'rgba(0,0,0,0.5)');
    box(ctx, b.x, b.y, b.w, b.h, ready ? '#1f7a4c' : '#3d3670', hot ? YELLOW : '#111111', 4);
    say(ctx, ready ? '⚡ POWERS · NEW' : '⚡ POWERS', b.x + b.w / 2, b.y + 22, 30, '#ffffff', b.w - 18, { italic: true });
    say(ctx, move.icon + ' ' + move.name, b.x + b.w / 2, b.y + 49, MIN, YELLOW, b.w - 18);
  }

  // Every rating: what it is now, and how much of it was trained.
  function ratings(ctx, c) {
    panel(ctx, 392, 86, 380, 524);
    const keys = Object.keys(c.stats);
    const step = keys.length > 3 ? 62 : 82;
    keys.forEach((k, i) => {
      const y = 120 + i * step;
      const v = c.stats[k];
      const was = c.base.stats[k];
      say(ctx, LONG[k] || k.toUpperCase(), 408, y, 26, '#ffffff', 170, { align: 'left' });
      say(ctx, v, 632, y, 40, v >= 90 ? GREEN : v >= 80 ? '#ffffff' : '#ff9d5c', 70, { align: 'right' });
      if (v > was) say(ctx, '+' + (v - was), 638, y, 28, GREEN, 40, { align: 'left' });
      const full = v >= (c.cap || 99); // a Rookie's ceiling goes up with his level
      say(ctx, full ? 'MAX' : (c.rookie ? 'from ' : 'base ') + was, 758, y, MIN, full ? YELLOW : SOFT, 74, { align: 'right', font: SANS });
      box(ctx, 408, y + 24, 348, 8, '#05040c', null, 0, 4);
      box(ctx, 408, y + 24, (348 * v) / 99, 8, GREEN, null, 0, 4);
      box(ctx, 408, y + 24, (348 * Math.min(was, v)) / 99, 8, '#c9c9d6', null, 0, 4);
    });
    const up = c.ovr - c.base.ovr;
    say(ctx, 'OVERALL ' + c.ovr + (up > 0 ? '  (+' + up + ')' : ''), 582, 466, 36, YELLOW, 350);
    say(ctx, 'LEVEL ' + c.level + (c.rookie ? '  ·  ' + c.rank : ''), 408, 520, 34, '#ffffff', c.rookie ? 200 : 160, { align: 'left' });
    say(ctx, c.next ? 'XP ' + c.xp + ' / ' + c.next : 'XP ' + c.xp + ' · TOP', 756, 520, 24, c.next ? SOFT : GREEN, c.rookie ? 140 : 180, { align: 'right' });
    bar(ctx, 408, 548, 348, 20, along(c), c.next ? YELLOW : GREEN);
    if (c.pending > 0) say(ctx, '▲ ' + c.pending + (c.pending > 1 ? ' CHOICES' : ' CHOICE') + ' WAITING', 582, 588, 24, GREEN, 340);
    else if (c.unlock) say(ctx, 'LEVEL ' + (c.level + 1) + ': ' + c.unlock.toUpperCase() + ', MAX ' + FS.CareerRules.cap(c.level + 1), 582, 588, 22, SOFT, 350);
  }
  // What they can do, in words.
  function abilities(ctx, c) {
    panel(ctx, 786, 86, 478, 524);
    const x = 802;
    const w = 446;
    const head = (s, y, color, size) => say(ctx, s, x, y, size || 26, color, w, { align: 'left' });
    const text = (s, y, size, rows, color) => wrap(ctx, s, x, y, size, color || '#ffffff', w, rows, { align: 'left' });
    special(ctx, c, 1025, 116, 30, YELLOW, w);
    let y = text(c.special.tip, 150, 22, 3) + 6;
    if (c.evo.length) {
      head('⚡ EVOLVED: ' + c.evo[0].name, y + 4, GREEN, 24);
      y = text(c.evo[0].tip, y + 32, MIN, 2) + 8;
    } else {
      head('Evolves at level 5', y + 4, SOFT, 22);
      y += 40;
    }
    head('PERK', y + 4, '#5cc8ff', 22);
    y = text(c.perk, y + 30, 22, 2) + 8;
    for (const t of c.traits.slice(0, 3)) {
      head(t.icon + ' ' + t.name, y + 4, '#ffb703', 24);
      y = text(t.tip, y + 32, MIN, 2) + 6;
    }
    if (!c.traits.length) head('First trait at level 3', y + 6, SOFT, 22);
    else if (c.traits.length < 2 && c.level < 7) head('Second trait at level 7', y + 6, SOFT, 22);
  }
  // One row of the upgrades, the old marks or the trophies. open: there is a match to hold up.
  function entry(ctx, q, top, hot, open) {
    const y = top + 34;
    box(ctx, PX, top, PW, 76, hot ? '#34305a' : 'rgba(255,255,255,0.06)', hot ? YELLOW : null, hot ? 4 : 0, 10);
    FS.Render.emoji(ctx, q.icon, 444, y + 4, 40);
    say(ctx, q.name, 480, y - 10, 28, '#ffffff', open ? 720 : 754, { align: 'left' });
    say(ctx, q.text, 480, y + 22, 22, SOFT, open ? 720 : 754, { align: 'left', font: SANS });
    if (open) say(ctx, '▸', 1228, y + 4, 30, hot ? YELLOW : '#ffffff', 30);
  }

  // ---- the story's blocks
  const tile = (ctx, x, y, w, h, edge) => box(ctx, x, y, w, h, 'rgba(255,255,255,0.07)', edge || null, edge ? 2 : 0, 10);
  // Where they came from, whether they came back, and when they left.
  function journey(ctx, l, y) {
    const j = l.joined;
    const steps = [['✍️', 'JOINED', j.text, j.day, GREEN]];
    if (j.back) steps.push(['🔁', 'CAME BACK', 'Nobody asked any questions.', j.back === 'YES' ? '' : j.back, '#5cc8ff']);
    if (l.left) steps.push(['👋', 'GOODBYE', l.left.text, l.left.day, '#ffd23a']);
    else if (!j.back) steps.push(['💛', 'TODAY', 'Still in your crew.', '', '#ffd23a']);
    const w = (PW - (steps.length - 1) * 8) / steps.length;
    steps.forEach(([icon, head, text, day, color], i) => {
      const x = PX + i * (w + 8);
      tile(ctx, x, y, w, 84, color);
      FS.Render.emoji(ctx, icon, x + 28, y + 50, 32);
      say(ctx, head, x + 14, y + 17, 22, color, w - (day ? 160 : 28), { align: 'left' });
      if (day) say(ctx, day, x + w - 10, y + 17, MIN, SOFT, 134, { align: 'right', font: SANS });
      const rows = lines(ctx, text, 22, w - 62, 2);
      rows.out.forEach((row, n) => say(ctx, row, x + 52, y + (rows.out.length > 1 ? 43 + n * 25 : 54), rows.size, '#ffffff', w - 62, { align: 'left', font: SANS }));
    });
  }
  function titleRow(ctx, list, y) {
    list.forEach((q, i) => {
      const x = PX + i * 426;
      tile(ctx, x, y, 418, 60, '#ffd23a');
      FS.Render.emoji(ctx, q.icon, x + 30, y + 31, 34);
      say(ctx, q.label, x + 58, y + 19, 24, YELLOW, 348, { align: 'left', italic: true });
      say(ctx, q.text, x + 58, y + 45, MIN, '#ffffff', 348, { align: 'left', font: SANS });
    });
  }
  function feats(ctx, l, y) {
    const out = [];
    const d = l.derby;
    const s = (n, one) => n + ' ' + one + (n === 1 ? '' : 's');
    const scored = d && d.goals && !titled(l, 'DERBY HERO') ? '  ·  ' + s(d.goals, 'goal') : '';
    if (d) out.push(['DERBIES: ' + d.games, s(d.wins, 'win') + scored]);
    if (winners(l)) out.push(['WINNING GOALS', String(l.winners)]);
    if (l.bosses) out.push(['BOSSES BEATEN', String(l.bosses)]);
    const w = (PW - (out.length - 1) * 8) / out.length;
    out.forEach(([head, value], i) => {
      const x = PX + i * (w + 8);
      tile(ctx, x, y, w, 70);
      say(ctx, head, x + w / 2, y + 18, MIN, SOFT, w - 16);
      say(ctx, value, x + w / 2, y + 48, 30, '#ffffff', w - 16);
    });
  }
  // Who they play well beside, when the career keeps chemistry. A chip is a button
  // where there is a chemistry screen to open.
  const bondBox = (i, y) => [PX + i * 284, y + 28, 276, 92];
  const linked = () => !!(S.vm && S.vm.chem);
  function bond(ctx, q, x, y, w, h, hot) {
    tile(ctx, x, y, w, h, '#5cc8ff');
    if (hot) box(ctx, x, y, w, h, null, YELLOW, 4, 10);
    FS.Render.emoji(ctx, q.icon, x + 26, y + h / 2, 32);
    const wide = w - 58;
    say(ctx, q.name, x + 50, y + 20, 26, '#ffffff', wide, { align: 'left', italic: true });
    say(ctx, q.title, x + 50, y + 49, MIN, SOFT, wide, { align: 'left', font: SANS });
    say(ctx, q.duo || q.text, x + 50, y + 75, MIN, q.duo ? '#5cc8ff' : SOFT, wide, { align: 'left', font: SANS });
  }
  function bonds(ctx, list, y) {
    say(ctx, 'GETS ON WITH', PX, y + 13, 22, '#5cc8ff', 300, { align: 'left' });
    if (!linked()) list.slice(0, 3).forEach((q, i) => bond(ctx, q, ...bondBox(i, y)));
  }
  function markRow(ctx, list, y) {
    list.forEach((q, i) => {
      const x = PX + i * 426;
      const w = wordy(q) ? PW : 418;
      tile(ctx, x, y, w, 70);
      FS.Render.emoji(ctx, q.icon, x + 30, y + 35, 34);
      say(ctx, q.text, x + 58, y + 22, 24, '#ffffff', w - 70, { align: 'left' });
      say(ctx, q.when, x + 58, y + 51, MIN, SOFT, w - 70, { align: 'left', font: SANS });
    });
  }
  function memories(ctx, p) {
    const l = p.legacy;
    for (const b of onPage()) {
      if (b.kind === 'journey') journey(ctx, l, b.y);
      else if (b.kind === 'titles') titleRow(ctx, b.list, b.y);
      else if (b.kind === 'feats') feats(ctx, l, b.y);
      else if (b.kind === 'bonds') bonds(ctx, l.bonds, b.y);
      else if (b.kind === 'partly') say(ctx, 'Some of their oldest days were before the Passport, so they are not here.', 828, b.y + 12, MIN, SOFT, PW, { font: SANS });
      else if (b.kind === 'head') say(ctx, b.text, PX, b.y + 18, 26, YELLOW, PW, { align: 'left', italic: true });
      else if (b.kind === 'marks') markRow(ctx, b.list, b.y);
      else if (b.kind === 'none') say(ctx, l.here ? 'No big moments yet. Go make one.' : 'A short stay. You still waved.', 828, b.y + 45, 34, SOFT, PW);
      // A memory with no match to hold up is only read, not pressed.
      else if (!V.kit.keep.can(b.m)) V.kit.keep.row(ctx, short(b.m), PX, b.y, PW, 76, false);
    }
  }
  // The other side: what they have done.
  function story(ctx, p) {
    panel(ctx, 392, 164, 872, 446, p.legacy && !p.legacy.here ? '#ffd23a' : null);
    if (telling()) return memories(ctx, p);
    const all = entries(p, S.tab);
    const n = pages();
    const page = all.slice((S.page % n) * PER[S.tab], ((S.page % n) + 1) * PER[S.tab]);
    if (!all.length) {
      const none = { stats: 'No matches yet. Give it time.', picks: 'No upgrades yet. Level 2 is the first.', marks: 'No big moments yet. Go make one.', cups: 'No trophies yet. The road is long.' };
      return wrap(ctx, none[S.tab], 828, 370, 34, SOFT, 700, 3);
    }
    if (S.tab === 'stats') {
      page.forEach((q, i) => {
        const x = 410 + (i % 3) * 284;
        const y = 210 + Math.floor(i / 3) * 86;
        box(ctx, x, y - 34, 268, 76, 'rgba(255,255,255,0.06)', null, 0, 10);
        say(ctx, q.n, x + 134, y - 8, 40, q.n ? '#ffffff' : SOFT, 250);
        say(ctx, q.name.toUpperCase(), x + 134, y + 25, MIN, SOFT, 254);
      });
      return;
    }
    // A trophy with a match to hold up is a button, and draws itself.
    const at = (S.page % n) * PER[S.tab];
    page.forEach((q, i) => {
      if (S.tab !== 'cups' || at + i >= p.cups.length || !wonIn(q.name)) entry(ctx, q, 174 + i * 84);
    });
  }
  function profileBg(ctx) {
    const p = S.extra.profile;
    backdrop(ctx);
    title(ctx, S.flip ? 'THE STORY SO FAR' : 'PLAYER CARD', 700);
    const all = squad();
    const at = all.findIndex((c) => c.key === p.card.key);
    if (at >= 0) say(ctx, at + 1 + ' / ' + all.length, 1264, 44, 28, SOFT, 200, { align: 'right' });
    else if (p.legacy && !p.legacy.here) say(ctx, '💛 USED TO PLAY FOR YOU', 1264, 44, 32, '#ffd23a', 380, { align: 'right', italic: true });
    if (S.flip) return story(ctx, p);
    ratings(ctx, p.card);
    abilities(ctx, p.card);
  }

  // ---------------------------------------------------------------- train
  const optionBoxes = (n) => {
    const cols = n > 3 ? 2 : 1;
    const rows = Math.ceil(n / cols);
    const h = Math.min(150, Math.floor((456 - (rows - 1) * 14) / rows));
    const w = cols === 2 ? 455 : 924;
    const top = 150 + Math.floor((456 - rows * h - (rows - 1) * 14) / 2);
    return Array.from({ length: n }, (_, i) => [340 + (i % cols) * (w + 14), top + Math.floor(i / cols) * (h + 14), w, h]);
  };
  function option(ctx, o, b, hot) {
    const { x, y, w, h } = b;
    const on = S.sel === o.id;
    const ink = on ? '#111111' : '#ffffff';
    ctx.save();
    box(ctx, x + 4, y + 5, w, h, 'rgba(0,0,0,0.5)');
    if (o.off) ctx.globalAlpha = 0.45;
    box(ctx, x, y, w, h, on ? YELLOW : hot ? '#2e2a52' : '#1c1a32', hot || on ? (on ? '#ffffff' : YELLOW) : 'rgba(255,255,255,0.28)', hot || on ? 6 : 3);
    const nums = o.was !== null && o.was !== undefined;
    const change = o.off && nums ? 'MAX' : nums ? o.was + ' → ' + o.now : '';
    const good = on ? '#111111' : o.off ? YELLOW : GREEN;
    const wide = w > 600;
    FS.Render.emoji(ctx, o.icon, x + 46, y + (wide ? h / 2 : 34), wide ? 52 : 34);
    if (wide) {
      const tx = x + 92;
      const tw = w - 108 - (change ? 260 : 0);
      const rows = o.text ? lines(ctx, o.text, 24, tw, h > 120 ? 3 : 2).out.length : 0;
      const top = y + h / 2 - (36 + rows * 29) / 2 + 16;
      say(ctx, o.name, tx, top, 36, ink, tw, { align: 'left', italic: true });
      if (o.text) wrap(ctx, o.text, tx, top + 34, 24, ink, tw, h > 120 ? 3 : 2, { align: 'left' });
      if (change) say(ctx, change, x + w - 24, y + h / 2 + 2, 56, good, 250, { align: 'right' });
    } else {
      say(ctx, o.name, x + 82, y + 32, 32, ink, w - 96, { align: 'left', italic: true });
      let ty = y + 62;
      if (change) {
        say(ctx, change, x + w / 2, y + 72, 44, good, w - 30);
        ty = y + 110;
      }
      if (o.text) wrap(ctx, o.text, x + w / 2, ty, MIN, ink, w - 24, change ? (h >= 146 ? 2 : 1) : 3);
    }
    ctx.restore();
  }
  function trainItems() {
    const c = S.extra.choice;
    const out = [item('back', 16, 628, 300, 80, 'LATER', () => send({ a: 'later' }), { size: 34, first: !c })];
    if (!c) return out;
    const boxes = optionBoxes(c.options.length);
    c.options.forEach((o, i) => {
      const b = boxes[i];
      const pick = () => {
        S.sel = o.id;
        moved('lock');
      };
      out.push(item('opt:' + o.id, b[0], b[1], b[2], b[3], o.name, pick, { off: !!o.off, first: !S.sel && i === c.options.findIndex((q) => !q.off), draw: (ctx, it, hot) => option(ctx, o, it, hot) }));
    });
    const sel = c.options.find((o) => o.id === S.sel);
    out.push(main('lock', 884, 628, 380, 80, sel ? 'LOCK IT IN ▶' : 'PICK ONE', () => send({ a: 'train', key: S.extra.key, id: S.sel }), { off: !sel, first: !!sel }));
    return out;
  }
  function trainBg(ctx) {
    const c = S.extra.choice;
    const card = S.extra.card;
    const master = !!c && c.kind === 'mastery';
    backdrop(ctx, master ? YELLOW : GREEN);
    rays(ctx, 802, 370, 760, master ? 'rgba(255,210,58,0.13)' : 'rgba(109,252,154,0.07)', S.t);
    // Somebody who has just got a new rank is shown with it, until there is a choice to look at.
    if (S.sel || !S.extra.grown || !V.drawGrown(ctx, S.t, S.extra.grown)) C.front(ctx, card, 16, 24, 304, 576, { kit: mine(), hot: true, stats: true, tip: true, quiet: true, edge: master ? YELLOW : GREEN, t: S.t });
    if (!c) return wrap(ctx, 'Nothing to train right now. Play another match.', 802, 340, 34, '#ffffff', 700, 3);
    // Pops in.
    const pop = 1 + Math.max(0, 1 - S.t / 0.4) * 0.35;
    ctx.save();
    ctx.translate(802, 56);
    ctx.scale(pop, pop);
    shout(ctx, master ? 'MASTERY! LEVEL ' + c.level : 'LEVEL ' + c.level + '!', 0, 0, 68, 700);
    ctx.restore();
    say(ctx, c.title, 802, 118, 30, master ? YELLOW : '#ffffff', 900);
    const sel = c.options.find((o) => o.id === S.sel);
    const free = !!card.rookie;
    const more = c.left > 0 ? c.left + (c.left > 1 ? ' more choices' : ' more choice') + ' after this' : '';
    say(ctx, sel ? sel.name + (free ? ': sure? You can retrain later.' : ': sure? It is for good.') : more || (free ? 'Tap one. You can retrain later, for free.' : 'Tap one. It is for good.'), 600, 668, 26, sel ? YELLOW : SOFT, 520, { font: SANS });
    if (master) confetti(ctx, S.t);
  }

  // ---------------------------------------------------------------- how your captain behaves
  // The same picker as in the creator: js/personapick.js. Kept as soon as it is pressed.
  const VOICE = { x: 392, y: 92, w: 852, h: 530 };
  const voiceAt = () => ({ voice: S.extra.voice || null, cel: S.extra.cel || null, look: S.extra.card.star.look, kit: mine(), name: S.extra.card.n, t: S.t, focus: S.focus });
  function voiceItems() {
    const set = (patch) => send({ a: 'behave', patch });
    return [backItem()].concat(FS.PersonaPick.items(VOICE, voiceAt(), set).map((b) => item(b.id, b.x, b.y, b.w, b.h, b.label, b.act, b)), main('done', 984, 632, 260, 76, 'DONE ▶', () => send({ a: 'back' })));
  }
  function voiceBg(ctx) {
    backdrop(ctx);
    title(ctx, 'HOW YOUR CAPTAIN BEHAVES', 860);
    C.front(ctx, S.extra.card, 16, 92, 360, 524, { kit: mine(), t: S.t });
    FS.PersonaPick.draw(ctx, VOICE, voiceAt());
    say(ctx, 'Only looks and words. He plays just the same.', 670, 670, 22, SOFT, 580, { font: SANS });
  }

  SCREENS.profile = { items: profileItems, bg: profileBg, over: (ctx) => V.kit.keep.over(ctx), fresh: arrive, back: () => (S.sel === 'retrain' ? cancel() : send({ a: 'back' })) };
  SCREENS.voice = { items: voiceItems, bg: voiceBg };
  // Back first drops what was picked, then leaves it waiting.
  SCREENS.train = { items: trainItems, bg: trainBg, back: () => (S.sel ? cancel() : send({ a: 'later' })) };
})();
