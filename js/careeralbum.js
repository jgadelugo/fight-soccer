'use strict';
// Fight Soccer — Road to Legend: draws the album and the scouting board. docs/legends/career-interface.md
// js/careerview.js hands over what its screens are made of and gets two more back.
(function () {
  const FS = window.FS;
  FS.CareerAlbum = {};

  FS.CareerAlbum.screens = function (K) {
    const C = FS.CareerCards;
    const { SANS, MIN, YELLOW, GREEN, RED, PINK, SOFT, POS, box, panel, say, wrap, shout, bar, person, special } = C;
    const { S, item, main, backItem, send, moved, cancel, mine, rays, backdrop, dim, title } = K;
    const CYAN = '#19e6ff';
    const more = (x, n) => item('more', x, 628, 230, 80, 'MORE ' + ((S.page % n) + 1) + '/' + n + ' ▶', () => ((S.page = (S.page + 1) % n), moved('more', 'menu')));
    const slice = (list, per) => {
      const n = Math.max(1, Math.ceil(list.length / per));
      return { n, on: list.slice((S.page % n) * per, ((S.page % n) + 1) * per) };
    };

    // ---------------------------------------------------------------- the album
    // Signed in one career, two, four, seven: the frame gets better and never worse.
    const FRAMES = [null, { name: 'BRONZE', color: '#d98a4b' }, { name: 'SILVER', color: '#dfe6f2' }, { name: 'GOLD', color: '#ffd23a' }];
    const CARDS = 8; // on one page
    const album = () => S.extra.album || { got: 0, of: 0, stars: [], rewards: [], next: null, cups: [], careers: 0 };
    const groups = () => Object.keys(C.RARITY).filter((r) => album().stars.some((s) => s.rarity === r));
    const newOnes = () => (S.vm && S.vm.album && S.vm.album.fresh) || [];
    function group() {
      if (S.group) return S.group;
      const fresh = album().stars.find((s) => newOnes().includes(s.id));
      return fresh ? fresh.rarity : groups()[0];
    }
    const prizes = () => album().rewards.map((r) => ({ icon: r.icon, name: r.name, text: r.text, tag: r.got ? '✓ YOURS' : 'AT ' + r.at, got: r.got }))
      .concat(album().cups.map((c) => ({ icon: c.icon, name: c.name, text: 'A championship', tag: 'WON ×' + c.times, got: true })));

    function starTile(ctx, s, b, hot) {
      const { x, y, w, h } = b;
      const r = C.RARITY[s.rarity];
      box(ctx, x + 4, y + 5, w, h, 'rgba(0,0,0,0.5)');
      box(ctx, x, y, w, h, s.got ? (hot ? '#2e2a52' : '#1c1a32') : hot ? '#211f38' : '#100f1f');
      const tx = x + 138 + (w - 148) / 2;
      const tw = w - 150;
      if (s.got) {
        const f = FRAMES[s.frame];
        say(ctx, s.card.n.toUpperCase(), x + w / 2, y + 30, 30, '#ffffff', w - 70, { italic: true });
        person(ctx, s.card, x + 70, y + h - 16, 1.55, mine(), hot ? 'cheer' : 'idle', S.t + s.card.num);
        say(ctx, s.card.ovr, tx, y + 78, 46, '#ffffff', tw);
        say(ctx, POS[s.card.pos][0], tx, y + 114, MIN, POS[s.card.pos][1], tw);
        say(ctx, 'SIGNED ×' + s.times, tx, y + 144, MIN, SOFT, tw);
        if (f) {
          box(ctx, tx - 64, y + h - 50, 128, 34, f.color, '#111111', 2, 8);
          say(ctx, f.name, tx, y + h - 32, 22, '#111111', 120);
          box(ctx, x + 8, y + 8, w - 16, h - 16, null, f.color, 4, 10);
        }
        if (newOnes().includes(s.id)) {
          box(ctx, x + 14, y + 48, 66, 32, GREEN, '#111111', 2, 8);
          say(ctx, 'NEW', x + 47, y + 65, MIN, '#111111', 60);
        }
      } else {
        C.silhouette(ctx, s.card, x + 70, y + h - 16, 1.55);
        say(ctx, '?', x + 70, y + h - 82, 54, '#ffffff', 60, { italic: true });
        say(ctx, '???', x + w / 2, y + 30, 30, SOFT, w - 70, { italic: true });
        wrap(ctx, s.clue, tx - 2, y + 84, MIN, '#ffffff', tw - 10, 5);
      }
      C.frame(ctx, r, x, y, w, h);
      if (hot) box(ctx, x, y, w, h, null, YELLOW, 6);
    }
    const starBox = (i) => [20 + (i % 4) * 314, 164 + Math.floor(i / 4) * 228, 298, 216];

    // Rookie careers have a second album, of special moves.
    const powers = () => (S.vm && S.vm.powers) || null;
    function powerButton(ctx, b, hot) {
      const q = powers();
      const fresh = Array.isArray(q.fresh) ? q.fresh.length : q.fresh || 0;
      box(ctx, b.x + 4, b.y + 5, b.w, b.h, 'rgba(0,0,0,0.5)');
      box(ctx, b.x, b.y, b.w, b.h, '#3d3670', hot ? YELLOW : '#111111', 4);
      say(ctx, '⚡ POWER ALBUM', b.x + b.w / 2, b.y + 28, 28, '#ffffff', b.w - 18, { italic: true });
      say(ctx, q.got + ' / ' + q.of + (fresh ? '  ·  ' + fresh + ' NEW' : ''), b.x + b.w / 2, b.y + 58, 22, fresh ? GREEN : YELLOW, b.w - 18);
    }
    function albumItems() {
      if (S.pick === 'look') return [main('no', 870, 578, 300, 80, 'CLOSE', cancel, { size: 34 })];
      const at = group();
      const out = [backItem()];
      const tabs = groups().concat('prizes');
      const w = Math.floor((1248 - (tabs.length - 1) * 8) / tabs.length);
      tabs.forEach((id, i) => {
        const on = at === id;
        const r = C.RARITY[id];
        const mineIn = album().stars.filter((s) => s.rarity === id);
        const draw = (ctx, b, hot) => {
          box(ctx, b.x, b.y, b.w, b.h, on ? '#4a3d10' : '#2c2a46', hot ? YELLOW : r ? r.color : '#ffffff', on || hot ? 6 : 2);
          say(ctx, r ? r.name : '🏆 PRIZES', b.x + b.w / 2, b.y + (r ? 22 : 34), r ? 28 : 30, r ? r.color : '#ffffff', b.w - 14, { italic: true });
          if (r) say(ctx, mineIn.filter((s) => s.got).length + ' / ' + mineIn.length, b.x + b.w / 2, b.y + 49, 22, '#ffffff', b.w - 14);
        };
        const pick = () => {
          S.group = id;
          S.page = 0;
          moved('group:' + id, 'menu');
        };
        out.push(item('group:' + id, 16 + i * (w + 8), 84, w, 68, r ? r.name : 'PRIZES', pick, { draw, first: on }));
      });
      let pages;
      if (at === 'prizes') pages = slice(prizes(), 10);
      else {
        pages = slice(album().stars.filter((s) => s.rarity === at), CARDS);
        pages.on.forEach((s, i) => {
          const b = starBox(i);
          out.push(item('star:' + s.id, b[0], b[1], b[2], b[3], s.got ? s.card.n : '???', () => send({ a: 'card', id: s.id }), { draw: (ctx, it, hot) => starTile(ctx, s, it, hot) }));
        });
      }
      out.push(item('scouting', 16, 628, 240, 80, '🎯 SCOUTING', () => send({ a: 'go', to: 'scouting' }), { size: 30 }));
      if (pages.n > 1) out.push(more(1034, pages.n));
      if (powers()) out.push(item('powers', 268, 628, 250, 80, 'POWER ALBUM', () => FS.Road && FS.Road.openPowerAlbum && FS.Road.openPowerAlbum(), { draw: powerButton }));
      return out;
    }
    function albumBg(ctx) {
      const a = album();
      backdrop(ctx, '#c79bff');
      title(ctx, 'THE ALBUM', 340);
      say(ctx, a.got + ' / ' + a.of, 610, 44, 52, YELLOW, 190, { italic: true });
      say(ctx, 'Everyone you ever signed. It is yours for good,', 1264, 30, 24, '#ffffff', 540, { align: 'right', font: SANS });
      say(ctx, 'in every career. Your crew is only this one.', 1264, 60, 24, SOFT, 540, { align: 'right', font: SANS });
      const next = a.next;
      // The prize bar makes room for the POWER ALBUM button.
      const from = powers() ? 536 : 280;
      say(ctx, next ? 'NEXT PRIZE AT ' + next.at + ':  ' + next.icon + ' ' + next.name : 'EVERY PRIZE IS YOURS', (from + 1010) / 2, 646, 28, next ? '#ffffff' : GREEN, 1010 - from + 10);
      bar(ctx, from, 672, 1010 - from, 20, next ? a.got / next.at : 1, next ? YELLOW : GREEN);
      if (group() !== 'prizes') return;
      panel(ctx, 16, 164, 1248, 448);
      const page = slice(prizes(), 10).on;
      if (!page.length) return say(ctx, 'No prizes yet.', 640, 380, 34, SOFT, 800);
      page.forEach((p, i) => {
        const x = 28 + (i % 2) * 616;
        const y = 176 + Math.floor(i / 2) * 86;
        box(ctx, x, y, 604, 78, p.got ? 'rgba(109,252,154,0.14)' : 'rgba(255,255,255,0.05)', p.got ? GREEN : null, 2, 10);
        FS.Render.emoji(ctx, p.icon, x + 38, y + 40, 40);
        say(ctx, p.name, x + 74, y + 26, 28, '#ffffff', 370, { align: 'left' });
        say(ctx, p.text, x + 74, y + 57, MIN, SOFT, 520, { align: 'left', font: SANS });
        say(ctx, p.tag, x + 590, y + 26, 22, p.got ? GREEN : YELLOW, 130, { align: 'right' });
      });
    }
    // One star held up close.
    function albumOver(ctx) {
      const l = S.extra.look;
      const c = l.card;
      const entry = album().stars.find((s) => s.id === c.id);
      const r = C.RARITY[c.rarity || (entry && entry.rarity)] || C.RARITY.common;
      dim(ctx, 0.92);
      rays(ctx, 330, 360, 520, 'rgba(255,230,0,0.09)', S.t);
      if (l.got) C.front(ctx, c, 140, 50, 380, 620, { kit: mine(), stats: true, tip: true, quiet: true, hot: true, t: S.t });
      else {
        box(ctx, 140, 50, 380, 620, '#100f1f');
        C.silhouette(ctx, c, 330, 520, 3.6);
        say(ctx, '?', 330, 330, 120, '#ffffff', 120, { italic: true });
        say(ctx, '???', 330, 600, 50, SOFT, 300, { italic: true });
        C.frame(ctx, r, 140, 50, 380, 620);
      }
      shout(ctx, l.got ? c.n.toUpperCase() : 'NOT SIGNED YET', 890, 110, 64, 620);
      say(ctx, r.name, 890, 188, 40, r.color, 600, { italic: true });
      if (!l.got) return wrap(ctx, l.clue, 890, 290, 34, '#ffffff', 600, 4);
      const f = FRAMES[entry ? entry.frame : 0];
      say(ctx, 'SIGNED IN ' + l.times + (l.times > 1 ? ' CAREERS' : ' CAREER'), 890, 272, 34, '#ffffff', 600);
      say(ctx, f ? f.name + ' FRAME' : 'PLAIN FRAME', 890, 322, 30, f ? f.color : SOFT, 600);
      say(ctx, 'BEST LEVEL ' + l.best, 890, 388, 34, GREEN, 600);
      wrap(ctx, l.times >= 7 ? 'The best frame there is.' : 'Sign them again in another career for a better frame: bronze, silver, gold.', 890, 456, 26, SOFT, 560, 3);
    }

    // ---------------------------------------------------------------- the scouting board
    const TARGETS = 12; // on one page
    const STATE = { open: ['', SOFT], on: ['🎯 TARGET', CYAN], done: ['✓ SIGNED', GREEN], mine: ['IN CREW', GREEN], rival: ['RIVAL HAS', RED] };
    const missions = () => S.extra.missions || [];
    const viewing = () => missions().find((m) => m.star.id === S.viewing) || missions()[0] || null;
    const spot = (i) => [500 + (i % 3) * 256, 90 + Math.floor(i / 3) * 130, 244, 118];
    function target(ctx, m, b, hot) {
      const { x, y, w, h } = b;
      const c = m.star;
      const shown = viewing() === m;
      const [word, color] = STATE[m.state];
      box(ctx, x + 4, y + 5, w, h, 'rgba(0,0,0,0.5)');
      box(ctx, x, y, w, h, m.state === 'on' ? '#12343f' : hot || shown ? '#2e2a52' : '#1c1a32', hot ? YELLOW : shown ? '#ffffff' : m.state === 'on' ? CYAN : 'rgba(255,255,255,0.2)', hot || shown ? 5 : 2);
      person(ctx, c, x + 40, y + h - 10, 1.05, mine(), 'idle', S.t + c.num);
      say(ctx, c.n.toUpperCase(), x + 156, y + 30, 26, '#ffffff', w - 90, { italic: true });
      say(ctx, c.pos.toUpperCase() + ' ' + c.ovr, x + 156, y + 62, MIN, POS[c.pos][1], w - 90);
      if (word) say(ctx, word, x + 156, y + 94, MIN, color, w - 90);
      const r = C.RARITY[c.rarity];
      if (r && r.corner) C.shape(ctx, x + 16, y + 18, 10, r.corner, r.color);
    }
    function scoutingItems() {
      const out = [backItem()];
      const pages = slice(missions(), TARGETS);
      const m = viewing();
      pages.on.forEach((q, i) => {
        const b = spot(i);
        const pick = () => {
          S.viewing = q.star.id;
          moved('go', 'menu');
        };
        out.push(item('who:' + q.star.id, b[0], b[1], b[2], b[3], q.star.n, pick, { draw: (ctx, it, hot) => target(ctx, q, it, hot) }));
      });
      if (pages.n > 1) out.push(more(1034, pages.n));
      if (m) {
        const label = { open: '🎯 GO AFTER THEM', on: '▶ PLAY FOR THEM', done: '✓ SIGNED', mine: 'IN YOUR CREW', rival: 'WITH THE RIVAL' }[m.state];
        const can = m.state === 'open' || m.state === 'on';
        const act = () => send(m.state === 'on' ? { a: 'scout' } : { a: 'target', id: m.star.id });
        out.push(main('go', 16, 628, 468, 80, label, act, { off: !can, first: can, size: 34 }));
      }
      return out;
    }
    function scoutingBg(ctx) {
      backdrop(ctx, CYAN);
      title(ctx, 'SCOUTING', 290);
      const m = viewing();
      say(ctx, 'One target at a time. Win the match, do the deed, they sign.', 1264, 44, 24, '#ffffff', 750, { align: 'right', font: SANS });
      if (!m) return say(ctx, 'Nobody left to scout.', 640, 360, 40, SOFT, 900);
      const c = m.star;
      const r = C.RARITY[c.rarity];
      panel(ctx, 16, 90, 468, 524, CYAN);
      say(ctx, c.n.toUpperCase(), 250, 122, 36, '#ffffff', 440, { italic: true });
      person(ctx, c, 110, 286, 1.55, mine(), 'guard', S.t + c.num);
      say(ctx, c.ovr, 320, 178, 46, '#ffffff', 280);
      say(ctx, POS[c.pos][0], 320, 216, 22, POS[c.pos][1], 280);
      if (r) say(ctx, r.name, 320, 246, 24, r.color, 280);
      special(ctx, c, 320, 278, 22, YELLOW, 300);
      box(ctx, 30, 306, 440, 190, 'rgba(255,255,255,0.07)');
      say(ctx, m.title, 250, 332, 28, CYAN, 420, { italic: true });
      wrap(ctx, m.text, 250, 376, 30, '#ffffff', 420, 3);
      say(ctx, m.tries ? m.tries + (m.tries > 1 ? ' tries so far' : ' try so far') : 'Not tried yet', 250, 520, 24, SOFT, 420);
      if (m.state === 'rival') wrap(ctx, 'The rival has them. Win their shirt back: open RIVALRY.', 250, 558, 24, PINK, 430, 2);
      else if (m.state === 'done' || m.state === 'mine') say(ctx, 'Already one of yours.', 250, 566, 26, GREEN, 430, { font: SANS });
      else if (m.easy) wrap(ctx, 'EASY NOW: just win, and they sign.', 250, 558, 26, GREEN, 430, 2);
      else wrap(ctx, 'No luck needed. After 3 tries, just winning is enough.', 250, 558, 22, SOFT, 430, 2);
    }

    return {
      album: { items: albumItems, bg: albumBg, over: albumOver },
      scouting: { items: scoutingItems, bg: scoutingBg },
    };
  };
})();
