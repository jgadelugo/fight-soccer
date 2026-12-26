'use strict';
// Fight Soccer — Rookie careers: the Power Album (SCREENS.powerAlbum). The 22
// stars, one star's five cards, and one card up close with its story.
// docs/legends/powers-interface.md
(function () {
  const FS = window.FS;
  const C = FS.CareerCards;
  const V = FS.CareerView;
  const { S, SCREENS, item, backItem, send, moved, mine, backdrop, title } = V.kit;
  const { SANS, LOUD, MIN, YELLOW, GREEN, SOFT, POS, box, panel, say, lines, wrap, bar, person, shape } = C;
  const GOLD = '#ffd23a';

  const album = () => S.extra.powers || null;
  const art = () => FS.PowerArt;
  const got = (e) => e.state === 'got' || e.state === 'foil';
  // Which star's page is open, and which of its cards is held up.
  let star = null;
  let held = null;
  const page = () => (star && album() ? album().stars.find((s) => s.id === star) : null);
  function fresh() {
    if (S.t === 0) star = held = null;
  }
  const seenAll = () => FS.Road && FS.Road.powerSeen && FS.Road.powerSeen();

  // One sign for each way a card can stand, told apart by shape.
  function pip(ctx, x, y, state) {
    if (state === 'foil') return shape(ctx, x, y, 12, 5, GOLD);
    ctx.beginPath();
    ctx.arc(x, y, 8, 0, FS.TAU);
    ctx.fillStyle = state === 'got' ? GREEN : '#0c0a1a';
    ctx.fill();
    ctx.strokeStyle = state === 'got' ? '#111111' : state === 'seen' ? '#ffffff' : 'rgba(255,255,255,0.45)';
    ctx.lineWidth = state === 'hidden' ? 1.5 : 2.5;
    ctx.stroke();
    if (state !== 'seen') return;
    ctx.beginPath();
    ctx.arc(x, y, 3, 0, FS.TAU);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
  }

  // ---------------------------------------------------------------- the 22
  const tileBox = (i) => [16 + (i % 6) * 209, 90 + Math.floor(i / 6) * 132, 203, 124];
  function tile(ctx, s, b, hot) {
    const { x, y, w, h } = b;
    box(ctx, x + 4, y + 5, w, h, 'rgba(0,0,0,0.5)');
    box(ctx, x, y, w, h, hot ? '#2e2a52' : s.got ? '#1c1a32' : '#100f1f', hot ? YELLOW : s.mastered ? GOLD : 'rgba(255,255,255,0.22)', hot ? 5 : s.mastered ? 4 : 2, 12);
    say(ctx, s.n.toUpperCase(), x + w / 2, y + 20, 24, '#ffffff', w - 16, { italic: true });
    const who = FS.STARS.find((q) => q.id === s.id);
    if (who) person(ctx, { star: who, pos: who.pos, num: who.num }, x + 36, y + h - 8, 0.82, mine(), s.mastered ? 'cheer' : 'idle', art().silent() ? 0 : S.t + who.num);
    const mid = x + 133;
    say(ctx, s.got + ' / 5', mid, y + 50, 28, s.got ? YELLOW : SOFT, 120);
    s.entries.forEach((e, i) => pip(ctx, mid - 48 + i * 24, y + 80, e.state));
    const news = s.entries.some((e) => e.fresh);
    if (news || s.mastered) say(ctx, news ? '● NEW' : '★ MASTERED', mid, y + 107, MIN, news ? GREEN : GOLD, 128);
  }
  function key(ctx) {
    const [x, y] = tileBox(22);
    panel(ctx, x, y, 412, 124);
    [['foil', 'FOIL: it worked'], ['got', 'GOT IT'], ['seen', 'SEEN, not yours'], ['hidden', 'NOT FOUND']].forEach(([state, word], i) => {
      const cx = x + 28 + (i % 2) * 204;
      const cy = y + 40 + Math.floor(i / 2) * 46;
      pip(ctx, cx, cy, state);
      say(ctx, word, cx + 20, cy, MIN, '#ffffff', 156, { align: 'left' });
    });
  }
  function overviewBg(ctx, a) {
    title(ctx, 'POWER ALBUM', 360);
    say(ctx, a.got + ' / ' + a.of, 660, 44, 52, YELLOW, 200, { italic: true });
    say(ctx, '★ ' + a.mastered + ' / ' + a.masters + ' MASTERED', 900, 44, 28, GOLD, 250);
    say(ctx, 'Moves you found.', 1264, 30, 22, '#ffffff', 220, { align: 'right', font: SANS });
    say(ctx, 'Yours for good.', 1264, 58, 22, SOFT, 220, { align: 'right', font: SANS });
    key(ctx);
    say(ctx, a.foils ? '✨ ' + a.foils + (a.foils === 1 ? ' FOIL CARD' : ' FOIL CARDS') : 'Tap a star to see the cards.', 640, 646, 28, a.foils ? GOLD : '#ffffff', 700);
    bar(ctx, 240, 672, 800, 20, a.of ? a.got / a.of : 0, YELLOW);
  }

  // ---------------------------------------------------------------- one card
  const KIND = (e) => (e.kind === 'evo' ? 'UPGRADE · LEVEL 5' : e.kind === 'legend' ? 'LEGEND · LEVEL 10' : e.slot === 1 ? 'FIRST MOVE' : 'MOVE · LEVEL ' + e.slot);
  const BADGE = { hidden: ['❔ NOT FOUND', '#2c2a46', '#ffffff'], seen: ['👁 SEEN', '#3d3670', '#ffffff'], got: ['✓ GOT IT', '#1f7a4c', '#ffffff'], foil: ['✨ FOIL', GOLD, '#111111'] };
  function picture(ctx, s, e, x, y, w, h) {
    if (e.state === 'hidden') return art().mystery(ctx, x, y, w, h);
    const who = FS.STARS.find((q) => q.id === s.id);
    art().draw(ctx, e.id, x, y, w, h, S.t, who);
    if (e.state === 'seen') art().dull(ctx, x, y, w, h);
    if (e.state === 'foil') art().shine(ctx, x, y, w, h, S.t);
  }
  function badge(ctx, e, x, y, w) {
    const [word, fill, ink] = BADGE[e.state];
    box(ctx, x - w / 2, y - 19, w, 38, fill, e.state === 'foil' ? '#ffffff' : null, 2, 9);
    say(ctx, word, x, y + 1, 24, ink, w - 16);
  }
  const cardBox = (i) => [16 + i * 251, 88, 244, 524];
  function smallCard(ctx, s, e, b, hot) {
    const { x, y, w, h } = b;
    box(ctx, x + 4, y + 5, w, h, 'rgba(0,0,0,0.5)');
    box(ctx, x, y, w, h, hot ? '#2e2a52' : e.state === 'hidden' ? '#100f1f' : '#1c1a32', hot ? YELLOW : e.state === 'foil' ? GOLD : 'rgba(255,255,255,0.22)', hot ? 6 : e.state === 'foil' ? 4 : 2);
    say(ctx, KIND(e), x + w / 2, y + 24, 22, e.kind === 'legend' ? GOLD : '#ffffff', w - 16);
    picture(ctx, s, e, x + 8, y + 46, w - 16, 126);
    if (e.fresh) {
      box(ctx, x + 12, y + 50, 62, 30, GREEN, '#111111', 2, 7);
      say(ctx, 'NEW', x + 43, y + 66, MIN, '#111111', 56);
    }
    badge(ctx, e, x + w / 2, y + 198, w - 40);
    const name = e.state === 'hidden' || !e.name ? '???' : e.name;
    const l = lines(ctx, name, 30, w - 20, 2, { font: LOUD });
    l.out.forEach((row, i) => say(ctx, row, x + w / 2, y + 242 + i * 34, l.size, e.state === 'hidden' ? SOFT : '#ffffff', w - 20, { italic: true }));
    const text = e.state === 'hidden' ? e.clue : e.tip;
    wrap(ctx, text || '', x + w / 2, y + 328, 22, e.state === 'hidden' ? '#ffffff' : SOFT, w - 24, 7);
  }

  // ---------------------------------------------------------------- the story
  function place(ch) {
    const Ch = FS.CareerChapters;
    const c = ch && Ch && Ch.get(ch);
    return c ? Ch.info(c).place : '';
  }
  function where(at) {
    if (!at) return '';
    return [place(at.ch), at.foe ? 'against ' + at.foe : ''].filter(Boolean).join(', ');
  }
  const times = (n, one, many) => n + ' ' + (n === 1 ? one : many || one + 's');
  // Only what is known.
  function story(e) {
    const out = [];
    const s = e.story || {};
    [['got', '🏅 Got it: '], ['first', '⚽ First used: '], ['foil', '✨ It worked: ']].forEach(([k, head]) => {
      const w = where(s[k]);
      if (w) out.push(head + w);
    });
    const f = e.facts || {};
    const did = [];
    if (f.uses) did.push('Used ' + times(f.uses, 'time'));
    if (f.goals) did.push(times(f.goals, 'goal'));
    if (f.assists) did.push(times(f.assists, 'assist'));
    if (f.saves) did.push(times(f.saves, 'save'));
    if (f.wins) did.push(times(f.wins, 'ball won', 'balls won'));
    if (did.length) out.push(did.join(' · '));
    return out;
  }
  const ROWS = [['WHAT', 'tip'], ['WHEN', 'act'], ['WARNING', 'warn'], ['WEAK SPOT', 'weak'], ['BEAT IT BY', 'beat']];
  function closeBg(ctx, s, e) {
    title(ctx, s.n.toUpperCase() + ' · CARD ' + (held + 1) + ' OF 5', 700);
    box(ctx, 12, 86, 548, 304, '#100f1f', e.state === 'foil' ? GOLD : 'rgba(255,255,255,0.25)', e.state === 'foil' ? 6 : 2, 8);
    picture(ctx, s, e, 16, 90, 540, 296);
    badge(ctx, e, 286, 416, 260);
    panel(ctx, 576, 86, 688, 526, e.state === 'foil' ? GOLD : null);
    const hidden = e.state === 'hidden';
    say(ctx, hidden || !e.name ? '???' : e.name, 920, 126, 46, '#ffffff', 650, { italic: true });
    say(ctx, KIND(e), 920, 170, 24, e.kind === 'legend' ? GOLD : SOFT, 650);
    if (hidden) {
      say(ctx, 'A CLUE', 920, 250, 26, YELLOW, 400);
      wrap(ctx, e.clue || '', 920, 300, 34, '#ffffff', 620, 5);
      wrap(ctx, 'See it in a career match to find out what it is.', 920, 540, 22, SOFT, 620, 2);
      return;
    }
    let y = 222;
    for (const [head, k] of ROWS) {
      if (!e[k]) continue;
      say(ctx, head, 596, y, MIN, GREEN, 124, { align: 'left' });
      wrap(ctx, e[k], 728, y, 22, '#ffffff', 520, 2, { align: 'left' });
      y += 72;
    }
    const told = story(e);
    if (!told.length) return;
    panel(ctx, 16, 444, 540, 168);
    say(ctx, 'ITS STORY', 286, 464, 22, YELLOW, 500);
    told.slice(0, 4).forEach((q, i) => say(ctx, q, 32, 496 + i * 31, 22, '#ffffff', 508, { align: 'left', font: SANS }));
  }

  // ---------------------------------------------------------------- the screen
  function pickStar(id) {
    return () => {
      star = id;
      held = null;
      moved('card:0', 'card');
    };
  }
  function turnStar(d) {
    const all = album().stars;
    const at = all.findIndex((s) => s.id === star);
    star = all[(at + d + all.length) % all.length].id;
    moved(d < 0 ? 'prevstar' : 'nextstar', 'menu');
  }
  function turnCard(d) {
    held = (held + d + 5) % 5;
    moved(d < 0 ? 'prevcard' : 'nextcard', 'menu');
  }
  function items() {
    const a = album();
    const out = [backItem()];
    if (!a) return out;
    const s = page();
    if (!s) {
      a.stars.forEach((q, i) => {
        const b = tileBox(i);
        out.push(item('star:' + q.id, b[0], b[1], b[2], b[3], q.n, pickStar(q.id), { first: i === 0, draw: (ctx, it, hot) => tile(ctx, q, it, hot) }));
      });
      return out;
    }
    if (held !== null) {
      out.push(item('prevcard', 16, 628, 270, 80, '◀ PREV CARD', () => turnCard(-1), { size: 30 }));
      out.push(item('nextcard', 994, 628, 270, 80, 'NEXT CARD ▶', () => turnCard(1), { size: 30, first: true }));
      return out;
    }
    s.entries.forEach((e, i) => {
      const b = cardBox(i);
      const up = () => {
        held = i;
        moved('nextcard', 'flip');
      };
      out.push(item('card:' + i, b[0], b[1], b[2], b[3], e.name || '???', up, { first: i === 0, draw: (ctx, it, hot) => smallCard(ctx, s, e, it, hot) }));
    });
    out.push(item('prevstar', 16, 628, 270, 80, '◀ PREV STAR', () => turnStar(-1), { size: 30 }));
    out.push(item('nextstar', 994, 628, 270, 80, 'NEXT STAR ▶', () => turnStar(1), { size: 30 }));
    return out;
  }
  function bg(ctx) {
    const a = album();
    backdrop(ctx, '#c79bff');
    if (!a) return say(ctx, 'No moves yet.', 640, 360, 40, SOFT, 900);
    const s = page();
    if (!s) return overviewBg(ctx, a);
    if (held !== null) return closeBg(ctx, s, s.entries[held]);
    title(ctx, s.n.toUpperCase(), 500);
    say(ctx, s.got + ' / 5', 800, 44, 46, YELLOW, 160, { italic: true });
    const pos = POS[s.pos];
    say(ctx, s.mastered ? '★ MASTERED' : pos ? pos[0] : '', 1264, 44, 30, s.mastered ? GOLD : pos ? pos[1] : SOFT, 280, { align: 'right' });
    say(ctx, 'Tap a card for its story.', 640, 668, 26, SOFT, 640, { font: SANS });
  }
  // Back: the card, then the star's page, then out of the album.
  function back() {
    if (held !== null) {
      const at = held;
      held = null;
      return moved('card:' + at, 'back');
    }
    if (star) {
      const id = star;
      star = null;
      seenAll();
      return moved('star:' + id, 'back');
    }
    seenAll();
    send({ a: 'back' });
  }
  SCREENS.powerAlbum = { items, bg, fresh, back };
})();
