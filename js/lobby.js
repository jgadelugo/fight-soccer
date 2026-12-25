'use strict';
// Fight Soccer — the screens of the family room: START and JOIN with their form, the lobby, the
// setup choices and what is drawn over a family match. js/room.js talks to the server.
// Thumb targets are at least 92 units high: 48 CSS px on a 667x375 phone.
(function () {
  const FS = window.FS;
  const R = FS.Render;
  const UI = FS.UI;
  const Room = FS.Room;
  const txt = R.txt;
  const rr = R.rr;
  const SANS = 'Arial, "Helvetica Neue", sans-serif';
  const Lobby = (FS.Lobby = {
    page: 'lobby', // lobby | setup | items
    renaming: false,
    ask: '', // which form is up before we are in a game: '', 'start', 'join' or 'name'
  });

  // ---------------------------------------------------------------- buttons
  // Buttons are listed as they are drawn, and a tap looks through the list.
  let buttons = [];
  let shareAt = null; // where SHARE is drawn: it needs a real click, see Lobby.click
  let shareDown = false; // the finger went down on it too
  let copied = 0;
  Lobby.begin = () => {
    buttons = [];
    shareAt = null;
  };
  function button(ctx, x, y, w, h, label, fill, fg, size, run, note) {
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    rr(ctx, x + 3, y + 5, w, h, 14);
    ctx.fill();
    ctx.fillStyle = fill;
    rr(ctx, x, y, w, h, 14);
    ctx.fill();
    ctx.strokeStyle = '#111111';
    ctx.lineWidth = 4;
    ctx.stroke();
    txt(ctx, label, x + w / 2, y + h / 2 + (note ? -size * 0.42 : 1), size, fg, { italic: true, stroke: false });
    if (note) txt(ctx, note, x + w / 2, y + h / 2 + (h > 130 ? 38 : 24), h > 130 ? 24 : 20, fg, { stroke: false, font: SANS });
    if (run) buttons.push({ x, y, w, h, run });
  }
  const onShare = (x, y) => !!shareAt && x >= shareAt.x && x <= shareAt.x + shareAt.w && y >= shareAt.y && y <= shareAt.y + shareAt.h;
  Lobby.tap = function (x, y) {
    shareDown = onShare(x, y);
    const b = buttons.find((q) => x >= q.x && x <= q.x + q.w && y >= q.y && y <= q.y + q.h);
    if (!b) return false;
    buttons = []; // one tap, one action, even before the next frame is drawn
    b.run();
    return true;
  };
  const YELLOW = '#ffe600';
  const DARK = '#2a2a3a';
  const click = (fn) => () => {
    FS.Audio.sfx('menu');
    fn();
  };
  const send = (msg) => click(() => Room.send(msg));

  function backdrop(ctx) {
    ctx.drawImage(FS.Venues.get('par'), 0, 0, FS.W, FS.H);
    ctx.fillStyle = 'rgba(8,6,16,0.76)';
    ctx.fillRect(0, 0, FS.W, FS.H);
  }
  const leave = () => FS.App.toTitle();
  const dots = () => '.'.repeat(1 + (Math.floor(Date.now() / 500) % 3));
  const short = (s, n) => (s.length > n ? s.slice(0, n - 1) + '…' : s);

  // ---------------------------------------------------------------- the form
  // A real form, so that a phone brings up its keyboard. It sits at the top of
  // the screen, clear of that keyboard.
  const WHY = {
    code: 'No game has that code. Check it with whoever started the game.',
    gone: 'That game is over. Start a new one, or join with a new code.',
    full: 'That game is full. Try again when somebody leaves.',
    busy: 'All the games are taken right now. Try again in a few minutes.',
    many: 'You started a few games just now. Wait a minute, or join one of them.',
    version: 'This page is out of date. Reload it, then try again.',
    elsewhere: 'You are playing in another tab or window now.',
  };
  let form = null;
  let shownAt = 0;
  function makeForm() {
    form = document.createElement('form');
    form.id = 'join';
    form.autocomplete = 'off';
    form.noValidate = true;
    form.innerHTML =
      '<div class="jt"></div>' +
      '<div class="jr">' +
      '<label class="jn">YOUR NAME<input id="jName" maxlength="12" enterkeyhint="next" autocapitalize="characters" spellcheck="false"></label>' +
      '<label class="jc">CODE<input id="jCode" maxlength="400" enterkeyhint="go" autocapitalize="characters" autocomplete="off" autocorrect="off" spellcheck="false"></label>' +
      '<button class="go" type="submit"></button>' +
      '<button class="no" type="button"></button>' +
      '</div>' +
      '<div class="jm" role="alert"></div>';
    document.body.appendChild(form);
    // The game listens for keys on the window and swallows Space, Enter and Backspace.
    for (const type of ['keydown', 'keyup']) {
      form.addEventListener(type, (e) => {
        e.stopPropagation();
        if (type === 'keydown' && e.key === 'Escape') cancel();
      });
    }
    form.addEventListener('pointerdown', (e) => e.stopPropagation());
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      if (performance.now() - shownAt > 400) submit(); // not the tap that opened it
    });
    form.querySelector('.no').addEventListener('click', () => {
      if (performance.now() - shownAt > 400) cancel();
    });
    form.querySelector('#jCode').addEventListener('input', (e) => {
      // typed or pasted spaces and dashes go; the caret stays after the same letter
      const el = e.target;
      const at = Room.clean(el.value.slice(0, el.selectionStart)).length;
      el.value = Room.spaced(Room.clean(el.value));
      const pos = at + (at > 3 ? 1 : 0);
      el.setSelectionRange(pos, pos);
    });
  }
  function note(s) {
    form.querySelector('.jm').textContent = s;
  }
  function submit() {
    const name = form.querySelector('#jName').value.trim().slice(0, 12);
    const code = Room.clean(form.querySelector('#jCode').value);
    if (!name) return note('Type your name first.');
    if (Lobby.renaming || Lobby.ask === 'name') {
      Room.name = name;
      Room.save();
      if (Lobby.renaming) Room.send({ t: 'name', name });
      Lobby.renaming = false;
      Lobby.ask = '';
      asked = true;
    } else {
      const start = Lobby.ask === 'start';
      if (!start && code.length < 6) return note('The code is 6 letters and numbers. Whoever started the game has it.');
      if (!start && !Room.isCode(code)) return note(WHY.code);
      Room.name = name;
      if (!start) {
        Room.in = false; // typed: not coming back by itself
        Room.code = code;
      }
      FS.Audio.sfx('ok');
      Room.join(start);
      Lobby.sync(); // now, or a very quick 'no' would leave the form as it was
    }
    if (document.activeElement) document.activeElement.blur();
  }
  function cancel() {
    FS.Audio.sfx('back');
    if (document.activeElement) document.activeElement.blur();
    if (Lobby.renaming) Lobby.renaming = false;
    else {
      Lobby.ask = '';
      asked = true;
    }
  }
  // Not in a game, and not on the way into one.
  const outside = () => Room.status === 'off' || (Room.status === 'refused' && Room.why !== 'slow');
  let asked = false; // the reason for a refusal has been read
  // START and JOIN, before anybody is in a game.
  function start() {
    if (!Room.name) return (Lobby.ask = 'start');
    Room.join(true);
  }
  function choosePage(ctx) {
    button(ctx, 20, 10, 200, 92, '◀ BACK', DARK, '#ffffff', 30, click(leave));
    txt(ctx, 'PLAY TOGETHER', 640, 150, 80, YELLOW, { italic: true });
    const why = Room.status === 'refused' && !asked ? WHY[Room.why] || 'The game said no.' : '';
    txt(ctx, why || 'Up to 8 people, each on their own phone.', 640, 226, 28, why ? '#ff9a8a' : '#ffffff', { stroke: false, font: SANS });
    button(ctx, 120, 300, 500, 170, 'START NEW GAME', YELLOW, '#111111', 54, click(start), 'you get a code for the others');
    button(ctx, 660, 300, 500, 170, 'JOIN GAME', '#5cc8ff', '#111111', 54, click(() => (Lobby.ask = 'join')), 'with a code from somebody');
    // Another tab took the seat: this brings it back here.
    if (Room.status === 'refused' && Room.why === 'elsewhere') button(ctx, 390, 510, 500, 110, 'PLAY HERE', '#6dfc9a', '#111111', 44, click(() => Room.join()));
    else if (Room.name) button(ctx, 440, 520, 400, 96, 'YOU ARE ' + short(Room.name, 12), DARK, '#ffffff', 28, click(() => (Lobby.ask = 'name')), 'tap to change');
  }

  function wantForm() {
    if (FS.App.state !== 'room') return '';
    if (outside()) {
      if (Room.status === 'refused' && Room.why === 'code' && !asked) Lobby.ask = 'join';
      return Lobby.ask;
    }
    asked = false;
    Lobby.ask = '';
    return Lobby.renaming && Room.status === 'in' ? 'name' : '';
  }
  let kind = '';
  // The form is filled in afresh the next time it is looked at.
  Lobby.refresh = () => (kind = '?');
  // Once a frame: the form is there only while it is wanted.
  Lobby.sync = function () {
    const want = wantForm();
    if (want === kind) return;
    kind = want;
    if (!want) {
      if (form) form.style.display = 'none';
      return;
    }
    if (!form) makeForm();
    const rename = want === 'name';
    const code = want === 'join';
    form.style.display = 'block';
    shownAt = performance.now();
    form.querySelector('.jt').textContent = rename ? 'CHANGE YOUR NAME' : code ? 'JOIN GAME' : 'START NEW GAME';
    form.querySelector('.jc').style.display = code ? '' : 'none';
    form.querySelector('.go').textContent = rename ? 'SAVE' : code ? 'JOIN' : 'START';
    form.querySelector('.no').textContent = rename ? 'CANCEL' : 'BACK';
    form.querySelector('#jName').value = Room.name;
    // Yesterday's code is of no use: only one from a link, or one just refused.
    const refused = Room.status === 'refused' && Room.why === 'code' && !asked;
    form.querySelector('#jCode').value = Room.spaced(Room.link || refused ? Room.code : '');
    note(code && refused ? WHY.code : '');
    if (!(FS.Touch && FS.Touch.on)) form.querySelector(code && Room.name ? '#jCode' : '#jName').focus();
  };

  // ---------------------------------------------------------------- setup rows
  const mmss = (s) => Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
  const step = (c, k, n, skip) => {
    let v = (c[k] + 1) % n;
    if (v === skip) v = (v + 1) % n;
    return { t: 'set', k, v };
  };
  const ROWS = [
    ['STREET', (c) => FS.VENUES[FS.VENUE_ORDER[c.venue]].name, (c) => step(c, 'venue', FS.VENUE_ORDER.length)],
    ['LEFT CREW', (c) => FS.TEAMS[c.t1].name, (c) => step(c, 't1', FS.TEAMS.length, c.t2)],
    ['RIGHT CREW', (c) => FS.TEAMS[c.t2].name, (c) => step(c, 't2', FS.TEAMS.length, c.t1)],
    ['CPU LEVEL', (c) => UI.DIFFS[c.diff].toUpperCase(), (c) => step(c, 'diff', UI.DIFFS.length)],
    ['LENGTH', (c) => mmss(UI.LENS[c.len]), (c) => step(c, 'len', UI.LENS.length)],
    ['IF TIED', (c) => UI.ENDS[c.end].name, (c) => step(c, 'end', UI.ENDS.length)],
    ['FIGHTS', (c) => UI.FIGHTS[c.fight].name, (c) => step(c, 'fight', UI.FIGHTS.length)],
    ['PLAYERS', (c) => UI.PLAYERS[c.stars], (c) => step(c, 'stars', UI.PLAYERS.length)],
    ['GOAL REPLAY', (c) => (c.replay ? 'ON' : 'OFF'), (c) => ({ t: 'set', k: 'replay', v: c.replay ? 0 : 1 })],
  ];
  const itemCount = (c) => FS.ITEM_KEYS.filter((k, i) => c.items & (1 << i)).length;

  function tile(ctx, i, label, value, run, can) {
    const x = 20 + (i % 3) * 420;
    const y = 118 + Math.floor(i / 3) * 148;
    ctx.fillStyle = can ? '#2a2a3a' : 'rgba(10,10,18,0.85)';
    rr(ctx, x, y, 400, 132, 14);
    ctx.fill();
    ctx.strokeStyle = can ? '#ffe600' : 'rgba(255,255,255,0.2)';
    ctx.lineWidth = 3;
    ctx.stroke();
    txt(ctx, label, x + 200, y + 34, 22, 'rgba(255,255,255,0.65)', { stroke: false });
    txt(ctx, value, x + 200, y + 86, value.length > 22 ? 22 : value.length > 16 ? 28 : 36, '#ffffff', { stroke: false });
    buttons.push({ x, y, w: 400, h: 132, run: can ? run : () => FS.Audio.sfx('back') });
  }
  function setupPage(ctx) {
    const d = Room.data;
    const c = d.c;
    const cap = Room.isCap() && d.st === 'lobby';
    button(ctx, 20, 10, 200, 92, '◀ BACK', DARK, '#ffffff', 30, click(() => (Lobby.page = 'lobby')));
    txt(ctx, 'MATCH SETUP', 640, 42, 48, YELLOW, { italic: true });
    txt(ctx, Room.isCap() ? 'Tap a box to change it' : Room.capName() + ' chooses these. YOU SHOOT AT is yours.', 640, 86, 22, '#ffffff', { stroke: false, font: SANS });
    ROWS.forEach((r, i) => tile(ctx, i, r[0], r[1](c), send(r[2](c)), cap));
    const n = itemCount(c);
    tile(ctx, 9, 'POWER-UPS', n ? n + ' of ' + FS.ITEM_KEYS.length + ' drop' : 'none drop', click(() => (Lobby.page = 'items')), true);
    tile(ctx, 10, 'YOU SHOOT AT', UI.SIDES[FS.App.side], click(() => FS.App.cycleSide()), true);
  }
  function itemsPage(ctx) {
    const c = Room.data.c;
    const cap = Room.isCap() && Room.data.st === 'lobby';
    button(ctx, 20, 10, 200, 92, '◀ BACK', DARK, '#ffffff', 30, click(() => (Lobby.page = 'setup')));
    txt(ctx, 'POWER-UPS', 640, 42, 48, YELLOW, { italic: true });
    txt(ctx, cap ? 'Tap to switch on or off' : Room.capName() + ' chooses these', 640, 86, 22, '#ffffff', { stroke: false, font: SANS });
    FS.ITEM_KEYS.forEach((k, i) => {
      const it = FS.ITEMS[k];
      const on = !!(c.items & (1 << i));
      const x = 20 + (i % 4) * 313;
      const y = 122 + Math.floor(i / 4) * 194;
      ctx.fillStyle = on ? '#2a2a3a' : 'rgba(0,0,0,0.6)';
      rr(ctx, x, y, 301, 182, 16);
      ctx.fill();
      ctx.strokeStyle = on ? it.color : 'rgba(255,255,255,0.22)';
      ctx.lineWidth = on ? 4 : 2;
      ctx.stroke();
      ctx.globalAlpha = on ? 1 : 0.4;
      R.emoji(ctx, it.icon, x + 150, y + 60, 68);
      ctx.globalAlpha = 1;
      txt(ctx, it.name, x + 150, y + 122, 28, on ? it.color : 'rgba(255,255,255,0.5)', { stroke: false });
      txt(ctx, on ? 'ON' : 'OFF', x + 150, y + 157, 24, on ? '#6dfc9a' : '#ff6b5a', { stroke: false });
      buttons.push({ x, y, w: 301, h: 182, run: cap ? send({ t: 'set', k: 'items', v: c.items ^ (1 << i) }) : () => FS.Audio.sfx('back') });
    });
  }

  // ---------------------------------------------------------------- the lobby
  function person(ctx, p, x, y, w, h) {
    const mine = p.id === Room.id;
    const col = FS.SEAT_COLS[p.col] || '#ffffff';
    ctx.fillStyle = mine ? 'rgba(46,44,66,0.96)' : 'rgba(10,10,18,0.9)';
    rr(ctx, x, y, w, h, 12);
    ctx.fill();
    ctx.strokeStyle = col;
    ctx.lineWidth = mine ? 6 : 3;
    ctx.stroke();
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.arc(x + 36, y + h / 2, 18, 0, FS.TAU);
    ctx.fill();
    ctx.globalAlpha = p.on ? 1 : 0.45;
    txt(ctx, p.name, x + 68, y + h / 2 - 12, 34, '#ffffff', { stroke: false, align: 'left' });
    const tags = [mine ? 'YOU · tap to rename' : '', p.id === Room.data.cap ? '★ CAPTAIN' : '', p.on ? '' : 'AWAY'].filter(Boolean);
    txt(ctx, tags.join('  ·  '), x + 68, y + h / 2 + 22, 20, p.on ? col : '#ff9a8a', { stroke: false, align: 'left' });
    ctx.globalAlpha = 1;
    if (mine) buttons.push({ x, y, w, h, run: click(() => (Lobby.renaming = true)) });
  }

  function column(ctx, t, x) {
    const d = Room.data;
    const me = Room.me();
    const open = d.st === 'lobby';
    const def = FS.TEAMS[t ? d.c.t2 : d.c.t1];
    const people = d.p.filter((p) => p.team === t);
    const mine = !!me && me.team === t;
    ctx.fillStyle = def.c1;
    rr(ctx, x, 114, 420, 92, 14);
    ctx.fill();
    ctx.fillStyle = def.c2;
    ctx.fillRect(x + 8, 195, 404, 6);
    txt(ctx, def.name, x + 210, 158, def.name.length > 9 ? 36 : 44, R.ink(def.c1), { stroke: false });
    if (mine && open) {
      button(ctx, x, 114, 92, 92, '◀', DARK, '#ffffff', 40, send({ t: 'crew', d: -1 }));
      button(ctx, x + 328, 114, 92, 92, '▶', DARK, '#ffffff', 40, send({ t: 'crew', d: 1 }));
    }
    for (let i = 0; i < 3; i++) {
      const y = 214 + i * 94;
      if (people[i]) person(ctx, people[i], x, y, 420, 86);
      else {
        ctx.strokeStyle = 'rgba(255,255,255,0.25)';
        ctx.lineWidth = 3;
        ctx.setLineDash([10, 9]);
        rr(ctx, x, y, 420, 86, 12);
        ctx.stroke();
        ctx.setLineDash([]);
        txt(ctx, people.length ? 'free place' : i === 0 ? 'nobody: the computer plays' : '', x + 210, y + 44, 24, 'rgba(255,255,255,0.45)', { stroke: false, font: SANS });
      }
    }
    const full = people.length >= 3;
    const can = open && !mine && !full;
    const label = mine ? 'YOUR TEAM' : full ? 'FULL' : 'JOIN ' + def.short;
    button(ctx, x, 502, 420, 96, label, can ? def.c1 : 'rgba(30,30,44,0.95)', can ? R.ink(def.c1) : 'rgba(255,255,255,0.5)', 40, can ? send({ t: 'team', team: t }) : null);
  }

  function lobbyPage(ctx) {
    const d = Room.data;
    const me = Room.me();
    const cap = Room.isCap();
    button(ctx, 20, 10, 200, 92, 'LEAVE', DARK, '#ffffff', 32, click(leave));
    button(ctx, 1060, 10, 200, 92, 'SETUP', '#5cc8ff', '#111111', 32, click(() => (Lobby.page = 'setup')));
    txt(ctx, 'CODE  ' + Room.spaced(Room.code), 640, 40, 58, YELLOW, { italic: true });
    txt(ctx, 'Others tap JOIN GAME at ' + location.host, 640, 88, 22, '#ffffff', { stroke: false, font: SANS });

    column(ctx, 0, 20);
    column(ctx, 1, 840);

    const watch = d.p.filter((p) => p.team < 0);
    ctx.fillStyle = 'rgba(10,10,18,0.85)';
    rr(ctx, 460, 114, 360, 376, 14);
    ctx.fill();
    txt(ctx, 'WATCHING', 640, 144, 28, '#ffffff', { italic: true, stroke: false });
    watch.slice(0, 8).forEach((p, i) => {
      const y = 190 + i * 38;
      const mine = p.id === Room.id;
      ctx.fillStyle = FS.SEAT_COLS[p.col] || '#ffffff';
      ctx.beginPath();
      ctx.arc(496, y, 10, 0, FS.TAU);
      ctx.fill();
      txt(ctx, p.name + (mine ? ' (YOU)' : '') + (p.id === d.cap ? ' ★' : '') + (p.on ? '' : ' · away'), 518, y + 1, 26, p.on ? '#ffffff' : 'rgba(255,255,255,0.45)', { stroke: false, align: 'left' });
    });
    if (!watch.length) txt(ctx, 'nobody', 640, 210, 22, 'rgba(255,255,255,0.45)', { stroke: false, font: SANS });
    if (UI.canShare() && watch.length < 6) {
      const done = performance.now() - copied < 2000 && copied;
      button(ctx, 480, 386, 320, 92, done ? 'LINK COPIED' : 'SHARE LINK', '#6dfc9a', '#111111', 36);
      shareAt = { x: 480, y: 386, w: 320, h: 92 };
    }
    const watching = !!me && me.team < 0;
    const canWatch = d.st === 'lobby' && !watching;
    button(ctx, 460, 502, 360, 96, watching ? 'YOU WATCH' : 'WATCH', canWatch ? DARK : 'rgba(30,30,44,0.95)', canWatch ? '#ffffff' : 'rgba(255,255,255,0.5)', 36, canWatch ? send({ t: 'team', team: -1 }) : null);

    const c = d.c;
    const n = itemCount(c);
    const left = [FS.VENUES[FS.VENUE_ORDER[c.venue]].name, mmss(UI.LENS[c.len]) + '  ·  CPU ' + UI.DIFFS[c.diff].toUpperCase()];
    const right = [UI.PLAYERS[c.stars], UI.FIGHTS[c.fight].name + (n ? '' : '  ·  no power-ups')];
    left.forEach((s, i) => txt(ctx, s, 24, 638 + i * 40, 24, '#ffffff', { stroke: false, align: 'left' }));
    right.forEach((s, i) => txt(ctx, s, 1256, 638 + i * 40, 24, '#ffffff', { stroke: false, align: 'right' }));
    if (d.st !== 'lobby') {
      txt(ctx, 'A MATCH IS ON' + dots(), 640, 648, 40, '#6dfc9a', { italic: true });
      txt(ctx, 'You are in for the next one.', 640, 690, 22, '#ffffff', { stroke: false, font: SANS });
    } else if (cap) {
      button(ctx, 430, 610, 420, 100, c.stars ? 'DRAFT ▶' : 'KICK OFF ▶', YELLOW, '#111111', 46, send({ t: 'go' }));
    } else {
      txt(ctx, 'waiting for ' + Room.capName() + ' to start' + dots(), 640, 660, 34, '#ffffff', { italic: true });
    }
  }

  // The whole screen while App.state is 'room'.
  Lobby.draw = function (ctx) {
    backdrop(ctx);
    if (outside()) {
      if (Lobby.ask) txt(ctx, Lobby.ask === 'join' ? 'Type your name and the code of the game.' : 'Type your name to start.', 640, 460, 34, '#ffffff', { stroke: false, font: SANS });
      else choosePage(ctx);
      return;
    }
    if (!Room.data || !Room.me()) {
      const slow = Room.status === 'refused';
      const head = slow ? 'TOO MANY WRONG CODES' : Room.status === 'lost' ? 'LOOKING FOR THE GAME' : Room.fresh ? 'STARTING A GAME' : 'JOINING';
      txt(ctx, head + (slow ? '' : dots()), 640, 270, 60, YELLOW, { italic: true });
      const line = slow ? 'Trying again in ' + Room.retryIn + ' s.' : Room.status === 'lost' ? 'Check your internet.' : Room.fresh ? 'This can take a few seconds.' : 'Code ' + Room.spaced(Room.code);
      txt(ctx, line, 640, 350, 30, '#ffffff', { stroke: false, font: SANS });
      button(ctx, 490, 480, 300, 100, 'CANCEL', DARK, '#ffffff', 36, click(leave));
      return;
    }
    if (Lobby.page === 'setup') setupPage(ctx);
    else if (Lobby.page === 'items') itemsPage(ctx);
    else lobbyPage(ctx);
    if (Room.trouble) UI.netNote(ctx, 'CONNECTION TROUBLE');
  };

  // Sharing needs a real click (a touch only counts once the finger lifts).
  Lobby.click = function (x, y) {
    if (!shareDown || !onShare(x, y)) return;
    shareDown = false;
    const url = location.origin + '/#' + Room.code;
    if (navigator.share) navigator.share({ title: 'Fight Soccer', text: 'Play Fight Soccer with us! Code ' + Room.spaced(Room.code), url }).catch(() => {});
    else navigator.clipboard.writeText(url).then(() => (copied = performance.now()), () => {});
  };

  // Keys on the room screens: back a page, or leave; ENTER starts for the captain.
  Lobby.keys = function (M) {
    if (M.back) {
      if (Lobby.page !== 'lobby') Lobby.page = Lobby.page === 'items' ? 'setup' : 'lobby';
      else leave();
    } else if (M.ok && Lobby.page === 'lobby' && Room.data && Room.data.st === 'lobby' && Room.isCap()) {
      Room.send({ t: 'go' });
    }
  };

  // ---------------------------------------------------------------- in a match
  function shade(ctx, a) {
    ctx.fillStyle = 'rgba(8,6,16,' + a + ')';
    ctx.fillRect(0, 0, FS.W, FS.H);
  }
  // Buttons side by side, centred.
  function row(ctx, y, list) {
    const w = 270;
    const x = 640 - (list.length * (w + 20) - 20) / 2;
    list.forEach((b, i) => button(ctx, x + i * (w + 20), y, w, 100, b[0], b[1], b[1] === DARK ? '#ffffff' : '#111111', 30, b[2]));
  }
  const muteButton = () => [FS.Audio.muted ? 'SOUND ON' : 'MUTE', DARK, () => FS.Audio.toggleMute()];
  const leaveButton = () => ['LEAVE', DARK, click(leave)];

  // The captain's pause, for everyone; or one person's own small menu.
  Lobby.pause = function (ctx, app) {
    shade(ctx, 0.86);
    const cap = Room.isCap();
    if (app.paused) {
      txt(ctx, 'PAUSED', 640, 170, 90, YELLOW, { italic: true });
      txt(ctx, cap ? 'Paused for everyone.' : Room.capName() + ' paused the match.', 640, 260, 30, '#ffffff', { stroke: false, font: SANS });
    } else {
      txt(ctx, 'MENU', 640, 170, 90, YELLOW, { italic: true });
      txt(ctx, 'The match goes on. Your player stands still.', 640, 260, 30, '#ffffff', { stroke: false, font: SANS });
    }
    const tips = [
      'PASS to a team-mate. No ball: SWITCH to a free player, or CALL for a pass.',
      'PUNCH starts a fight. The loser sits out, the winner gets a yellow.',
    ];
    tips.forEach((t, i) => txt(ctx, t, 640, 340 + i * 44, 24, 'rgba(255,255,255,0.8)', { stroke: false, font: SANS }));
    if (app.paused && cap) row(ctx, 510, [['RESUME', YELLOW, send({ t: 'pause' })], ['END MATCH', '#5cc8ff', send({ t: 'lobby' })], muteButton(), leaveButton()]);
    else if (app.paused) row(ctx, 510, [muteButton(), leaveButton()]);
    else row(ctx, 510, [['CARRY ON', YELLOW, click(() => (app.menu = false))], muteButton(), leaveButton()]);
  };

  Lobby.trouble = function (ctx) {
    shade(ctx, 0.6);
    txt(ctx, 'CONNECTION TROUBLE' + dots(), 640, 260, 60, YELLOW, { italic: true });
    txt(ctx, 'Getting you back in by itself.', 640, 340, 30, '#ffffff', { stroke: false, font: SANS });
    txt(ctx, 'The match goes on: the computer plays for you until then.', 640, 386, 24, 'rgba(255,255,255,0.85)', { stroke: false, font: SANS });
    button(ctx, 505, 480, 270, 100, 'LEAVE', DARK, '#ffffff', 32, click(leave));
  };

  Lobby.result = function (ctx) {
    if (Room.trouble) {
      txt(ctx, 'CONNECTION TROUBLE' + dots(), 640, 660, 34, '#ffffff', { italic: true });
      button(ctx, 1040, 608, 220, 100, 'LEAVE', DARK, '#ffffff', 30, click(leave));
    } else if (Room.isCap()) {
      button(ctx, 300, 608, 320, 100, 'REMATCH', YELLOW, '#111111', 36, send({ t: 'go' }));
      button(ctx, 660, 608, 320, 100, 'LOBBY', '#5cc8ff', '#111111', 36, send({ t: 'lobby' }));
    } else {
      txt(ctx, 'waiting for ' + Room.capName() + dots(), 640, 660, 34, '#ffffff', { italic: true });
      button(ctx, 1040, 608, 220, 100, 'LEAVE', DARK, '#ffffff', 30, click(leave));
    }
  };
})();
