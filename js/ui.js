'use strict';
// Fight Soccer — menus: title, match setup, pause, full-time.
(function () {
  const FS = window.FS;
  const R = FS.Render;
  const txt = R.txt;
  const rr = R.rr;
  const UI = (FS.UI = {});
  const SANS = 'Arial, "Helvetica Neue", sans-serif';

  UI.LENS = [90, 150, 240];
  UI.DIFFS = ['easy', 'normal', 'hard', 'beginner']; // the number is what is saved and sent: add at the end
  UI.PLAYERS = ['STREET CREWS', '★ STAR DRAFT ★', '$ CASH DRAFT $'];
  // The setup screen's list. The family room keeps to UI.PLAYERS, so no Legends there.
  UI.DRAFTS = UI.PLAYERS.concat('♛ LEGENDS DRAFT ♛');
  UI.ROWS = ['mode', 'venue', 't1', 't2', 'diff', 'len', 'end', 'fight', 'stars', 'side'];
  // Which goal you shoot at on this screen. Each screen picks its own: online, both players can shoot right.
  UI.SIDES = ['RIGHT GOAL', 'LEFT GOAL', 'RIGHT  ·  swap at half time'];
  // What happens when the match is tied.
  UI.ENDS = [
    { key: 'extra', name: 'EXTRA TIME, PENALTIES' },
    { key: 'pens', name: 'STRAIGHT TO PENALTIES' },
    { key: 'golden', name: 'GOLDEN GOAL' },
    { key: 'draw', name: 'IT IS A DRAW' },
  ];
  UI.FIGHTS = [
    { style: 'timing', wide: false, name: 'TIMING' },
    { style: 'moves', wide: false, name: 'BLOCK & DODGE' },
    { style: 'timing', wide: true, name: 'TIMING  ·  easy zones' },
    { style: 'moves', wide: true, name: 'BLOCK & DODGE  ·  easy' },
  ];

  // Tap / click targets, in the game's 1280x720 space.
  UI.BTN = {
    back: [60, 22, 160, 60],
    kick: [990, 22, 230, 60],
    resume: [300, 560, 210, 64],
    quit: [535, 560, 210, 64],
    mute: [770, 560, 210, 64],
    rematch: [360, 622, 270, 66],
    menu: [650, 622, 270, 66],
    play: [300, 536, 330, 66],
    legends: [650, 536, 330, 66],
    draft: [140, 620, 310, 58],
    practice: [470, 620, 270, 58],
    online: [760, 620, 380, 58],
    saves: [1076, 22, 144, 56],
    settings: [60, 22, 190, 56],
    pBall: [664, 300, 270, 64],
    pFight: [950, 300, 270, 64],
    pPlay: [170, 566, 220, 64],
    pHelp: [410, 566, 220, 64],
    pMute: [650, 566, 220, 64],
    pQuit: [890, 566, 220, 64],
    host: [190, 250, 420, 200],
    join: [670, 250, 420, 200],
    live: [190, 478, 900, 96],
    share: [440, 492, 400, 62],
    okay: [520, 470, 240, 66],
    leave: [505, 486, 270, 62],
    del: [880, 122, 150, 106],
  };
  // The join screen's number pad: two rows of five.
  UI.PAD = { x: 162, y: 262, w: 180, h: 112, gap: 14, keys: '1234567890' };
  UI.keyAt = function (x, y) {
    if (UI.hit('del', x, y)) return 'del';
    const p = UI.PAD;
    for (let i = 0; i < 10; i++) {
      const kx = p.x + (i % 5) * (p.w + p.gap);
      const ky = p.y + Math.floor(i / 5) * (p.h + p.gap);
      if (x >= kx && x <= kx + p.w && y >= ky && y <= ky + p.h) return p.keys[i];
    }
    return null;
  };
  UI.canShare = function () {
    return location.protocol !== 'file:' && !!(navigator.share || (navigator.clipboard && navigator.clipboard.writeText));
  };
  UI.ROW = { x: 60, y: 108, w: 560, h: 34, gap: 38 };
  // The setup screen's switches: the power-ups, then the replay.
  UI.EXTRA = { x: 664, y: 370, w: 556, h: 98, cx: 676, cw: 33, gap: 5, rx: 1144, rw: 64 };
  // Which switch a tap landed on: a power-up's number, one more for the replay, -1 none.
  UI.extraAt = function (x, y) {
    const e = UI.EXTRA;
    if (y < e.y || y > e.y + e.h || x < e.x || x > e.x + e.w) return -1;
    if (x >= e.rx - e.gap) return FS.ITEM_KEYS.length;
    return FS.clamp(Math.floor((x - e.cx + e.gap / 2) / (e.cw + e.gap)), 0, FS.ITEM_KEYS.length - 1);
  };
  // The practice menu: one row a switch. The value is an index into v, and d is
  // what a normal match would have.
  UI.PRAC = [
    { k: 'opp', name: 'OPPONENTS', d: 1, v: ['CPU  ·  EASY', 'CPU  ·  NORMAL', 'CPU  ·  HARD', 'DUMMIES  ·  stand still', 'NONE'] },
    { k: 'keeper', name: 'THEIR KEEPER', d: 0, v: ['IN GOAL', 'GONE  ·  empty net'] },
    { k: 'targets', name: 'TARGET', d: 0, v: ['OFF', 'ON  ·  score through the gold'] },
    { k: 'ret', name: 'BALL', d: 0, v: ['NORMAL', 'COMES BACK TO YOU'] },
    { k: 'fight', name: 'FIGHTS', d: 0, v: UI.FIGHTS.map((f) => f.name) },
    { k: 'stamina', name: 'STAMINA', d: 0, v: ['NORMAL', 'ENDLESS'] },
    { k: 'slow', name: 'SPEED', d: 0, v: ['NORMAL', 'SLOW MOTION'] },
    { k: 'moon', name: 'GRAVITY', d: 0, v: ['EARTH', 'MOON'] },
    { k: 'heads', name: 'HEADS', d: 0, v: ['NORMAL', 'BIG HEADS'] },
  ];
  UI.PROW = { x: 60, y: 88, w: 560, h: 42, gap: 48 };
  // The key that stands for each power-up.
  UI.itemKey = (i) => '1234567890-='[i];
  // The power-up buttons on the practice menu: three rows of four.
  UI.itemRect = function (i) {
    return [664 + (i % 4) * 140, 114 + Math.floor(i / 4) * 60, 136, 55];
  };
  // What a tap on the practice menu landed on: a row (and which way to turn it) or a power-up.
  UI.pracAt = function (x, y) {
    const r = UI.PROW;
    for (let i = 0; i < UI.PRAC.length; i++) {
      const ry = r.y + i * r.gap;
      if (x >= r.x && x <= r.x + r.w && y >= ry - 3 && y <= ry + r.h + 3) return { row: i, dir: x < r.x + r.w * 0.42 ? -1 : 1 };
    }
    for (let i = 0; i < FS.ITEM_KEYS.length; i++) {
      const b = UI.itemRect(i);
      if (x >= b[0] && x <= b[0] + b[2] && y >= b[1] && y <= b[1] + b[3]) return { item: FS.ITEM_KEYS[i] };
    }
    return null;
  };
  UI.hit = function (name, x, y) {
    const b = UI.BTN[name];
    return x >= b[0] && x <= b[0] + b[2] && y >= b[1] && y <= b[1] + b[3];
  };
  function button(ctx, name, label, fill, fg, size) {
    const b = UI.BTN[name];
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    rr(ctx, b[0] + 3, b[1] + 5, b[2], b[3], 14);
    ctx.fill();
    ctx.fillStyle = fill;
    rr(ctx, b[0], b[1], b[2], b[3], 14);
    ctx.fill();
    ctx.strokeStyle = '#111111';
    ctx.lineWidth = 4;
    ctx.stroke();
    txt(ctx, label, b[0] + b[2] / 2, b[1] + b[3] / 2 + 1, size || 30, fg, { italic: true, stroke: false });
  }
  const touch = () => !!(FS.Touch && FS.Touch.on);
  // Centred text, wrapped at about `max` characters a line.
  function para(ctx, text, x, y, size, color, max) {
    const lines = [];
    let line = '';
    for (const w of text.split(' ')) {
      if (line && (line + ' ' + w).length > max) {
        lines.push(line);
        line = w;
      } else {
        line = line ? line + ' ' + w : w;
      }
    }
    lines.push(line);
    lines.forEach((l, i) => txt(ctx, l, x, y + i * size * 1.35, size, color, { stroke: false, font: SANS }));
    return y + lines.length * size * 1.35;
  }

  function dim(ctx, a) {
    ctx.fillStyle = 'rgba(8,6,16,' + a + ')';
    ctx.fillRect(0, 0, FS.W, FS.H);
  }

  function logo(ctx, x, y, sc, t) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(-0.045);
    ctx.scale(sc, sc);
    txt(ctx, 'FIGHT', -150, -6, 150, '#111111', { italic: true, stroke: '#111111', lw: 30 });
    txt(ctx, 'SOCCER', 60, 108, 118, '#111111', { italic: true, stroke: '#111111', lw: 30 });
    txt(ctx, 'FIGHT', -142, 2, 150, '#d4202a', { italic: true, stroke: false });
    txt(ctx, 'FIGHT', -150, -6, 150, '#ffe600', { italic: true, stroke: '#111111', lw: 10 });
    txt(ctx, 'SOCCER', 66, 114, 118, '#d4202a', { italic: true, stroke: false });
    txt(ctx, 'SOCCER', 60, 108, 118, '#ffffff', { italic: true, stroke: '#111111', lw: 9 });
    // a ball taking a punch
    const bx = 196;
    const by = -18 + Math.sin(t * 5) * 6;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    for (let i = 0; i < 3; i++) {
      ctx.moveTo(bx + 70, by - 30 + i * 30);
      ctx.lineTo(bx + 120 + (i === 1 ? 30 : 0), by - 30 + i * 30);
    }
    ctx.stroke();
    ctx.lineCap = 'butt';
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#111111';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.arc(bx, by, 52, 0, FS.TAU);
    ctx.fill();
    ctx.stroke();
    ctx.save();
    ctx.translate(bx, by);
    ctx.rotate(t * 2);
    ctx.fillStyle = '#111111';
    ctx.beginPath();
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * FS.TAU;
      ctx.lineTo(Math.cos(a) * 22, Math.sin(a) * 22);
    }
    ctx.fill();
    ctx.lineWidth = 5;
    ctx.beginPath();
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * FS.TAU;
      ctx.moveTo(Math.cos(a) * 22, Math.sin(a) * 22);
      ctx.lineTo(Math.cos(a) * 50, Math.sin(a) * 50);
    }
    ctx.stroke();
    ctx.restore();
    R.emoji(ctx, '🥊', bx - 78, by + 8, 84);
    ctx.restore();
  }

  UI.title = function (ctx, app) {
    dim(ctx, 0.5);
    const pop = FS.easeOutBack(Math.min(1, app.t / 0.5));
    logo(ctx, 640, 250, pop, app.t);
    txt(ctx, 'SKILL.  PUNCH.  DIVE.  SCORE.', 640, 455, 34, '#ffffff', { italic: true });
    txt(ctx, 'Street soccer where the loser of every fight goes to the sin bin', 640, 498, 18, 'rgba(255,255,255,0.85)', { stroke: false, font: SANS });
    button(ctx, 'play', touch() ? '▶  KICK OFF' : '▶  KICK OFF  ·  ENTER', '#ffffff', '#111111', 30);
    button(ctx, 'legends', touch() ? '★ LEGENDS ★' : '★ LEGENDS  ·  L', '#d39bff', '#111111', 30);
    button(ctx, 'draft', touch() ? '$ CASH DRAFT $' : '$ CASH DRAFT $  ·  C', '#ffe600', '#111111', 26);
    button(ctx, 'practice', touch() ? 'PRACTICE' : 'PRACTICE  ·  T', '#6dfc9a', '#111111', 26);
    // A page from the family server plays in its room instead of over the internet.
    const online = document.body.dataset.room === '1' ? 'PLAY TOGETHER' : 'PLAY A FRIEND ONLINE';
    button(ctx, 'online', touch() ? online : online + '  ·  O', '#5cc8ff', '#111111', 26);
    button(ctx, 'saves', touch() ? 'SAVES' : 'SAVES  ·  B', '#2a2a3a', '#ffffff', 24);
    button(ctx, 'settings', touch() ? 'SETTINGS' : 'SETTINGS  ·  S', '#2a2a3a', '#ffffff', 24);
    // Nobody is recorded, or has anything sent, without a word about it.
    if (FS.Playtest && FS.Playtest.on) txt(ctx, FS.Playtest.notice(), 62, 96, 15, 'rgba(255,255,255,0.85)', { stroke: false, align: 'left', font: SANS });
    txt(ctx, 'live CPU match playing behind this screen  ·  M to mute', 640, 696, 14, 'rgba(255,255,255,0.55)', { stroke: false, font: SANS });
  };

  function teamCard(ctx, def, x, y, w, label, color, dir, t) {
    ctx.fillStyle = 'rgba(10,10,18,0.88)';
    rr(ctx, x, y, w, 176, 12);
    ctx.fill();
    ctx.fillStyle = def.c1;
    rr(ctx, x, y, w, 40, 12);
    ctx.fill();
    ctx.fillRect(x, y + 20, w, 20);
    ctx.fillStyle = def.c2;
    ctx.fillRect(x, y + 38, w, 4);
    txt(ctx, def.name, x + w / 2, y + 21, 24, R.ink(def.c1), { stroke: false });
    txt(ctx, label, x + 12, y + 160, 14, color, { stroke: false, align: 'left' });
    txt(ctx, def.full, x + w - 12, y + 160, 12, 'rgba(255,255,255,0.65)', { stroke: false, align: 'right', font: SANS });
    for (let i = 1; i < 4; i++) {
      const p = def.players[i];
      const px = x + w / 2 + (i - 2) * 62 * dir;
      ctx.save();
      ctx.translate(px, y + 136);
      ctx.scale(1.0 * dir, 1.0);
      R.figure(ctx, { look: p, kit: def, pose: i === 2 ? 'guard' : 'idle', t, seed: i, gk: false });
      ctx.restore();
    }
  }

  // One line on how to win a fight in the style picked.
  function fightTip(c) {
    if (UI.FIGHTS[c.fight].style === 'timing') return 'Land a punch to start a FIGHT. Stop the marker on the gold.';
    return 'FIGHT: block beats punch, dodge beats block, punch beats dodge.';
  }

  UI.setup = function (ctx, app) {
    const c = app.cfg;
    const vkey = FS.VENUE_ORDER[c.venue];
    const v = FS.VENUES[vkey];
    ctx.drawImage(FS.Venues.get(vkey), 0, 0, FS.W, FS.H);
    dim(ctx, 0.62);
    txt(ctx, 'SET UP THE MATCH', 640, 52, 54, '#ffe600', { italic: true });
    const net = c.mode === 2;
    const guest = net && FS.Net.role === 'guest';
    button(ctx, 'back', net ? '◀ LEAVE' : '◀ BACK', '#2a2a3a', '#ffffff');
    if (!guest) button(ctx, 'kick', c.stars ? 'DRAFT ▶' : 'KICK OFF ▶', '#ffe600', '#111111');
    else txt(ctx, 'YOUR FRIEND KICKS OFF' + '.'.repeat(1 + (Math.floor(app.t * 2) % 3)), 1220, 52, 20, '#ffffff', { stroke: false, align: 'right' });

    const two = c.mode !== 0;
    const rows = [
      ['MODE', net ? 'ONLINE  ·  against your friend' : two ? '2 PLAYERS  ·  same keyboard' : '1 PLAYER  vs  CPU'],
      ['STREET', v.name],
      [net ? (guest ? 'THEIR CREW' : 'YOUR CREW') : 'P1 CREW', FS.TEAMS[c.t1].full],
      [net ? (guest ? 'YOUR CREW' : 'THEIR CREW') : two ? 'P2 CREW' : 'CPU CREW', FS.TEAMS[c.t2].full],
      ['CPU LEVEL', two ? '—' : UI.DIFFS[c.diff].toUpperCase()],
      ['LENGTH', Math.floor(UI.LENS[c.len] / 60) + ':' + String(UI.LENS[c.len] % 60).padStart(2, '0')],
      ['IF TIED', UI.ENDS[c.end].name],
      ['FIGHTS', UI.FIGHTS[c.fight].name],
      ['PLAYERS', UI.DRAFTS[c.stars]],
      [two && !net ? 'P1 SHOOTS AT' : 'YOU SHOOT AT', UI.SIDES[app.side]],
    ];
    rows.forEach((r, i) => {
      const y = UI.ROW.y + i * UI.ROW.gap;
      const sel = app.row === i;
      const off = (i === 4 && two) || (net && i === 0) || (guest && i !== 3 && UI.ROWS[i] !== 'side');
      ctx.fillStyle = sel ? 'rgba(255,230,0,0.95)' : 'rgba(10,10,18,0.85)';
      rr(ctx, 60, y, 560, UI.ROW.h, 10);
      ctx.fill();
      const fg = sel ? '#111111' : off ? 'rgba(255,255,255,0.3)' : '#ffffff';
      txt(ctx, r[0], 82, y + 18, 18, sel ? '#7a1016' : 'rgba(255,255,255,0.55)', { stroke: false, align: 'left' });
      txt(ctx, r[1], 400, y + 18, 22, fg, { stroke: false });
      if (sel) {
        const w = Math.sin(app.t * 8) * 3;
        txt(ctx, '◀', 218 - w, y + 18, 21, '#111111', { stroke: false });
        txt(ctx, '▶', 598 + w, y + 18, 21, '#111111', { stroke: false });
      }
    });
    let hint = touch() ? 'Tap a row to change it (left side goes back), then KICK OFF' : 'W/S choose · A/D change · 0-9, - and = power-ups · V replay · ENTER kick off';
    if (guest) hint = 'Your friend is setting up the match. ' + (touch() ? 'Tap YOUR CREW or YOU SHOOT AT' : 'W/S and A/D') + ' to change yours.';
    else if (net) hint = 'Connected! Your friend sees this screen and picks their own crew.';
    txt(ctx, hint, 340, 502, 15, net ? '#6dfc9a' : 'rgba(255,255,255,0.8)', { stroke: false, font: SANS });

    // Street preview.
    ctx.fillStyle = '#ffffff';
    rr(ctx, 664, 108, 556, 250, 12);
    ctx.fill();
    ctx.save();
    rr(ctx, 670, 114, 544, 238, 8);
    ctx.clip();
    ctx.drawImage(FS.Venues.get(vkey), 0, 80, FS.W, 560, 670, 114, 544, 238);
    ctx.fillStyle = 'rgba(8,6,16,0.72)';
    ctx.fillRect(670, 288, 544, 64);
    ctx.restore();
    txt(ctx, v.name + '  ·  ' + v.sub, 684, 308, 24, '#ffffff', { stroke: false, align: 'left' });
    txt(ctx, v.blurb + '.  ' + v.surface + '.', 684, 334, 14, 'rgba(255,255,255,0.8)', { stroke: false, align: 'left', font: SANS });

    // Which power-ups drop, and the replay.
    const E = UI.EXTRA;
    const kb = !touch() && !guest; // the keys only work for whoever sets the match up
    ctx.fillStyle = 'rgba(10,10,18,0.88)';
    rr(ctx, E.x, E.y, E.w, E.h, 12);
    ctx.fill();
    const count = FS.ITEM_KEYS.filter((k, i) => c.items & (1 << i)).length;
    txt(ctx, count ? 'POWER-UPS  ·  ' + count + ' of ' + FS.ITEM_KEYS.length + ' drop' : 'POWER-UPS  ·  none drop', E.x + 14, E.y + 18, 17, '#ffe600', { stroke: false, align: 'left' });
    txt(ctx, guest ? 'your friend chooses these' : kb ? 'keys 0 to 9, - and = switch them, V the replay' : 'tap to switch on or off', E.x + E.w - 14, E.y + 18, 13, 'rgba(255,255,255,0.6)', { stroke: false, align: 'right', font: SANS });
    const chip = (x, w, on, icon, color, label) => { // icon: (x, y, size) draws it
      const y = E.y + 34;
      ctx.fillStyle = on ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.35)';
      rr(ctx, x, y, w, 56, 10);
      ctx.fill();
      ctx.strokeStyle = on ? color : 'rgba(255,255,255,0.22)';
      ctx.lineWidth = on ? 2.5 : 1.5;
      ctx.stroke();
      ctx.globalAlpha = on ? 1 : 0.45;
      icon(x + w / 2, y + 22, 26);
      ctx.globalAlpha = 1;
      if (!on) {
        ctx.strokeStyle = '#ff4b4b';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(x + w / 2 - 15, y + 7);
        ctx.lineTo(x + w / 2 + 15, y + 37);
        ctx.stroke();
      }
      txt(ctx, label, x + w / 2, y + 46, 11, on ? color : 'rgba(255,255,255,0.45)', { stroke: false });
    };
    FS.ITEM_KEYS.forEach((k, i) => {
      const it = FS.ITEMS[k];
      const on = !!(c.items & (1 << i));
      chip(E.cx + i * (E.cw + E.gap), E.cw, on, (...q) => R.itemIcon(ctx, k, ...q), it.color, kb ? UI.itemKey(i) + (on ? '' : ' OFF') : on ? 'ON' : 'OFF');
    });
    chip(E.rx, E.rw, !!c.replay, (...q) => R.emoji(ctx, '🎬', ...q), '#ffffff', (kb ? 'V ' : '') + 'REPLAY');

    teamCard(ctx, FS.TEAMS[c.t1], 60, 524, 270, net ? (guest ? 'FRIEND' : 'YOU') : 'P1', R.PCOL[0], 1, app.t);
    txt(ctx, 'VS', 340 + 5, 612, 44, '#ffffff', { italic: true });
    teamCard(ctx, FS.TEAMS[c.t2], 360, 524, 260, net ? (guest ? 'YOU' : 'FRIEND') : two ? 'P2' : 'CPU', two ? R.PCOL[1] : '#ffffff', -1, app.t);

    // A Legends draft shows who plays, where the rules usually are.
    const lg = app.preview();
    if (lg) {
      const who = [net ? (guest ? 'FRIEND' : 'YOU') : two ? 'P1' : 'YOU', net ? (guest ? 'YOU' : 'FRIEND') : two ? 'P2' : 'CPU'];
      FS.Draft.preview(ctx, [664, 480, 556, 220], lg, who, [FS.TEAMS[c.t1], FS.TEAMS[c.t2]], app.t);
      return;
    }

    // Rules crib.
    ctx.fillStyle = 'rgba(10,10,18,0.88)';
    rr(ctx, 664, 480, 556, 220, 12);
    ctx.fill();
    txt(ctx, 'STREET RULES', 684, 502, 20, '#ffe600', { stroke: false, align: 'left' });
    const rules = [
      ['🥊', fightTip(c)],
      ['⏱️', 'Loser sits in the SIN BIN for ' + FS.Match.BIN_TIME + 's. His team plays short.'],
      ['🟨', 'Winner gets a YELLOW. Two yellows = red = ' + FS.Match.RED_TIME + 's out.'],
      ['🧱', 'Cage football: walls are in play, there are no throw-ins.'],
      ['⚽', touch() ? 'Hold SHOOT, slide to aim, let go in the green. Red misses.' : 'Hold shoot, up/down aims, let go in the green. Red misses.'],
      ['🌈', 'Skill moves beat slide tackles. A punch beats a skill move.'],
    ];
    rules.forEach((r, i) => {
      R.emoji(ctx, r[0], 698, 530 + i * 29, 19);
      txt(ctx, r[1], 724, 530 + i * 29, 16, '#ffffff', { stroke: false, align: 'left', font: SANS });
    });
  };

  // ------------------------------------------------------------------ online
  UI.online = function (ctx, app) {
    const N = FS.Net;
    ctx.drawImage(FS.Venues.get('par'), 0, 0, FS.W, FS.H);
    dim(ctx, 0.74);
    button(ctx, 'back', '◀ BACK', '#2a2a3a', '#ffffff');
    const dots = '.'.repeat(1 + (Math.floor(app.t * 2) % 3));
    const soft = 'rgba(255,255,255,0.8)';
    if (app.sub === 'menu') {
      txt(ctx, 'PLAY A FRIEND ONLINE', 660, 52, 54, '#ffe600', { italic: true });
      para(ctx, 'Each of you plays on your own phone or computer. One hosts and gets a code. The other joins with it.', 640, 138, 22, '#ffffff', 60);
      const big = (name, label, note, fill) => {
        const b = UI.BTN[name];
        ctx.fillStyle = 'rgba(0,0,0,0.5)';
        rr(ctx, b[0] + 4, b[1] + 7, b[2], b[3], 20);
        ctx.fill();
        ctx.fillStyle = fill;
        rr(ctx, b[0], b[1], b[2], b[3], 20);
        ctx.fill();
        ctx.strokeStyle = '#111111';
        ctx.lineWidth = 5;
        ctx.stroke();
        txt(ctx, label, b[0] + b[2] / 2, b[1] + 84, 92, '#111111', { italic: true, stroke: false });
        txt(ctx, note, b[0] + b[2] / 2, b[1] + 160, 20, '#111111', { stroke: false, font: SANS });
      };
      big('host', 'HOST', 'Get a code to give your friend' + (touch() ? '' : '  ·  press 1'), '#ffe600');
      big('join', 'JOIN', "Type your friend's code" + (touch() ? '' : '  ·  press 2'), '#5cc8ff');
      const l = UI.BTN.live;
      button(ctx, 'live', '', '#ff7ad9', '#111111');
      txt(ctx, 'BRING YOUR CREWS', l[0] + l[2] / 2, l[1] + 36, 42, '#111111', { italic: true, stroke: false });
      txt(ctx, 'Your Road to Legend team against theirs' + (touch() ? '' : '  ·  press 3'), l[0] + l[2] / 2, l[1] + 73, 20, '#111111', { stroke: false, font: SANS });
      para(ctx, 'Works best when you are both on Wi-Fi. Whoever joins may feel a slight delay.', 640, 616, 18, soft, 90);
    } else if (app.sub === 'host') {
      txt(ctx, 'HOST A MATCH', 660, 52, 54, '#ffe600', { italic: true });
      if (N.status === 'waiting') {
        txt(ctx, 'YOUR CODE', 640, 138, 28, '#ffffff', { italic: true });
        txt(ctx, N.code.split('').join(' '), 640, 262, 170, '#ffe600', { lw: 12 });
        para(ctx, 'Your friend opens the game, taps PLAY A FRIEND ONLINE, then JOIN, and types this code.', 640, 392, 22, '#ffffff', 60);
        if (UI.canShare()) {
          const copied = app.t - app.copied < 2.5;
          button(ctx, 'share', copied ? 'LINK COPIED' : navigator.share ? 'SEND THEM A LINK' : 'COPY A LINK', '#5cc8ff', '#111111', 26);
        }
        txt(ctx, 'Waiting for your friend' + dots, 640, 606, 28, '#6dfc9a', { italic: true });
        txt(ctx, 'Keep this screen open until they join.', 640, 652, 18, soft, { stroke: false, font: SANS });
      } else {
        txt(ctx, N.status === 'connected' ? 'Your friend is here!' : 'Getting a code' + dots, 640, 330, 40, '#ffffff', { italic: true });
      }
    } else if (app.sub === 'join') {
      txt(ctx, 'JOIN A MATCH', 660, 52, 54, '#ffe600', { italic: true });
      for (let i = 0; i < 4; i++) {
        const x = 398 + i * 116;
        ctx.fillStyle = 'rgba(10,10,18,0.9)';
        rr(ctx, x, 122, 100, 106, 12);
        ctx.fill();
        ctx.strokeStyle = i === app.entry.length ? '#ffe600' : 'rgba(255,255,255,0.4)';
        ctx.lineWidth = 4;
        ctx.stroke();
        if (app.entry[i]) txt(ctx, app.entry[i], x + 50, 178, 72, '#ffe600', { stroke: false });
      }
      button(ctx, 'del', '⌫', '#2a2a3a', '#ffffff', 44);
      const busy = N.status === 'connecting' || N.status === 'connected';
      const p = UI.PAD;
      for (let i = 0; i < 10; i++) {
        const kx = p.x + (i % 5) * (p.w + p.gap);
        const ky = p.y + Math.floor(i / 5) * (p.h + p.gap);
        ctx.fillStyle = busy ? 'rgba(40,40,58,0.5)' : '#2a2a3a';
        rr(ctx, kx, ky, p.w, p.h, 16);
        ctx.fill();
        ctx.strokeStyle = '#111111';
        ctx.lineWidth = 4;
        ctx.stroke();
        txt(ctx, p.keys[i], kx + p.w / 2, ky + p.h / 2 + 2, 62, busy ? 'rgba(255,255,255,0.3)' : '#ffffff', { stroke: false });
      }
      if (busy) txt(ctx, 'Connecting to ' + N.code + dots, 640, 572, 30, '#6dfc9a', { italic: true });
      else if (N.error) para(ctx, N.error, 640, 560, 20, '#ff8a7a', 78);
      else txt(ctx, "Type the 4-digit code on your friend's screen", 640, 572, 22, soft, { stroke: false, font: SANS });
    } else {
      txt(ctx, 'ONLINE MATCH', 660, 52, 54, '#ffe600', { italic: true });
      para(ctx, app.msg || 'The online match ended.', 640, 300, 28, '#ffffff', 52);
      button(ctx, 'okay', 'OK', '#ffe600', '#111111');
    }
  };

  // Drawn over an online match when the other player has gone quiet.
  // An online match that is waiting for the connection. Both devices show it.
  UI.waiting = function (ctx, app) {
    const N = FS.Net;
    dim(ctx, 0.6);
    if (N.hold === 2) {
      txt(ctx, 'BACK ON!', 640, 262, 50, '#6dfc9a', { italic: true });
      txt(ctx, String(FS.clamp(Math.ceil(N.count / N.COUNT_STEP), 1, 3)), 640, 400, 170, '#ffe600', { italic: true });
      return;
    }
    const head = N.away ? 'YOUR FRIEND STEPPED AWAY' : 'CONNECTION TROUBLE';
    txt(ctx, head + '.'.repeat(1 + (Math.floor(app.t * 2) % 3)), 640, 286, 54, '#ffe600', { italic: true });
    txt(ctx, 'The match is paused for both of you.', 640, 348, 24, '#ffffff', { stroke: false, font: SANS });
    const why = N.away ? 'Their game is in the background. It carries on when they are back.' : 'It carries on by itself when the connection is back.';
    txt(ctx, why, 640, 384, 20, 'rgba(255,255,255,0.85)', { stroke: false, font: SANS });
    if (N.left > 0) txt(ctx, 'Giving up in ' + N.left + ' s', 640, 430, 20, '#ff9a8a', { stroke: false, font: SANS });
    button(ctx, 'leave', FS.Touch && FS.Touch.on ? 'QUIT MATCH' : 'QUIT MATCH · Q', '#2a2a3a', '#ffffff', 26);
  };

  // A small note under the scoreboard about the online connection.
  UI.netNote = function (ctx, label) {
    ctx.font = 'italic 900 17px ' + SANS;
    const w = ctx.measureText(label).width + 34;
    ctx.fillStyle = 'rgba(20,16,30,0.85)';
    rr(ctx, 640 - w / 2, 62, w, 30, 15);
    ctx.fill();
    ctx.strokeStyle = '#ff9a3a';
    ctx.lineWidth = 2;
    ctx.stroke();
    txt(ctx, label, 640, 78, 17, '#ffb45a', { stroke: false, italic: true, font: SANS });
  };

  function controls(ctx, y, two) {
    const rows = [
      ['', 'PLAYER 1', two ? 'PLAYER 2' : 'GAMEPAD'],
      ['Move', 'W A S D' + (two ? '' : ' / arrows'), two ? 'Arrow keys' : 'Stick / d-pad'],
      ['Shoot: hold, let go in the green (short tap: chip)', 'J', two ? ', (comma)' : 'X'],
      ['Aim while you hold shoot', 'W / S', two ? 'Up / Down' : 'Stick / d-pad'],
      ['No ball: slide tackle · ball in air: volley', 'J', two ? ',' : 'X'],
      ['Pass · keeper throw · defending: switch', 'K', two ? '. (period)' : 'Y'],
      ['PUNCH (starts a fight)', 'L', two ? '/ (slash)' : 'B'],
      ['Skill move · no ball: flip jump', 'Space', two ? 'Right Shift' : 'A'],
      ['Sprint', 'Left Shift', two ? 'Enter' : 'RB / RT'],
    ];
    rows.forEach((r, i) => {
      const yy = y + i * 31;
      const head = i === 0;
      if (i % 2 === 1) {
        ctx.fillStyle = 'rgba(255,255,255,0.06)';
        ctx.fillRect(250, yy - 15, 780, 30);
      }
      txt(ctx, r[0], 270, yy, 17, '#ffffff', { stroke: false, align: 'left', font: SANS });
      txt(ctx, r[1], 740, yy, head ? 18 : 20, head ? R.PCOL[0] : '#ffffff', { stroke: false });
      txt(ctx, r[2], 920, yy, head ? 18 : 20, head ? R.PCOL[1] : '#ffffff', { stroke: false });
    });
  }

  function fightHelp(m, tap) {
    if (m.fightStyle === 'timing') return (tap ? 'Tap anywhere' : 'press any action key') + ' when the marker is on the gold. One try each time.';
    return (tap ? 'Pick' : 'pick punch, pass key = block or shoot key = dodge,') + (tap ? ' PUNCH, BLOCK or DODGE as' : ' as') + ' the marker hits the gold.';
  }

  // Practice: the pause screen is the practice menu.
  UI.practice = function (ctx, app) {
    const m = app.match;
    const pr = m.prac;
    const kb = !touch();
    dim(ctx, 0.93);
    txt(ctx, 'PRACTICE', 640, 44, 56, '#6dfc9a', { italic: true });
    const r0 = UI.PROW;
    UI.PRAC.forEach((r, i) => {
      const y = r0.y + i * r0.gap;
      const sel = kb && app.prow === i;
      ctx.fillStyle = sel ? 'rgba(255,230,0,0.95)' : 'rgba(10,10,18,0.9)';
      rr(ctx, r0.x, y, r0.w, r0.h, 10);
      ctx.fill();
      const val = app.prac[r.k];
      const changed = val !== r.d;
      txt(ctx, r.name, r0.x + 22, y + 22, 18, sel ? '#7a1016' : 'rgba(255,255,255,0.55)', { stroke: false, align: 'left' });
      txt(ctx, r.v[val], r0.x + 356, y + 22, 21, sel ? '#111111' : changed ? '#6dfc9a' : '#ffffff', { stroke: false });
      if (sel || !kb) {
        const w = sel ? Math.sin(app.t * 8) * 3 : 0;
        const col = sel ? '#111111' : 'rgba(255,255,255,0.4)';
        txt(ctx, '◀', r0.x + 172 - w, y + 22, 20, col, { stroke: false });
        txt(ctx, '▶', r0.x + 540 + w, y + 22, 20, col, { stroke: false });
      }
    });

    txt(ctx, kb ? 'POWER-UPS  ·  keys 0 to 9, - and =, also while you play' : 'POWER-UPS  ·  tap one to get it', 664, 100, 17, 'rgba(255,255,255,0.75)', { stroke: false, align: 'left' });
    FS.ITEM_KEYS.forEach((k, i) => {
      const b = UI.itemRect(i);
      const it = FS.ITEMS[k];
      const got = app.gave && app.gave.k === k && app.t - app.gave.t < 0.7;
      ctx.fillStyle = got ? it.color : 'rgba(10,10,18,0.9)';
      rr(ctx, b[0], b[1], b[2], b[3], 12);
      ctx.fill();
      ctx.strokeStyle = it.color;
      ctx.lineWidth = 2.5;
      ctx.stroke();
      R.itemIcon(ctx, k, b[0] + b[2] / 2, b[1] + 20, 25);
      txt(ctx, (kb ? UI.itemKey(i) + '  ' : '') + it.name, b[0] + b[2] / 2, b[1] + 44, 13, got ? '#111111' : it.color, { stroke: false });
    });
    button(ctx, 'pBall', kb ? 'NEW BALL  ·  R' : 'NEW BALL', '#ffe600', '#111111', 26);
    button(ctx, 'pFight', kb ? 'FIGHT NOW  ·  F' : 'FIGHT NOW', '#ff5a4a', '#111111', 26);

    ctx.fillStyle = 'rgba(10,10,18,0.9)';
    rr(ctx, 664, 386, 556, 128, 12);
    ctx.fill();
    const info = [
      pr.targets ? ['TARGET   hits ' + pr.hits + '  ·  streak ' + pr.streak + '  ·  best ' + pr.best, '#ffd60a'] : ['Turn TARGET on and score through the gold strip. Best streak: ' + pr.best, '#ffd60a'],
      ['No clock, no sin bin. The top right corner shows how your last shot went.', '#ffffff'],
      ['NEW BALL puts the ball back at your feet.', '#ffffff'],
      ['FIGHT NOW starts a fight. Punching a dummy does too.', '#ffffff'],
    ];
    info.forEach((l, i) => txt(ctx, l[0], 684, 408 + i * 28, 17, l[1], { stroke: false, align: 'left', font: SANS }));

    button(ctx, 'pPlay', kb ? 'PLAY  ·  P' : 'PLAY ▶', '#6dfc9a', '#111111');
    button(ctx, 'pHelp', 'CONTROLS', '#2a2a3a', '#ffffff');
    button(ctx, 'pMute', FS.Audio.muted ? 'SOUND ON' : 'MUTE', '#2a2a3a', '#ffffff');
    button(ctx, 'pQuit', kb ? 'QUIT  ·  Q' : 'QUIT', '#2a2a3a', '#ffffff');
    const hint = kb
      ? 'W/S choose  ·  A/D change  ·  ENTER play.     While you play:  R new ball  ·  F fight  ·  0-9, - and = power-ups  ·  T slow motion'
      : 'Tap a row to change it (the left side goes back). While you play, the II button brings this menu back.';
    txt(ctx, hint, 640, 664, 16, 'rgba(255,255,255,0.8)', { stroke: false, font: SANS });
  };

  UI.pause = function (ctx, app) {
    const prac = !!app.match.prac;
    if (prac && !app.help) return UI.practice(ctx, app);
    dim(ctx, 0.78);
    txt(ctx, prac ? 'CONTROLS' : 'PAUSED', 640, 110, 90, '#ffe600', { italic: true });
    if (touch()) {
      const tips = [
        ['Left thumb', 'Move. Push all the way to sprint.'],
        ['SHOOT', 'Hold, slide that thumb up or down to aim, let go. No ball: tackle or volley.'],
        ['Power bar', 'Green is best. Red goes high or wide. A short tap chips the keeper.'],
        ['PASS', "Pass, or aim your keeper's throw. Defending it is SWITCH: tap again for the next player."],
        ['PUNCH', 'Starts a fight. Loser sits out, winner gets a yellow.'],
        ['SKILL', 'Rainbow flick. Stick up or down: roulette. Thumb off the stick: elastico. No ball: flip jump.'],
        ['In a fight', fightHelp(app.match, true)],
      ];
      if (app.match.stars) tips.push(['STAR!', 'Meter full: SKILL turns gold. Tap it for your player’s special move.']);
      tips.forEach((r, i) => {
        const yy = 200 + i * 46;
        if (i % 2 === 0) {
          ctx.fillStyle = 'rgba(255,255,255,0.06)';
          ctx.fillRect(170, yy - 21, 940, 42);
        }
        txt(ctx, r[0], 190, yy, 26, '#ffe600', { stroke: false, align: 'left' });
        txt(ctx, r[1], 380, yy, 22, '#ffffff', { stroke: false, align: 'left', font: SANS });
      });
    } else {
      controls(ctx, 210, app.match.teams[1].human !== null && !app.match.net);
      txt(ctx, 'In a fight: ' + fightHelp(app.match, false), 640, 500, 18, 'rgba(255,255,255,0.8)', { stroke: false, font: SANS });
      if (app.match.stars) txt(ctx, '★ Star meter full: the skill key does your player’s special move', 640, 528, 18, '#ffe94a', { stroke: false, font: SANS });
    }
    const kb = !touch();
    if (prac) button(ctx, 'resume', '◀ PRACTICE', '#6dfc9a', '#111111');
    else button(ctx, 'resume', kb ? 'RESUME · P' : 'RESUME', '#ffe600', '#111111');
    button(ctx, 'quit', kb ? 'QUIT · Q' : 'QUIT', '#2a2a3a', '#ffffff');
    button(ctx, 'mute', (FS.Audio.muted ? 'SOUND ON' : 'MUTE') + (kb ? ' · M' : ''), '#2a2a3a', '#ffffff');
  };

  // What a career or boss match puts on the full-time screen: { buttons, draw }, or null.
  UI.after = (m) => FS.Road.after(m) || FS.Ladder.after(m);

  UI.result = function (ctx, app) {
    const m = app.match;
    dim(ctx, 0.78);
    const tl = R.leftTeam(); // the same way round as the scoreboard was
    const tr = 1 - tl;
    const a = m.teams[tl].def;
    const b = m.teams[tr].def;
    const w = m.winner;
    txt(ctx, 'FULL TIME', 640, 70, 64, '#ffffff', { italic: true });
    const head = w < 0 ? 'DRAW' : m.teams[w].def.full.toUpperCase() + ' WIN';
    txt(ctx, head, 640, 136, 40, w < 0 ? '#ffffff' : m.teams[w].def.c1, { italic: true });

    const panel = (def, x, score, won) => {
      ctx.fillStyle = def.c1;
      rr(ctx, x, 180, 330, 150, 14);
      ctx.fill();
      ctx.fillStyle = def.c2;
      ctx.fillRect(x, 316, 330, 6);
      txt(ctx, def.name, x + 165, 214, 30, R.ink(def.c1), { stroke: false });
      txt(ctx, String(score), x + 165, 276, 84, R.ink(def.c1), { stroke: false });
      if (won) R.emoji(ctx, '🏆', x + 290, 276, 44);
    };
    panel(a, 250, m.score[tl], w === tl);
    panel(b, 700, m.score[tr], w === tr);
    txt(ctx, '–', 640, 262, 70, '#ffffff', { stroke: false });
    if (m.pens) txt(ctx, 'PENS ' + m.pens.n[tl] + '-' + m.pens.n[tr], 640, 312, 24, '#ffe600', { stroke: false });
    else if (m.period) txt(ctx, 'EXTRA TIME', 640, 312, 20, '#ffe600', { stroke: false });

    const rows = [
      ['Shots', 'shots'], ['Keeper saves', 'saves'], ['Steals', 'steals'], ['Defenders skilled', 'skills'], ['Fights won', 'fights'], ['Yellow cards', 'yellow'], ['Red cards', 'red'],
    ];
    ctx.fillStyle = 'rgba(10,10,18,0.85)';
    rr(ctx, 250, 350, 780, 250, 14);
    ctx.fill();
    rows.forEach((r, i) => {
      const y = 374 + i * 34;
      if (i % 2 === 0) {
        ctx.fillStyle = 'rgba(255,255,255,0.06)';
        ctx.fillRect(262, y - 16, 756, 32);
      }
      txt(ctx, String(m.stats[tl][r[1]]), 415, y, 26, '#ffffff', { stroke: false });
      txt(ctx, r[0], 640, y, 18, 'rgba(255,255,255,0.75)', { stroke: false, font: SANS });
      txt(ctx, String(m.stats[tr][r[1]]), 865, y, 26, '#ffffff', { stroke: false });
    });
    if (FS.Lobby && FS.Room.on) return FS.Lobby.result(ctx);
    const kb = !touch();
    const bm = UI.after(m);
    if (bm) {
      bm.draw(ctx, app.t); // over the figures: the prizes, or the boss gloating
      button(ctx, 'rematch', bm.buttons[0].label + (kb ? ' · ENTER' : ''), '#ffe600', '#111111', 26);
      button(ctx, 'menu', bm.buttons[1].label + (kb ? ' · ESC' : ''), '#2a2a3a', '#ffffff', 26);
      return;
    }
    button(ctx, 'rematch', app.asked ? 'ASKED' + '.'.repeat(1 + (Math.floor(app.t * 2) % 3)) : kb ? 'REMATCH · ENTER' : 'REMATCH', '#ffe600', '#111111');
    button(ctx, 'menu', kb ? 'MENU · ESC' : 'MENU', '#2a2a3a', '#ffffff');
  };
})();
