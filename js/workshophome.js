'use strict';
// Fight Soccer — the Road to Legend panel at the top of the Legends screen.
//   W.roadInfo(preview)            what there is to say, from FS.Road.preview(). Never throws
//   W.roadPanel(ctx, b, info, t)   draws it in the box b. The whole box is one button
// Nothing is read or written here. An old or odd save must not break the screen.
(function () {
  const FS = window.FS;
  const W = FS.Workshop;
  const SANS = 'Arial, "Helvetica Neue", sans-serif';
  const YELLOW = '#ffe600';
  const SOFT = 'rgba(255,255,255,0.8)';

  const obj = (o) => (o && typeof o === 'object' ? o : {});
  const num = (v) => (Number.isFinite(v) && v > 0 ? Math.floor(v) : 0);
  const str = (v) => (typeof v === 'string' ? v : '');
  const up = (v) => str(v).toUpperCase();

  W.roadInfo = function (preview) {
    const p = obj(preview);
    const state = p.state === 'ok' && p.vm && typeof p.vm === 'object' ? 'ok' : p.state === 'broken' || p.state === 'ok' ? 'broken' : 'none';
    if (state !== 'ok') return { state, button: state === 'broken' ? '▶  OPEN THE ROAD' : '▶  START YOUR ROAD' };
    const v = p.vm;
    const ch = obj(v.chapter);
    const rival = obj(v.rival);
    const record = obj(rival.record);
    const stars = obj(ch.stars);
    const side = (card, origin) => ({ card: obj(card).star ? card : null, kit: obj(origin).kit || null, name: up(obj(card).n), crew: up(obj(origin).crew) });
    const chapters = (Array.isArray(v.chapters) ? v.chapters : []).map(obj);
    const open = chapters.find((q) => q.state === 'open');
    const cleared = !!ch.cleared || v.stage === 'cleared';
    const training = Array.isArray(v.training) ? v.training.length : 0;
    const packs = num(v.packs);
    const waiting = [];
    if (packs) waiting.push({ icon: '🎁', text: packs + (packs > 1 ? ' PACKS' : ' PACK') });
    if (training) waiting.push({ icon: '💪', text: training + ' TO TRAIN' });
    if (obj(v.rivalry).challenge) waiting.push({ icon: '🔥', text: 'RIVAL DARE' });
    if (open) waiting.push({ icon: '🗺️', text: 'NEW CITY' });
    const of = num(ch.of);
    return {
      state,
      button: '▶  CONTINUE',
      home: up(obj(v.origin).name),
      level: num(obj(obj(v.team).captain).level),
      you: side(obj(v.team).captain, v.origin),
      them: side(rival.captain, rival.origin),
      record: { w: num(record.w), l: num(record.l) },
      cleared,
      title: cleared
        ? (up(ch.place) || 'THE CHAPTER') + ' IS YOURS!'
        : [num(ch.n) ? 'CHAPTER ' + num(ch.n) : '', up(ch.place), up(ch.name)].filter(Boolean).join('  ·  '),
      done: Math.min(num(ch.done), of),
      of,
      stars: num(stars.max) ? { got: num(stars.got), max: num(stars.max) } : null,
      // "Next stop" says it all; otherwise a cleared chapter still has its old matches.
      news: str(p.news) === up(ch.place) + ' IS YOURS' ? 'PLAY ANY MATCH AGAIN' : str(p.news),
      waiting,
    };
  };

  // One line. It shrinks as far as `small`, then is squeezed.
  function fit(ctx, s, x, y, size, color, max, o) {
    o = Object.assign({ stroke: false }, o);
    const face = () => (ctx.font = (o.italic ? 'italic ' : '') + size + 'px ' + (o.font || FS.Render.FONT));
    face();
    let w = ctx.measureText(s).width;
    const small = Math.min(size, o.small || 24);
    if (w > max) {
      size = Math.max(small, Math.floor((size * max) / w));
      face();
      w = ctx.measureText(s).width;
    }
    ctx.save();
    ctx.translate(x, y);
    if (w > max) ctx.scale(max / w, 1);
    FS.Render.txt(ctx, s, 0, 0, size, color, o);
    ctx.restore();
  }
  W.fit = fit;

  function box(ctx, x, y, w, h, fill, stroke, lw, r) {
    FS.Render.rr(ctx, x, y, w, h, r);
    ctx.fillStyle = fill;
    ctx.fill();
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = lw;
      ctx.stroke();
    }
  }

  // Feet at x, y. flip: they look the other way.
  function captain(ctx, card, kit, x, y, sc, t, flip, pose) {
    if (!card) return FS.Render.emoji(ctx, '❓', x, y - 80, 90);
    ctx.save();
    ctx.translate(x, y);
    if (flip) ctx.scale(-1, 1);
    try {
      FS.CareerCards.person(ctx, card, 0, 0, sc, kit || FS.TEAMS[flip ? 1 : 0], pose, t);
    } catch (e) {
      // a look from an older game: the panel does without them
    }
    ctx.restore();
  }
  // Two people who have never been made: who you are before there is a career.
  const KID = { num: 7, pos: 'fwd', star: { skin: 1, hair: 'curls', hc: '#7a4a22', acc: 'none', ac: '#ffd60a' } };
  const FOE = { num: 9, pos: 'fwd', star: { skin: 2, hair: 'mohawk', hc: '#ff2bd6', acc: 'shades', ac: '#111111' } };

  function faceOff(ctx, b, info, t) {
    const ok = info.state === 'ok';
    const you = ok ? info.you : { card: KID, crew: 'YOU', name: '' };
    const them = ok ? info.them : { card: FOE, crew: 'YOUR RIVAL', name: '' };
    const x1 = b.x + 126;
    const x2 = b.x + 390;
    const feet = b.y + (ok ? 222 : 254);
    captain(ctx, you.card, you.kit, x1, feet, ok ? 1.75 : 2.05, t, false, 'idle');
    captain(ctx, them.card, them.kit, x2, feet, ok ? 1.75 : 2.05, t + 1.3, true, 'idle');
    fit(ctx, 'VS', b.x + 258, b.y + 140, 60, YELLOW, 70, { italic: true, stroke: '#111111' });
    fit(ctx, you.crew, x1, b.y + 30, 26, YELLOW, 236);
    fit(ctx, them.crew, x2, b.y + 30, 26, '#ff9a8a', 236);
    if (!ok) return;
    fit(ctx, you.name, x1, b.y + 246, 26, '#ffffff', 236);
    fit(ctx, them.name, x2, b.y + 246, 26, '#ffffff', 236);
    const r = info.record;
    const score = r.w + r.l ? 'YOU ' + r.w + '  –  ' + r.l + ' THEM' : 'FIRST MEETING';
    box(ctx, b.x + 128, b.y + 264, 260, 32, '#111111', 'rgba(255,255,255,0.3)', 2, 10);
    fit(ctx, score, b.x + 258, b.y + 281, 24, '#ffffff', 240);
  }

  // What is waiting, in little labels, centred on x.
  function labels(ctx, list, x, y, max) {
    ctx.font = '22px ' + FS.Render.FONT;
    const widths = list.map((q) => ctx.measureText(q.text).width + 54);
    const gap = 10;
    const all = widths.reduce((a, w) => a + w, gap * (list.length - 1));
    const k = Math.min(1, max / all);
    let at = x - (all * k) / 2;
    list.forEach((q, i) => {
      const w = widths[i] * k;
      box(ctx, at, y - 18, w, 36, '#2a1240', YELLOW, 2, 9);
      FS.Render.emoji(ctx, q.icon, at + 22, y + 1, 22);
      fit(ctx, q.text, at + 22 + (w - 22) / 2, y + 1, 22, '#ffffff', w - 48, { small: 22 });
      at += w + gap * k;
    });
  }

  function words(ctx, b, info) {
    const x = b.x + 868;
    const max = 680;
    fit(ctx, 'ROAD TO LEGEND', x + 4, b.y + 38, 50, '#5a0a26', max, { italic: true });
    fit(ctx, 'ROAD TO LEGEND', x, b.y + 34, 50, YELLOW, max, { italic: true, stroke: '#111111' });
    if (info.state === 'none') {
      fit(ctx, 'Pick a home. Build a crew. Beat your rival.', x, b.y + 94, 32, '#ffffff', max);
      fit(ctx, 'Your rival already thinks your socks are silly.', x, b.y + 138, 24, SOFT, max, { font: SANS });
      labels(ctx, [{ icon: '🏠', text: 'YOUR CITY' }, { icon: '👥', text: 'YOUR CREW' }, { icon: '🏆', text: 'YOUR STORY' }], x, b.y + 180, max);
      return;
    }
    if (info.state === 'broken') {
      fit(ctx, '⚠ YOUR SAVED CAREER COULD NOT BE READ', x, b.y + 100, 32, '#ff9a8a', max);
      fit(ctx, 'Open the road to see your choices.', x, b.y + 150, 26, '#ffffff', max, { font: SANS });
      fit(ctx, 'Just looking changes nothing.', x, b.y + 186, 24, SOFT, max, { font: SANS });
      return;
    }
    fit(ctx, info.cleared ? '🏆 ' + info.title : info.title, x, b.y + 78, info.cleared ? 32 : 26, '#ffffff', max);
    if (info.of) {
      const wide = info.stars ? 300 : 440;
      const left = x - (wide + 170 + (info.stars ? 170 : 0)) / 2;
      const y = b.y + 112;
      box(ctx, left, y - 8, wide, 16, '#2a0815', 'rgba(255,255,255,0.5)', 2, 8);
      const k = info.done / info.of;
      if (k > 0) box(ctx, left, y - 8, Math.max(16, wide * k), 16, info.cleared ? '#6dfc9a' : YELLOW, null, 0, 8);
      fit(ctx, info.done + ' OF ' + info.of + ' DONE', left + wide + 14, y + 1, 24, '#ffffff', 156, { align: 'left' });
      if (info.stars) fit(ctx, '⭐ ' + info.stars.got + ' / ' + info.stars.max, left + wide + 184, y + 1, 24, YELLOW, 156, { align: 'left' });
    }
    fit(ctx, info.news, x, b.y + 146, 30, YELLOW, max);
    if (info.waiting.length) labels(ctx, info.waiting, x, b.y + 184, max);
    else fit(ctx, info.cleared ? 'Your rival is pretending not to care.' : 'Your rival is waiting. Loudly.', x, b.y + 191, 22, SOFT, max, { font: SANS, small: 20 });
  }

  W.roadPanel = function (ctx, b, info, t) {
    box(ctx, b.x + 4, b.y + 6, b.w, b.h, 'rgba(0,0,0,0.5)', null, 0, 18);
    const g = ctx.createLinearGradient(b.x, b.y, b.x + b.w, b.y + b.h);
    g.addColorStop(0, '#2a1c6e');
    g.addColorStop(0.45, '#7a1258');
    g.addColorStop(1, '#d4145a');
    box(ctx, b.x, b.y, b.w, b.h, g, null, 0, 18);
    // The road itself, running off under the two of them.
    ctx.save();
    ctx.clip();
    ctx.fillStyle = 'rgba(10,8,24,0.45)';
    ctx.beginPath();
    ctx.moveTo(b.x + 218, b.y + 150);
    ctx.lineTo(b.x + 298, b.y + 150);
    ctx.lineTo(b.x + 520, b.y + b.h);
    ctx.lineTo(b.x - 4, b.y + b.h);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,230,0,0.55)';
    for (let i = 0; i < 4; i++) {
      const k = (i + ((t * 0.8) % 1)) / 4;
      ctx.fillRect(b.x + 258 - 2 - k * 4, b.y + 156 + k * k * 150, 4 + k * 8, 6 + k * 22);
    }
    ctx.restore();
    box(ctx, b.x, b.y, b.w, b.h, 'rgba(0,0,0,0)', '#111111', 4, 18);
    faceOff(ctx, b, info, t);
    words(ctx, b, info);
    const x = b.x + 528;
    const y = b.y + b.h - 84;
    box(ctx, x + 4, y + 6, 680, 76, 'rgba(0,0,0,0.5)', null, 0, 16);
    box(ctx, x, y, 680, 76, YELLOW, '#111111', 4, 16);
    fit(ctx, info.button, x + 340, y + 40, 46, '#111111', 640, { italic: true });
  };

  // One of two careers side by side: which it is, where it is and how far.
  const LOOK = { classic: ['CLASSIC CAREER', '#12324f', '#1f5f8b', '#0f8fa8'], rookie: ['ROOKIE CAREER', '#2a1c6e', '#7a1258', '#d4145a'] };
  W.roadHalf = function (ctx, b, slot, info, t) {
    const [name, c0, c1, c2] = LOOK[slot];
    box(ctx, b.x + 4, b.y + 6, b.w, b.h, 'rgba(0,0,0,0.5)', null, 0, 18);
    const g = ctx.createLinearGradient(b.x, b.y, b.x + b.w, b.y + b.h);
    g.addColorStop(0, c0);
    g.addColorStop(0.45, c1);
    g.addColorStop(1, c2);
    box(ctx, b.x, b.y, b.w, b.h, g, '#111111', 4, 18);
    const x = b.x + 390;
    const max = 400;
    const ok = info.state === 'ok';
    captain(ctx, ok ? info.you.card : KID, ok ? info.you.kit : null, b.x + 96, b.y + 200, 1.75, t, false, 'idle');
    fit(ctx, name, x, b.y + 34, 40, YELLOW, max, { italic: true, stroke: '#111111' });
    if (ok) {
      fit(ctx, info.home + '  ·  LEVEL ' + info.level + ' CAPTAIN', x, b.y + 78, 26, '#ffffff', max);
      fit(ctx, info.title, x, b.y + 112, 24, '#ffffff', max);
      const bits = [info.of ? info.done + ' OF ' + info.of + ' DONE' : '', info.stars ? '⭐ ' + info.stars.got + ' / ' + info.stars.max : ''].filter(Boolean);
      fit(ctx, bits.join('   '), x, b.y + 146, 24, YELLOW, max);
      fit(ctx, info.waiting.length ? info.waiting.map((q) => q.text).join('  ·  ') : info.news, x, b.y + 180, 24, '#ffffff', max);
    } else if (info.state === 'broken') {
      fit(ctx, '⚠ COULD NOT BE READ', x, b.y + 84, 30, '#ffd0c8', max);
      fit(ctx, 'It is still there, just as it was.', x, b.y + 126, 24, '#ffffff', max, { font: SANS });
      fit(ctx, 'A copy can be put back in SAVES.', x, b.y + 160, 24, '#ffffff', max, { font: SANS });
    } else {
      fit(ctx, 'Start small. Grow into a Legend.', x, b.y + 84, 26, '#ffffff', max, { font: SANS });
      fit(ctx, 'Train every player, level by level.', x, b.y + 120, 24, '#ffffff', max, { font: SANS });
      fit(ctx, 'Your Classic career stays as it is.', x, b.y + 156, 24, SOFT, max, { font: SANS });
    }
    const y = b.y + b.h - 80;
    box(ctx, b.x + 16, y, b.w - 32, 68, YELLOW, '#111111', 4, 16);
    const kind = slot.toUpperCase();
    fit(ctx, ok ? '▶  CONTINUE ' + kind : info.state === 'broken' ? '▶  SEE WHAT YOU CAN DO' : '▶  START ' + kind + ' CAREER', b.x + b.w / 2, y + 36, 36, '#111111', b.w - 70, { italic: true });
  };

  // The doors to the road on the Legends screen, the first one the usual way in. A device
  // that never had a Classic career has one door, over the whole width.
  W.roadDoors = function (preview) {
    const slots = Array.isArray(obj(preview).slots) ? preview.slots : [];
    if (slots.length < 2) return [{ id: 'road', slot: (slots[0] || {}).slot, x: 24, y: 94, w: 1232, h: 296, draw: (ctx, b, t) => W.roadPanel(ctx, b, W.roadInfo(preview), t) }];
    return slots.map((q, i) => ({ id: i ? 'road:' + q.slot : 'road', slot: q.slot, x: 24 + i * 622, y: 94, w: 610, h: 296, draw: (ctx, b, t) => W.roadHalf(ctx, b, q.slot, W.roadInfo(q), t) }));
  };
})();
