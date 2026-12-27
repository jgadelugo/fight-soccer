'use strict';
// Fight Soccer — Road to Legend: choosing a rivalry and looking back on it, part
// of FS.CareerView. docs/legends/career-interface.md
(function () {
  const FS = window.FS;
  const C = FS.CareerCards;
  const V = FS.CareerView;
  const K = V.kit;
  const { SANS, MIN, YELLOW, GREEN, RED, PINK, SOFT, POS, HEAT, box, panel, say, lines, wrap, shout, person, special } = C;
  const { S, SCREENS, item, main, backItem, send, moved, cancel, ask, mine, rivalName, rays, backdrop, dim, title, bright, scoreOf } = K;
  const R = () => FS.Render;

  // ---------------------------------------------------------------- origin
  function originCard(ctx, o, b, hot) {
    const { x, y, w, h } = b;
    const k = o.origin.kit;
    box(ctx, x + 4, y + 6, w, h, 'rgba(0,0,0,0.5)');
    box(ctx, x, y, w, h, hot ? '#2e2a52' : '#1c1a32');
    ctx.save();
    ctx.clip();
    ctx.fillStyle = k.c1;
    ctx.fillRect(x, y, w, 76);
    ctx.fillStyle = k.c2;
    ctx.fillRect(x, y + 76, w, 7);
    rays(ctx, x + w / 2, y + 220, 190, 'rgba(255,255,255,0.05)', hot ? S.t : 0);
    ctx.restore();
    say(ctx, o.origin.name.toUpperCase(), x + w / 2, y + 40, 48, R().ink(k.c1), w - 24, { italic: true });
    person(ctx, o.captain, x + w / 2, y + 300, 2.3, k, hot ? 'cheer' : 'idle', S.t + o.captain.num);
    say(ctx, o.captain.n.toUpperCase(), x + w / 2, y + 336, 36, '#ffffff', w - 24, { italic: true });
    say(ctx, o.origin.crew, x + w / 2, y + 372, 24, bright(k), w - 24);
    box(ctx, x + 10, y + 396, w - 20, 130, 'rgba(255,80,60,0.16)', 'rgba(255,107,90,0.6)', 2);
    person(ctx, o.rivalCaptain, x + 50, y + 514, 1.1, o.rival.kit, 'guard', S.t);
    say(ctx, 'RIVAL', x + 188, y + 418, 22, RED, 178);
    say(ctx, o.rival.name.toUpperCase(), x + 188, y + 456, 34, '#ffffff', 178, { italic: true });
    say(ctx, o.rivalCaptain.n, x + 188, y + 496, 24, YELLOW, 178);
    box(ctx, x, y, w, h, null, hot ? YELLOW : 'rgba(255,255,255,0.22)', hot ? 5 : 2);
  }
  const FRIENDS = 10; // on one page
  const friends = () => S.extra.friends || [];
  const friendBox = (i) => [86 + (i % 5) * 224, 168 + Math.floor(i / 5) * 196, 212, 178];
  // Fourteen crews are seven rivalries: which one, then which side of it.
  const pairs = () => {
    const list = S.extra.origins || [];
    return Array.from({ length: Math.floor(list.length / 2) }, (_, i) => [list[i * 2], list[i * 2 + 1]]);
  };
  const pairBox = (i) => [16 + (i % 4) * 314, 92 + Math.floor(i / 4) * 272, 302, 260];
  const sideBox = (i) => [306 + i * 372, 92, 296, 536];
  function tileSkin(ctx, b, hot) {
    box(ctx, b.x + 4, b.y + 6, b.w, b.h, 'rgba(0,0,0,0.5)');
    box(ctx, b.x, b.y, b.w, b.h, hot ? '#2e2a52' : '#1c1a32', hot ? YELLOW : 'rgba(255,255,255,0.22)', hot ? 5 : 2);
  }
  function pairTile(ctx, p, b, hot) {
    tileSkin(ctx, b, hot);
    const cx = b.x + b.w / 2;
    p.forEach((o, i) => {
      const x = cx + (i ? 74 : -74);
      const k = o.origin.kit;
      box(ctx, x - 68, b.y + 10, 136, 8, k.c1, null, 0, 4);
      person(ctx, o.captain, x, b.y + 160, 1.35, k, hot ? 'cheer' : 'idle', S.t + o.captain.num);
      say(ctx, o.origin.name.toUpperCase(), x, b.y + 192, 30, bright(k), 140, { italic: true });
      say(ctx, o.origin.crew, x, b.y + 228, MIN, '#ffffff', 142, { font: SANS });
    });
    say(ctx, 'VS', cx, b.y + 96, 34, YELLOW, 44, { italic: true });
  }
  function homeTile(ctx, b, hot) {
    tileSkin(ctx, b, hot);
    const cx = b.x + b.w / 2;
    R().emoji(ctx, '🏠', cx, b.y + 78, 76);
    say(ctx, 'A HOME', cx, b.y + 158, 40, YELLOW, b.w - 20, { italic: true });
    say(ctx, 'OF YOUR OWN', cx, b.y + 200, 34, YELLOW, b.w - 20, { italic: true });
    say(ctx, 'Name it, dress it', cx, b.y + 236, 22, SOFT, b.w - 20, { font: SANS });
  }

  // ---- a home of your own
  const kits = () => (FS.Career && FS.Career.KITS) || [];
  const clean = (s, max) => (FS.Career && FS.Career.cleanName ? FS.Career.cleanName(s, max) : String(s).trim().slice(0, max));
  // Whoever stands in the kit: nobody in particular.
  const model = { id: '', n: '', num: 9, pos: 'fwd', star: { look: {} } };
  const FIELDS = [['name', 'PLACE', 12], ['crew', 'CREW', 18], ['rival', 'PLACE', 12], ['rivalCrew', 'CREW', 18]];
  // What is still wrong with the form, or '' when it can be used.
  function missing(m) {
    const names = {};
    for (const [key, what, max] of FIELDS) {
      const whose = key.startsWith('rival') ? 'THEIR ' : 'YOUR ';
      names[key] = clean(m[key], max);
      if (!String(m[key]).trim()) return whose + what + ' NEEDS A NAME';
      if (!names[key]) return 'TRY ANOTHER WORD FOR ' + whose + what;
    }
    const same = (a, b) => names[a].toLowerCase() === names[b].toLowerCase();
    if (same('name', 'rival')) return 'TWO PLACES, TWO NAMES';
    if (same('crew', 'rivalCrew')) return 'TWO CREWS, TWO NAMES';
    return m.kit === m.rivalKit ? 'PICK TWO DIFFERENT KITS' : '';
  }
  const made = () => {
    const m = S.making;
    const out = { kit: m.kit, rivalKit: m.rivalKit };
    for (const [key, , max] of FIELDS) out[key] = clean(m[key], max);
    return out;
  };
  const columnX = (side) => (side ? 662 : 16);
  function formItems() {
    const m = S.making;
    const out = [backItem()];
    FIELDS.forEach(([key, what, max], i) => {
      const side = i > 1 ? 1 : 0;
      const b = [columnX(side), i % 2 ? 260 : 154, 602, 64];
      const label = (side ? 'THEIR ' : 'YOUR ') + what;
      const hint = { name: 'e.g. Sevilla', crew: 'e.g. Night Owls', rival: 'e.g. Cadiz', rivalCrew: 'e.g. Sardines' }[key];
      const field = { key, max, hint, get: () => m[key], set: (s) => (m[key] = s) };
      const draw = (ctx, it) => box(ctx, it.x, it.y, it.w, it.h, '#f4f1e8', '#111111', 3, 10); // the real input sits on top
      out.push(item('field:' + key, b[0], b[1], b[2], b[3], label, () => focusField(key), { field, draw, first: i === 0 }));
    });
    [0, 1].forEach((side) => {
      const own = side ? 'rivalKit' : 'kit';
      const other = m[side ? 'kit' : 'rivalKit'];
      kits().slice(0, 8).forEach((kit, k) => {
        const x = columnX(side) + (k % 4) * 152;
        const y = 372 + Math.floor(k / 4) * 114;
        const pick = () => {
          m[own] = k;
          moved(own + ':' + k, 'menu');
        };
        const draw = (ctx, it, hot) => {
          const on = m[own] === k;
          box(ctx, it.x, it.y, it.w, it.h, on ? '#3a3666' : '#1c1a32', hot ? YELLOW : on ? GREEN : 'rgba(255,255,255,0.22)', hot || on ? 5 : 2);
          ctx.save();
          if (it.off) ctx.globalAlpha = 0.3;
          // The two colours, big, beside somebody wearing them.
          box(ctx, it.x + 78, it.y + 14, 56, 46, kit.c1, '#111111', 3, 8);
          box(ctx, it.x + 78, it.y + 62, 56, 30, kit.c2, '#111111', 3, 8);
          person(ctx, model, it.x + 40, it.y + it.h - 7, 0.95, kit, on ? 'cheer' : 'idle', S.t + k);
          ctx.restore();
          if (on) say(ctx, '✓', it.x + 18, it.y + 22, 30, GREEN, 30);
          if (it.off) say(ctx, 'TAKEN', it.x + it.w / 2, it.y + it.h / 2, 24, '#ffffff', it.w - 8);
        };
        out.push(item(own + ':' + k, x, y, 146, 106, 'KIT ' + (k + 1), pick, { off: other === k, draw }));
      });
    });
    const wrong = missing(m);
    out.push(main('ready', 240, 628, 800, 80, wrong || 'DONE ▶', () => ask({ i: -1 }), { off: !!wrong, first: false, size: 34 }));
    return out;
  }

  function originItems() {
    const list = S.extra.origins || [];
    const replace = !!S.extra.replace;
    if (S.pick !== null) {
      const { i, bring } = S.pick;
      const go = replace ? 'ERASE AND START' : "LET'S GO!";
      const start = () => send(Object.assign({ a: 'start', origin: i < 0 ? { custom: made() } : list[i].origin.id }, S.sel && { friend: S.sel }));
      if (!bring) {
        const on = friends().length ? () => ask({ i, bring: true }) : start;
        return [
          item('no', 220, 590, 360, 72, 'NOT YET', cancel, { first: replace }),
          main('yes', 700, 590, 360, 72, friends().length ? 'NEXT ▶' : go, on, { first: !replace, size: 34 }),
        ];
      }
      const out = [];
      const kit = i < 0 ? kits()[S.making.kit] : list[i].origin.kit;
      const n = Math.ceil(friends().length / FRIENDS);
      friends().slice((S.page % n) * FRIENDS, ((S.page % n) + 1) * FRIENDS).forEach((c, k) => {
        const b = friendBox(k);
        const pick = () => {
          S.sel = S.sel === c.id ? null : c.id;
          moved('friend:' + c.id);
        };
        out.push(item('friend:' + c.id, b[0], b[1], b[2], b[3], c.n, pick, { first: k === 0 && !S.sel, draw: (ctx, it, hot) => C.tile(ctx, c, it.x, it.y, it.w, it.h, { kit, hot, edge: S.sel === c.id ? GREEN : null, t: S.t }) }));
      });
      out.push(item('no', 86, 590, 260, 76, 'NOT YET', cancel));
      if (n > 1) out.push(item('more', 366, 590, 250, 76, 'MORE ' + ((S.page % n) + 1) + '/' + n + ' ▶', () => ((S.page = (S.page + 1) % n), moved('more', 'menu'))));
      const who = friends().find((c) => c.id === S.sel);
      const label = who ? (replace ? 'ERASE, START WITH ' : 'START WITH ') + who.n.toUpperCase() : replace ? 'ERASE AND START ALONE' : 'START ALONE';
      out.push(main('yes', 636, 590, 558, 76, label, start, { first: !!who, size: 34 }));
      return out;
    }
    if (S.making) return formItems();
    if (S.pair >= 0) {
      return [backItem()].concat(pairs()[S.pair].map((o, i) => {
        const b = sideBox(i);
        const n = S.pair * 2 + i;
        return item('origin:' + o.origin.id, b[0], b[1], b[2], b[3], o.origin.name, () => ask({ i: n }), { first: i === 0, draw: (ctx, it, hot) => originCard(ctx, o, it, hot) });
      }));
    }
    const out = [backItem()];
    pairs().forEach((p, i) => {
      const b = pairBox(i);
      const pick = () => {
        S.pair = i;
        moved('', 'ok');
      };
      out.push(item('pair:' + p[0].origin.id, b[0], b[1], b[2], b[3], p[0].origin.name + ' v ' + p[1].origin.name, pick, { first: i === 0, draw: (ctx, it, hot) => pairTile(ctx, p, it, hot) }));
    });
    const b = pairBox(pairs().length);
    const make = () => {
      S.making = { name: '', crew: '', kit: 0, rival: '', rivalCrew: '', rivalKit: 1 };
      moved('field:name');
    };
    out.push(item('custom', b[0], b[1], b[2], b[3], 'A HOME OF YOUR OWN', make, { draw: homeTile }));
    return out;
  }
  // What a new career takes away, and what it cannot.
  // S.extra.replace: that career, by name. The Classic one is never among what goes.
  const goes = () => 'This replaces ' + S.extra.replace + ': its crew, levels and story.';
  const stays = () => 'Your album, your cups and your Legends stay' + (S.extra.classic ? ', and so does your Classic career.' : '.');
  // gone: an older one, kept since the start before this, that now goes for good.
  const gone = () => 'Gone for good: ' + S.extra.gone + ' that you replaced before.';
  const start = () =>
    S.extra.broken ? 'Your saved Rookie career could not be read. A new one takes its place, and it is put aside.' : S.extra.replace ? goes() + ' ' + (S.extra.gone ? gone() : stays())
      : S.extra.classic === 'broken' ? 'Your Classic career could not be read. It stays as it is, and this one goes beside it.' : S.extra.classic ? 'A new Rookie career. Your Classic career stays as it is.' : '';
  function originBg(ctx) {
    backdrop(ctx, '#ff7a1a');
    if (S.making) {
      title(ctx, 'A HOME OF YOUR OWN', 900);
      [0, 1].forEach((side) => {
        const x = columnX(side);
        const color = side ? RED : GREEN;
        panel(ctx, x - 6, 84, 614, 528, color);
        say(ctx, side ? 'THE OTHER SIDE' : 'YOU', x + 301, 106, 30, color, 580, { italic: true });
        say(ctx, 'PLACE', x, 137, 22, SOFT, 200, { align: 'left' });
        say(ctx, 'CREW', x, 243, 22, SOFT, 200, { align: 'left' });
        say(ctx, 'KIT', x, 349, 22, SOFT, 200, { align: 'left' });
      });
      return;
    }
    title(ctx, S.pair >= 0 ? 'WHICH SIDE ARE YOU ON?' : 'PICK YOUR RIVALRY', 1060);
    const warn = start() ? start() : S.pair >= 0 ? 'The other one becomes your rival. For good.' : 'Pick one of seven, or make your own.';
    say(ctx, warn, 640, 674, 26, S.extra.broken || S.extra.replace ? PINK : SOFT, 1220, { font: SANS });
  }
  function originConfirm(ctx) {
    dim(ctx, 0.9);
    panel(ctx, 60, 30, 1160, 660, YELLOW);
    if (S.pick.bring) {
      shout(ctx, 'BRING A FRIEND?', 640, 84, 58, 1000);
      say(ctx, 'One star from your album can start with you. Tap one, or go alone.', 640, 136, 24, '#ffffff', 1100, { font: SANS });
      if (S.extra.replace) say(ctx, goes() + ' ' + (S.extra.gone ? gone() : stays()), 640, 572, 22, PINK, 1120, { font: SANS });
      return;
    }
    if (S.pick.i < 0) {
      const m = made();
      shout(ctx, m.name.toUpperCase() + ' v ' + m.rival.toUpperCase(), 640, 90, 60, 1080);
      [[m.crew, kits()[m.kit], 370, 'YOUR CREW', GREEN, 'cheer'], [m.rivalCrew, kits()[m.rivalKit], 910, 'YOUR RIVALS', RED, 'guard']].forEach((p) => {
        say(ctx, p[3], p[2], 170, 30, p[4], 440);
        person(ctx, model, p[2], 430, 2.6, p[1], p[5], S.t);
        say(ctx, p[0].toUpperCase(), p[2], 476, 46, '#ffffff', 460, { italic: true });
      });
    } else {
      const list = S.extra.origins;
      const o = list[S.pick.i];
      shout(ctx, o.origin.name.toUpperCase() + ' v ' + o.rival.name.toUpperCase(), 640, 82, 56, 1000);
      [[o.captain, o.origin, 370, 'YOUR CAPTAIN', GREEN, 'cheer'], [o.rivalCaptain, o.rival, 910, 'YOUR RIVAL', RED, 'guard']].forEach((p) => {
        const c = p[0];
        say(ctx, p[3], p[2], 134, 28, p[4], 440);
        person(ctx, c, p[2], 348, 2.1, p[1].kit, p[5], S.t + c.num);
        say(ctx, c.n.toUpperCase(), p[2], 386, 44, '#ffffff', 440, { italic: true });
        special(ctx, c, p[2], 428, 28, YELLOW, 440);
        wrap(ctx, c.special.tip, p[2], 464, 22, '#ffffff', 440, 2);
      });
    }
    say(ctx, 'VS', 640, 270, 76, YELLOW, 100, { italic: true, stroke: '#111111' });
    if (S.extra.replace) {
      say(ctx, goes(), 640, 532, 24, PINK, 1100, { font: SANS });
      say(ctx, S.extra.gone ? gone() : stays(), 640, 562, 24, S.extra.gone ? PINK : GREEN, 1100, { font: SANS });
    }
  }
  // Back goes up one step of the choosing.
  function originBack() {
    if (!S.making && S.pair < 0) return send({ a: 'back' });
    S.making = null;
    S.pair = -1;
    moved('', 'back');
  }

  // ---------------------------------------------------------------- typing
  // Real inputs laid over the canvas, as js/workshop.js does, so that a phone
  // brings up its own keyboard. They exist only while the form is on screen.
  const inputs = {};
  function makeInput(key) {
    const el = document.createElement('input');
    el.className = 'lgfield';
    el.type = 'text';
    el.autocomplete = 'off';
    el.spellcheck = false;
    el.setAttribute('autocorrect', 'off');
    el.setAttribute('enterkeyhint', 'done');
    const o = { el, field: null, before: '', st: '' };
    el.addEventListener('focus', () => {
      o.before = el.value;
      S.focus = 'field:' + key;
      if (FS.Input && FS.Input.menu) FS.Input.menu.ok = false;
      fields(); // on a phone it jumps to the top, clear of the keyboard
    });
    el.addEventListener('input', () => o.field.set(el.value));
    el.addEventListener('blur', () => fields());
    // Typing must not move players, mute the game or leave the screen.
    el.addEventListener('keydown', (e) => {
      e.stopPropagation();
      if (e.key === 'Escape') {
        e.preventDefault();
        el.value = o.before;
        o.field.set(o.before);
        el.blur();
      } else if (e.key === 'Enter' && !e.isComposing) {
        e.preventDefault();
        o.field.set(el.value);
        el.blur();
        // On to the next empty one, or the button.
        const i = FIELDS.findIndex((f) => f[0] === key);
        const next = FIELDS.slice(i + 1).find((f) => S.making && !S.making[f[0]]);
        S.focus = next ? 'field:' + next[0] : 'ready';
        S.keys = true;
      }
    });
    document.body.appendChild(el);
    return o;
  }
  function focusField(key) {
    S.focus = 'field:' + key;
    fields();
    if (inputs[key]) inputs[key].el.focus();
  }
  // Puts every input over its box, and takes away the ones with no box.
  let fitting = false;
  function fields() {
    if (fitting) return; // removing a focused input blurs it, which comes back here
    fitting = true;
    const wanted = {};
    if (S.screen === 'origin' && S.making && S.pick === null && !S.sent) {
      for (const b of formItems()) if (b.field) wanted[b.field.key] = b;
    }
    for (const key in inputs) {
      if (wanted[key]) continue;
      const el = inputs[key].el;
      delete inputs[key];
      if (el.blur) el.blur();
      if (el.remove) el.remove();
    }
    const canvas = Object.keys(wanted).length && document.getElementById('game');
    if (canvas) {
      const r = canvas.getBoundingClientRect();
      const k = r.width / FS.W;
      for (const key in wanted) {
        const b = wanted[key];
        const o = inputs[key] || (inputs[key] = makeInput(key));
        const el = o.el;
        o.field = b.field;
        el.maxLength = b.field.max;
        el.placeholder = b.field.hint;
        const on = document.activeElement === el;
        if (!on && el.value !== b.field.get()) el.value = b.field.get();
        let st;
        if (on && FS.Touch && FS.Touch.on) {
          const vv = window.visualViewport;
          st = 'left:4%;width:92%;top:' + ((vv ? vv.offsetTop : 0) + 6) + 'px;height:48px;font-size:20px;z-index:8';
        } else {
          st = 'left:' + (r.left + (b.x + 4) * k) + 'px;top:' + (r.top + (b.y + 4) * k) + 'px;width:' + (b.w - 8) * k + 'px;height:' + (b.h - 8) * k + 'px;font-size:' + Math.max(12, 30 * k) + 'px';
        }
        if (o.st !== st) el.style.cssText = o.st = st;
      }
    }
    fitting = false;
  }

  // ---------------------------------------------------------------- the rivalry
  const TABS = [['face', 'FACE OFF'], ['matches', 'MATCHES'], ['moments', 'MOMENTS'], ['crew', 'THEIR CREW']];
  const EMPTY = 'Nothing yet. Give it time.';
  const data = () => S.extra.rivalry;
  const tab = () => S.rtab || 'face';
  const paged = (list, per) => {
    const n = Math.max(1, Math.ceil(list.length / per));
    return { n, on: list.slice((S.page % n) * per, ((S.page % n) + 1) * per) };
  };
  // What the career remembers of the feud. docs/legends/career-passport.md
  const past = () => data().past || null;
  const timeline = () => (past() && past().timeline.length ? past().timeline : null);
  const hurts = () => !!past() && !!(past().tormentor || past().ruined);
  // The timeline: the first page gives up a row to who has hurt you most.
  function meetings() {
    const all = timeline();
    const first = hurts() ? 5 : 6;
    const n = 1 + Math.ceil(Math.max(0, all.length - first) / 6);
    const at = S.page % n;
    const from = at ? first + (at - 1) * 6 : 0;
    return { n, from, on: all.slice(from, from + (at ? 6 : first)), top: !at && hurts() ? 164 : 88 };
  }
  // Those you passed over come first, with what they did about it; then anybody else they found.
  function signed() {
    const p = past();
    if (!p || !p.passed.length) return data().signings;
    const told = (key) => data().signings.find((q) => q.card.key === key);
    return p.passed
      .map((q) => ({ card: q.card, passed: q, text: (told(q.key) || {}).text || '' }))
      .concat(data().signings.filter((q) => !p.passed.some((x) => x.key === q.card.key)));
  }
  const rows = () => (tab() === 'matches' ? paged(data().matches, 5) : tab() === 'moments' ? (timeline() ? meetings() : paged(data().moments, 8)) : tab() === 'crew' ? paged(signed(), 4) : { n: 1, on: [] });
  const passedBox = (i) => [28 + (i % 2) * 616, 366 + Math.floor(i / 2) * 124, 608, 116];
  // The tab and page, for when a profile leads back here; the row whose ticket was held up.
  let place = null;
  let held = '';
  function arrive() {
    if (S.extra.back && place) {
      S.rtab = place.tab;
      S.page = place.page;
    } else if (!S.rtab) held = '';
  }
  const WHAT = { revenge: 'REVENGE', dare: 'A DARE', stake: 'HIGH STAKES' };
  const stakeBox = (i) => [776 + (i % 2) * 240, 344 + Math.floor(i / 2) * 76, 232, 68];
  function stakeTile(ctx, c, b, hot, on) {
    box(ctx, b.x, b.y, b.w, b.h, on ? '#163d2a' : '#2c2a46', hot ? YELLOW : on ? GREEN : 'rgba(255,255,255,0.2)', hot || on ? 5 : 2);
    say(ctx, (on ? '✓ ' : '') + c.n.toUpperCase(), b.x + b.w / 2, b.y + 22, 28, '#ffffff', b.w - 14, { italic: true });
    say(ctx, c.pos.toUpperCase() + ' ' + c.ovr + '  ·  LV ' + c.level, b.x + b.w / 2, b.y + 50, MIN, POS[c.pos][1], b.w - 14);
  }
  function rivalryItems() {
    const d = data();
    if (!d) return [backItem()];
    place = { tab: S.rtab, page: S.page };
    if (K.keep.on()) return K.keep.items();
    const out = [backItem()];
    TABS.forEach(([id, label], i) => {
      const pick = () => {
        S.rtab = id;
        S.page = 0;
        held = '';
        moved('tab:' + id, 'menu');
      };
      const flag = id === 'face' && d.challenge && tab() !== 'face';
      out.push(item('tab:' + id, 424 + i * 211, 10, 203, 64, (flag ? '⚔ ' : '') + label, pick, { fill: tab() === id ? '#4a3d10' : '#2c2a46', fg: tab() === id ? YELLOW : '#ffffff', size: 28 }));
    });
    const ch = d.challenge;
    if (tab() === 'face' && ch) {
      const stake = ch.kind === 'stake';
      if (stake) {
        d.stakes.slice(0, 6).forEach((c, i) => {
          const b = stakeBox(i);
          const on = !!ch.star && ch.star.id === c.id;
          out.push(item('stake:' + c.id, b[0], b[1], b[2], b[3], c.n, () => send({ a: 'stake', id: c.id }), { draw: (ctx, it, hot) => stakeTile(ctx, c, it, hot, on) }));
        });
      }
      const wait = stake && !ch.star;
      out.push(main('challenge', 776, 618, 472, 80, wait ? 'PICK ONE FIRST' : '⚔ ACCEPT', () => send({ a: 'challenge' }), { off: wait, size: 40 }));
    }
    const pages = rows();
    if (tab() === 'moments' && timeline()) {
      pages.on.forEach((m, i) => {
        if (!K.keep.can(m)) return;
        const id = 'moment:' + (pages.from + i);
        const pick = () => {
          held = id;
          K.keep.open(m);
        };
        out.push(item(id, 16, pages.top + i * 88, 1248, 80, m.title, pick, { first: held === id, draw: (ctx, it, hot) => K.keep.row(ctx, m, it.x, it.y, it.w, it.h, hot) }));
      });
    }
    // One who is yours now can be looked at.
    if (tab() === 'crew') {
      pages.on.forEach((q, i) => {
        if (!q.passed || q.passed.now !== 'yours') return;
        const b = passedBox(i);
        out.push(item('passed:' + q.card.key, b[0], b[1], b[2], b[3], q.card.n, () => send({ a: 'profile', key: q.card.key }), { draw: (ctx, it, hot) => passedCard(ctx, q, it, hot, i) }));
      });
    }
    if (pages.n > 1) out.push(item('more', 1034, 628, 230, 76, 'MORE ' + ((S.page % pages.n) + 1) + '/' + pages.n + ' ▶', () => ((S.page = (S.page + 1) % pages.n), moved('more', 'menu'))));
    return out;
  }

  // Five steps, each with its own colour, sign and word; the one you are at stands up.
  function meter(ctx, d, x, y, w) {
    const cell = w / 5;
    for (let i = 0; i < 5; i++) {
      const step = HEAT()[i];
      const now = i === d.level.n;
      const cx = x + cell * (i + 0.5);
      const top = now ? y : y + 14;
      const h = now ? 112 : 84;
      box(ctx, x + cell * i + 3, top, cell - 6, h, i <= d.level.n ? step.color : 'rgba(255,255,255,0.07)', now ? '#ffffff' : step.color, now ? 5 : 2, 10);
      R().emoji(ctx, step.icon, cx, top + (now ? 40 : 30), now ? 46 : 32);
      say(ctx, step.name, cx, top + h - (now ? 24 : 20), now ? 28 : MIN, i <= d.level.n ? '#111111' : step.color, cell - 14);
    }
  }
  function stat(ctx, label, value, x, y, color) {
    box(ctx, x, y, 174, 78, 'rgba(255,255,255,0.07)');
    say(ctx, label, x + 87, y + 18, MIN, SOFT, 164);
    say(ctx, value, x + 87, y + 52, 34, color || '#ffffff', 164);
  }
  const worstOrBest = (s) => (s ? s.score[0] + '-' + s.score[1] + ' ' + s.place : '—');
  function faceOff(ctx, d) {
    panel(ctx, 16, 84, 728, 626, RED);
    [[d.captains[0], d.origin, 140, 'cheer', GREEN], [d.captains[1], d.rival, 620, 'guard', RED]].forEach((p) => {
      const c = p[0];
      person(ctx, c, p[2], 232, 1.5, p[1].kit, p[3], S.t + c.num);
      say(ctx, c.n.toUpperCase(), p[2], 260, 32, '#ffffff', 232, { italic: true });
      say(ctx, p[1].name.toUpperCase() + ' · ' + p[1].crew, p[2], 292, 22, p[4], 232);
    });
    say(ctx, 'VS', 380, 130, 50, YELLOW, 90, { italic: true });
    say(ctx, d.record.w + ' - ' + d.record.l, 380, 200, 66, '#ffffff', 220, { italic: true });
    say(ctx, 'you  ·  them', 380, 248, 22, SOFT, 220, { font: SANS });
    meter(ctx, d, 30, 312, 700);
    say(ctx, d.level.text, 380, 450, 24, '#ffd7a8', 690, { font: SANS });
    if (!d.matches.length) {
      shout(ctx, EMPTY, 380, 576, 42, 660);
      return;
    }
    const both = (p) => p[0] + ' - ' + p[1];
    stat(ctx, 'GOALS', both(d.goals), 26, 478);
    stat(ctx, 'FIGHTS WON', both(d.fights), 204, 478);
    stat(ctx, 'PENALTIES', d.pens.w + ' - ' + d.pens.l, 382, 478);
    stat(ctx, 'STREAK', d.streak.n ? (d.streak.you ? 'YOU ' : 'THEM ') + d.streak.n : '—', 560, 478, d.streak.n ? (d.streak.you ? GREEN : PINK) : null);
    box(ctx, 26, 566, 352, 78, 'rgba(109,252,154,0.1)');
    say(ctx, 'BEST WIN', 202, 584, MIN, GREEN, 340);
    say(ctx, worstOrBest(d.best), 202, 620, 30, '#ffffff', 340);
    box(ctx, 382, 566, 352, 78, 'rgba(255,107,90,0.1)');
    say(ctx, 'WORST LOSS', 558, 584, MIN, PINK, 340);
    say(ctx, worstOrBest(d.worst), 558, 620, 30, '#ffffff', 340);
    say(ctx, 'Your number is the first one.', 380, 678, 22, SOFT, 690, { font: SANS });
  }
  function challengeSide(ctx, d) {
    const ch = d.challenge;
    panel(ctx, 760, 84, 504, 626, ch ? YELLOW : 'rgba(255,255,255,0.2)');
    if (!ch) {
      say(ctx, 'NO CHALLENGE', 1012, 140, 40, SOFT, 470, { italic: true });
      R().emoji(ctx, '⚔', 1012, 280, 100);
      wrap(ctx, d.matches.length ? 'They are thinking of one. Play another match first.' : 'They will be ready after you play them once.', 1012, 420, 30, '#ffffff', 440, 3);
      return;
    }
    const stake = ch.kind === 'stake';
    say(ctx, '⚔ ' + WHAT[ch.kind], 1012, 112, 24, '#ffa23a', 470);
    say(ctx, ch.title, 1012, 154, 42, YELLOW, 470, { italic: true });
    wrap(ctx, ch.text, 1012, 196, 24, '#ffffff', 470, stake ? 2 : 4);
    if (stake) {
      say(ctx, '🎁 ' + ch.reward, 1012, 270, 24, GREEN, 470);
      say(ctx, 'WHICH ONE DO YOU WANT?', 1012, 316, 28, '#19e6ff', 470);
    } else {
      box(ctx, 776, 366, 472, 130, 'rgba(109,252,154,0.12)', GREEN, 2);
      say(ctx, 'IF YOU WIN', 1012, 396, 24, GREEN, 450);
      wrap(ctx, ch.reward, 1012, 434, 30, '#ffffff', 440, 2);
      say(ctx, 'Lose, and it costs only your pride.', 1012, 562, 24, SOFT, 450, { font: SANS });
    }
  }
  function matchRows(ctx, list) {
    list.forEach((m, i) => {
      const y = 86 + i * 106;
      const color = m.won ? GREEN : RED;
      box(ctx, 16, y, 1248, 100, '#1c1a32', 'rgba(255,255,255,0.14)', 2);
      box(ctx, 16, y, 172, 100, m.won ? '#163d2a' : '#451a1c', color, 3);
      say(ctx, m.won ? 'WON' : 'LOST', 102, y + 20, MIN, color, 160);
      say(ctx, m.score[0] + '-' + m.score[1], 102, y + (m.pens ? 50 : 62), m.pens ? 36 : 46, '#ffffff', 160);
      if (m.pens) say(ctx, 'PENS ' + m.pens[0] + '-' + m.pens[1], 102, y + 82, MIN, SOFT, 160);
      say(ctx, m.place.toUpperCase() + '  ·  ' + m.title, 208, y + 30, 32, '#ffffff', 700, { align: 'left', italic: true });
      say(ctx, m.tags.length ? m.tags.map((t) => t.icon + ' ' + t.text).join('     ') : 'A quiet one.', 208, y + 72, 24, m.tags.length ? '#ffd7a8' : SOFT, 1036, { align: 'left', font: SANS });
      if (m.hero) say(ctx, '★ ' + m.hero, 1244, y + 30, 26, YELLOW, 320, { align: 'right' });
    });
  }
  function momentTiles(ctx, list) {
    list.forEach((m, i) => {
      const x = 16 + (i % 2) * 628;
      const y = 88 + Math.floor(i / 2) * 134;
      box(ctx, x, y, 620, 126, '#1c1a32', 'rgba(255,255,255,0.14)', 2);
      R().emoji(ctx, m.icon, x + 52, y + 62, 54);
      wrap(ctx, m.text, x + 104, y + 30, 26, '#ffffff', 500, 2, { align: 'left' });
      say(ctx, m.when, x + 104, y + 102, MIN, SOFT, 500, { align: 'left', font: SANS });
    });
  }
  // Who has hurt you most, and the cups they spoiled.
  function sorest(ctx, p) {
    const t = p.tormentor;
    const times = (n, one, more) => n + ' ' + (n === 1 ? one : more || one + 's');
    const wide = t && p.ruined ? 812 : 1248;
    if (t) {
      box(ctx, 16, 84, wide, 70, '#3a1620', PINK, 3, 12);
      R().emoji(ctx, '😤', 58, 120, 40);
      say(ctx, 'HURTS YOU MOST', 92, 102, 22, PINK, 240, { align: 'left' });
      say(ctx, t.name.toUpperCase(), 92, 133, 32, '#ffffff', 270, { align: 'left', italic: true });
      const did = times(t.goals, 'goal') + ' against you' + (t.winners ? ', ' + times(t.winners, 'winner') : '') + (t.games ? ', in ' + times(t.games, 'match', 'matches') : '') + '.';
      say(ctx, did, 376, 120, 24, '#ffd7a8', wide - 374, { align: 'left', font: SANS });
    }
    if (!p.ruined) return;
    const x = t ? 836 : 16;
    const w = t ? 428 : 1248;
    box(ctx, x, 84, w, 70, '#3a1620', PINK, 3, 12);
    R().emoji(ctx, '💔', x + 40, 120, 38);
    say(ctx, p.ruined === 1 ? 'CUP THEY RUINED' : 'CUPS THEY RUINED', x + 74, 120, 28, PINK, w - 180, { align: 'left' });
    say(ctx, p.ruined, x + w - 22, 121, 46, '#ffffff', 90, { align: 'right', italic: true });
  }
  function meetingRows(ctx, p) {
    const m = meetings();
    if (m.top > 88) sorest(ctx, p);
    // One with no match to hold up is only read, not pressed.
    m.on.forEach((q, i) => {
      if (!K.keep.can(q)) K.keep.row(ctx, q, 16, m.top + i * 88, 1248, 80, false);
    });
    if (p.partly && !m.from) say(ctx, 'Some old meetings were before the Passport, so a few are missing.', 16, 668, MIN, SOFT, 990, { align: 'left', font: SANS });
  }

  // Somebody you left in the pack: where they are now and what they did about it.
  const NOW = { theirs: ['WITH THEM', RED], yours: ['✓ YOURS NOW', GREEN], gone: ['MOVED ON', SOFT] };
  function passedCard(ctx, s, b, hot, i) {
    const q = s.passed;
    const { x, y, w, h } = b;
    const [word, color] = NOW[q.now];
    box(ctx, x, y, w, h, hot ? '#34305a' : 'rgba(255,255,255,0.07)', hot ? YELLOW : color, hot ? 4 : 2, 12);
    person(ctx, q.card, x + 48, y + h - 10, 1, q.now === 'yours' ? mine() : data().rival.kit, q.now === 'theirs' && q.goals ? 'cheer' : 'idle', S.t + i);
    say(ctx, q.card.n.toUpperCase(), x + 96, y + 24, 30, YELLOW, w - 290, { align: 'left', italic: true });
    say(ctx, word, x + w - 14, y + 24, 24, color, 180, { align: 'right' });
    const why = q.instead ? 'You picked ' + q.instead + ' instead.' : s.text || 'You said no. They said yes.';
    say(ctx, why, x + 96, y + 60, 22, '#ffffff', w - 110, { align: 'left', font: SANS });
    const see = q.now === 'yours';
    const sting = q.goals >= 5 ? '. Ouch.' : '';
    say(ctx, q.text + sting, x + 96, y + 92, 22, q.goals ? PINK : SOFT, w - (see ? 250 : 110), { align: 'left', font: SANS });
    if (see) say(ctx, 'PROFILE ▸', x + w - 14, y + 92, 24, hot ? YELLOW : '#ffffff', 130, { align: 'right' });
  }
  function theirCrew(ctx, d, list) {
    const k = d.rival.kit;
    say(ctx, 'ON THE PITCH', 16, 100, 22, RED, 300, { align: 'left' });
    d.team.forEach((c, i) => C.tile(ctx, c, 16 + i * 209, 116, 203, 178, { kit: k, t: S.t }));
    say(ctx, 'BENCH', 858, 100, 22, SOFT, 200, { align: 'left' });
    for (let i = 0; i < 2; i++) {
      const x = 858 + i * 205;
      if (d.bench[i]) C.tile(ctx, d.bench[i], x, 116, 199, 178, { kit: k, t: S.t });
      else {
        box(ctx, x, 116, 199, 178, 'rgba(255,255,255,0.04)', 'rgba(255,255,255,0.16)', 2);
        say(ctx, 'EMPTY', x + 100, 210, 22, 'rgba(255,255,255,0.4)', 180);
      }
    }
    panel(ctx, 16, 316, 1248, 300, RED);
    const passed = !!past() && past().passed.length > 0;
    say(ctx, passed ? 'WHO THEY SIGNED  ·  AND WHO YOU LET GO' : 'WHO THEY SIGNED, AND HOW', 640, 342, 28, '#ffffff', 900, { italic: true });
    if (!list.length) return say(ctx, 'Nobody yet. They are still the crew you met.', 640, 460, 30, SOFT, 900, { font: SANS });
    list.forEach((s, i) => {
      if (passed) {
        const b = passedBox(i);
        if (s.passed) {
          // One who is yours now is a button, and draws itself.
          if (s.passed.now !== 'yours') passedCard(ctx, s, { x: b[0], y: b[1], w: b[2], h: b[3] }, false, i);
          return;
        }
        box(ctx, b[0], b[1], b[2], b[3], 'rgba(255,255,255,0.07)', 'rgba(255,255,255,0.2)', 2, 12);
        person(ctx, s.card, b[0] + 48, b[1] + b[3] - 10, 1, k, 'idle', S.t + i);
        say(ctx, s.card.n.toUpperCase(), b[0] + 96, b[1] + 24, 30, YELLOW, b[2] - 110, { align: 'left', italic: true });
        wrap(ctx, s.text, b[0] + 96, b[1] + 60, 22, '#ffffff', b[2] - 110, 2, { align: 'left' });
        return;
      }
      const y = 366 + i * 62;
      box(ctx, 28, y, 1224, 56, 'rgba(255,255,255,0.06)');
      person(ctx, s.card, 66, y + 54, 0.55, k, 'idle', S.t + i);
      say(ctx, s.card.n.toUpperCase(), 108, y + 29, 28, YELLOW, 250, { align: 'left', italic: true });
      say(ctx, s.text, 374, y + 29, 24, '#ffffff', 866, { align: 'left', font: SANS });
    });
  }
  function rivalryBg(ctx) {
    const d = data();
    backdrop(ctx, '#d4202a');
    title(ctx, 'RIVALRY', 214);
    if (!d) return say(ctx, 'No rival yet.', 640, 360, 40, SOFT, 900);
    if (tab() === 'face') {
      faceOff(ctx, d);
      challengeSide(ctx, d);
      return;
    }
    const list = rows().on;
    if (tab() === 'crew') return theirCrew(ctx, d, list);
    if (tab() === 'moments' && timeline()) return meetingRows(ctx, past());
    if (!list.length) return shout(ctx, EMPTY, 640, 360, 52, 1000);
    if (tab() === 'matches') matchRows(ctx, list);
    else momentTiles(ctx, list);
  }

  SCREENS.origin = { items: originItems, bg: originBg, over: originConfirm, back: originBack };
  SCREENS.rivalry = { items: rivalryItems, bg: rivalryBg, over: (ctx) => K.keep.over(ctx), fresh: arrive };
  K.fit = fields;
})();
