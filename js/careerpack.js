'use strict';
// Fight Soccer — Road to Legend: the pack screens, part of FS.CareerView: the
// sealed packs, the reveal, who to sign, and the list of packs waiting.
(function () {
  const FS = window.FS;
  const C = FS.CareerCards;
  const K = FS.CareerView.kit;
  const { SANS, MIN, YELLOW, GREEN, RED, PINK, SOFT, box, panel, say, wrap, shout, special } = C;
  const { S, SCREENS, item, main, backItem, send, moved, cancel, mine, rivalName, rays, backdrop, dim, title, ask, contested, hintFor } = K;
  const R = () => FS.Render;

  // When the pack does what, in seconds: shaking, bursting, then one card after another.
  const BURST = 1;
  const OUT = 1.35;
  const FLIP = 1.6;
  const GAP = 0.36;
  const BEAT = 0.45; // the wait before an elite or a legend turns
  const TURN = 0.3;

  // ---------------------------------------------------------------- pack
  const offer = () => (S.vm && S.vm.pack && S.vm.pack.offer) || [];
  const sealed = () => (S.vm.pack && !S.vm.pack.offer && S.vm.pack.themes) || null;
  const training = () => !!S.vm.pack && S.vm.pack.kind === 'training';
  // When each card turns: the best one last, after a breath if it is a rare one.
  function schedule() {
    const list = offer();
    const order = list.map((c, i) => i).sort((a, b) => C.rank(list[a]) - C.rank(list[b]) || a - b);
    const at = [];
    let t = FLIP;
    let beat = null;
    order.forEach((i, k) => {
      if (k === order.length - 1 && !training() && C.rank(list[i]) >= 4) {
        beat = { i, from: t, to: t + BEAT };
        t += BEAT;
      }
      at[i] = t;
      t += GAP;
    });
    return { at, beat, end: list.length ? t - GAP + TURN : 0 };
  }
  const since = () => S.t - S.revealAt;
  const revealed = () => S.skip || !offer().length || since() >= schedule().end;
  const offerBox = (i, n) => [640 - (n * 340 + (n - 1) * 50) / 2 + i * 390, 90, 340, 548];
  function skip() {
    S.skip = true;
    S.shown = true;
    // Longer than usual, so that a second tap of the same hurry does nothing.
    S.since = S.t + 0.25;
  }
  const packCard = (ctx, c, x, y, w, h, hot) => C.front(ctx, c, x, y, w, h, { kit: mine(), hot, stats: true, tip: true, quiet: true, t: S.t });
  const themeBox = (i) => [86 + i * 384, 92, 340, 548];
  function themeCard(ctx, th, b, hot) {
    const { x, y, w, h } = b;
    box(ctx, x + 4, y + 6, w, h, 'rgba(0,0,0,0.5)');
    box(ctx, x, y, w, h, hot ? '#2e2a52' : '#1c1a32', hot ? YELLOW : 'rgba(255,255,255,0.24)', hot ? 5 : 2);
    C.wrapper(ctx, S.vm.pack.kind, S.vm.pack.name, x + w / 2, y + 180, 0.74, hot ? Math.sin(S.t * 8) * 0.04 : 0);
    R().emoji(ctx, th.icon, x + w / 2, y + 376, 46);
    say(ctx, th.name.toUpperCase(), x + w / 2, y + 434, 38, YELLOW, w - 24, { italic: true });
    wrap(ctx, th.text, x + w / 2, y + 478, 24, '#ffffff', w - 36, 2);
  }
  const bench = () => S.vm.team.bench;
  const leaveBox = (i) => [178 + (i % 3) * 316, 196 + Math.floor(i / 3) * 188, 292, 176];
  function packItems() {
    const list = offer();
    const themes = sealed();
    if (themes) {
      return [backItem('◀ LATER')].concat(themes.map((th, i) => {
        const b = themeBox(i);
        return item('theme:' + th.id, b[0], b[1], b[2], b[3], th.name, () => send({ a: 'theme', pack: S.vm.pack.id, id: th.id }), { first: i === 0, draw: (ctx, it, hot) => themeCard(ctx, th, it, hot) });
      }));
    }
    if (!revealed()) return [backItem('◀ LATER')];
    if (S.pick !== null) {
      const c = list[S.pick.i];
      const choose = (leaves) => send(Object.assign({ a: 'choose', id: c.id, pack: S.vm.pack.id }, leaves && { leaves }));
      if (S.pick.who) {
        const gone = bench().find((q) => q.id === S.pick.who);
        return [
          item('no', 300, 560, 300, 80, 'NOT YET', cancel, { first: true }),
          main('yes', 660, 560, 320, 80, 'DO IT!', () => choose(gone.id), { first: false }),
        ];
      }
      if (S.pick.leaving) {
        return bench().slice(0, 6).map((q, i) => {
          const b = leaveBox(i);
          return item('leave:' + q.id, b[0], b[1], b[2], b[3], q.n, () => ask({ i: S.pick.i, who: q.id }), { first: i === 0, draw: (ctx, it, hot) => C.tile(ctx, q, it.x, it.y, it.w, it.h, { kit: mine(), hot, t: S.t }) });
        }).concat([item('no', 490, 596, 300, 76, 'NOT YET', cancel)]);
      }
      const full = S.vm.team.full && !training();
      const go = full ? () => ask({ i: S.pick.i, leaving: true }) : () => choose();
      return [
        item('no', 600, 570, 260, 80, 'NOT YET', cancel),
        main('yes', 880, 570, 370, 80, (training() ? 'TRAIN ' : 'SIGN ') + c.n.toUpperCase() + '!', go, { size: 36 }),
      ];
    }
    return [backItem('◀ LATER')].concat(list.map((c, i) => {
      const b = offerBox(i, list.length);
      return item('card:' + c.id, b[0], b[1], b[2], b[3], c.n, () => ask({ i }), { first: i === 0, lift: 8, draw: (ctx, it, hot) => packCard(ctx, c, it.x, it.y - (hot ? 8 : 0), it.w, it.h, hot) });
    }));
  }
  function packBg(ctx) {
    const p = S.vm.pack;
    backdrop(ctx, '#c79bff');
    const done = revealed();
    const t = since();
    if (!sealed() && !done && t < BURST) {
      // The wrapper shakes harder and harder.
      const k = t / BURST;
      rays(ctx, 640, 370, 300 + k * 500, 'rgba(255,230,0,' + (0.05 + k * 0.2) + ')', S.t * 4);
      C.wrapper(ctx, p.kind, p.name, 640 + Math.sin(S.t * 55) * k * k * 20, 380, 0.9 + k * 0.22, Math.sin(S.t * 41) * k * 0.1);
    } else rays(ctx, 640, 370, 800, 'rgba(255,230,0,0.06)', S.t);
    shout(ctx, ((p && p.name) || 'PACK').toUpperCase(), 640, 42, 48, 660);
    if (sealed()) say(ctx, 'Three packs. Open ONE.', 640, 676, 30, '#ffffff', 1100, { font: SANS });
    else if (!done) say(ctx, 'Tap to skip', 640, 692, 26, SOFT, 400, { font: SANS });
  }
  // How good, told by light before there is a face.
  function glow(ctx, c, x, y, r, strength) {
    const color = (C.RARITY[c.rarity] || C.RARITY.common).color;
    const g = ctx.createRadialGradient(x, y, 20, x, y, r);
    g.addColorStop(0, color);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.save();
    ctx.globalAlpha = strength;
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
    ctx.restore();
  }
  // The cards on their way out of the wrapper.
  function packReveal(ctx) {
    const list = offer();
    const t = since();
    if (sealed() || revealed() || t < BURST) return;
    const plan = schedule();
    const fly = FS.clamp((t - BURST) / (OUT - BURST), 0, 1);
    const holding = plan.beat && t >= plan.beat.from && t < plan.beat.to ? plan.beat.i : -1;
    list.forEach((c, i) => {
      const b = offerBox(i, list.length);
      const cx = FS.lerp(640, b[0] + b[2] / 2, fly);
      const cy = b[1] + b[3] / 2;
      const flip = FS.clamp((t - plan.at[i]) / TURN, 0, 1);
      const rank = training() ? 1 : C.rank(c);
      if (fly >= 1 && flip < 1) glow(ctx, c, cx, cy, 190 + rank * 34 + (i === holding ? 110 : 0), 0.25 + rank * 0.11 + Math.sin(S.t * 14) * 0.07);
      if (i === holding) {
        ctx.fillStyle = 'rgba(4,3,10,0.45)';
        ctx.fillRect(0, 0, FS.W, FS.H);
        rays(ctx, cx, cy, 620, 'rgba(255,255,255,0.14)', S.t * 6);
        glow(ctx, c, cx, cy, 460, 0.8);
      }
      const squash = Math.max(0.03, Math.abs(Math.cos(flip * Math.PI)));
      const size = 0.6 + fly * 0.4 + (i === holding ? 0.05 : 0);
      ctx.save();
      ctx.translate(cx + (i === holding ? Math.sin(S.t * 50) * 6 : 0), cy);
      ctx.scale(squash * size, size);
      ctx.translate(-b[2] / 2, -b[3] / 2);
      if (flip < 0.5) {
        C.back(ctx, null, 0, 0, b[2], b[3]);
        if (fly >= 1 && !training()) box(ctx, 0, 0, b[2], b[3], null, (C.RARITY[c.rarity] || C.RARITY.common).color, 6 + rank * 2);
      } else packCard(ctx, c, 0, 0, b[2], b[3], flip < 1);
      ctx.restore();
      // A rare one lands with a flash of its own colour.
      const landed = t - plan.at[i] - TURN;
      if (rank >= 4 && landed >= 0 && landed < 0.3) glow(ctx, c, cx, cy, 620, 0.8 * (1 - landed / 0.3));
    });
    const flash = 1 - (t - BURST) / 0.35;
    if (flash > 0) {
      ctx.fillStyle = 'rgba(255,255,255,' + flash * 0.9 + ')';
      ctx.fillRect(0, 0, FS.W, FS.H);
    }
  }
  function packHint(ctx) {
    if (sealed() || !revealed()) return;
    if (!offer().length) return say(ctx, 'No pack to open.', 640, 360, 40, '#ffffff', 1100);
    say(ctx, hintFor(S.vm.pack), 640, 682, 28, '#ffffff', 1200, { font: SANS });
  }
  function packConfirm(ctx) {
    const list = offer();
    const c = list[S.pick.i];
    dim(ctx, 0.92);
    if (S.pick.leaving) {
      shout(ctx, 'YOUR BENCH IS FULL', 640, 80, 62, 900);
      say(ctx, 'Who leaves for ' + c.n + '? They keep their level, and may come back.', 640, 148, 28, '#ffffff', 1180, { font: SANS });
      return;
    }
    if (S.pick.who) {
      const gone = bench().find((q) => q.id === S.pick.who);
      shout(ctx, 'SIGN ' + c.n.toUpperCase() + '?', 640, 100, 66, 900);
      say(ctx, 'COMING IN', 440, 180, 28, GREEN, 340);
      say(ctx, 'LEAVING', 840, 180, 28, RED, 340);
      C.tile(ctx, c, 290, 204, 300, 220, { kit: mine(), edge: GREEN, t: S.t });
      C.tile(ctx, gone, 690, 204, 300, 220, { kit: mine(), edge: RED, t: S.t });
      wrap(ctx, gone.n + ' keeps level ' + gone.level + ' and may be signed again.', 640, 476, 28, '#ffffff', 900, 2);
      return;
    }
    rays(ctx, 370, 360, 520, 'rgba(255,230,0,0.1)', S.t);
    packCard(ctx, c, 190, 60, 360, 600, true);
    shout(ctx, (training() ? 'TRAIN ' : 'SIGN ') + c.n.toUpperCase() + '?', 925, 130, 68, 650);
    special(ctx, c, 925, 222, 40, YELLOW, 640);
    wrap(ctx, c.special.tip, 925, 282, 28, '#ffffff', 620, 4);
    say(ctx, c.perk, 925, 440, 26, GREEN, 640, { font: SANS });
    const after = training() ? '+30 XP, for good.' : contested(S.vm.pack) ? (list.length > 1 ? rivalName() + ' gets one you leave behind.' : rivalName() + ' gets nothing.') : S.vm.team.full ? 'Your bench is full: somebody leaves.' : 'They start on the bench.';
    wrap(ctx, after, 925, 500, 26, PINK, 620, 2);
  }

  // ---------------------------------------------------------------- packs waiting
  const PACKS = 8; // on one page
  const waitBox = (i) => [16 + (i % 4) * 314, 90 + Math.floor(i / 4) * 264, 302, 252];
  function packsItems() {
    const list = S.vm.packList || [];
    const n = Math.max(1, Math.ceil(list.length / PACKS));
    const out = [backItem()];
    list.slice((S.page % n) * PACKS, ((S.page % n) + 1) * PACKS).forEach((p, i) => {
      const b = waitBox(i);
      const draw = (ctx, it, hot) => {
        box(ctx, it.x + 4, it.y + 6, it.w, it.h, 'rgba(0,0,0,0.5)');
        box(ctx, it.x, it.y, it.w, it.h, hot ? '#2e2a52' : '#1c1a32', hot ? YELLOW : 'rgba(255,255,255,0.24)', hot ? 5 : 2);
        C.wrapper(ctx, p.kind, p.name, it.x + it.w / 2, it.y + 108, 0.45, hot ? Math.sin(S.t * 8) * 0.05 : 0);
        say(ctx, p.name.toUpperCase(), it.x + it.w / 2, it.y + 228, 28, '#ffffff', it.w - 20, { italic: true });
      };
      out.push(item('open:' + p.id, b[0], b[1], b[2], b[3], p.name, () => send({ a: 'open', pack: p.id }), { first: i === 0, draw }));
    });
    if (n > 1) out.push(item('more', 515, 628, 250, 80, 'MORE ' + ((S.page % n) + 1) + '/' + n + ' ▶', () => ((S.page = (S.page + 1) % n), moved('more', 'menu'))));
    return out;
  }
  function packsBg(ctx) {
    const list = S.vm.packList || [];
    backdrop(ctx, '#c79bff');
    title(ctx, 'YOUR PACKS', 500);
    say(ctx, list.length ? list.length + ' waiting. Pick one to open.' : 'No packs waiting. Go win one.', 1264, 44, 28, '#ffffff', 560, { align: 'right', font: SANS });
  }

  // ---------------------------------------------------------------- what the view asks of a pack
  // New cards on the table: the reveal starts over.
  function fresh() {
    const key = offer().length ? S.vm.pack.id + ':' + offer().map((c) => c.id) : '';
    if (key === S.offerKey) return;
    S.offerKey = key;
    S.revealAt = S.t;
    S.skip = false;
    S.shown = false;
    S.heard = {};
  }
  function sounds(beat) {
    if (S.skip || !offer().length) return;
    const at = S.revealAt;
    const plan = schedule();
    for (let i = 0; i < 3; i++) beat('shake' + i, at + 0.15 + i * 0.3, 'count');
    beat('burst', at + BURST, 'boom');
    if (plan.beat) beat('beat', at + plan.beat.from, 'star');
    plan.at.forEach((t, i) => beat('flip' + i, at + t + TURN / 2, 'card'));
    beat('done', at + plan.end, 'full');
  }
  // The cards have just come up: a press meant to hurry them does nothing.
  function tick() {
    if (S.shown || !offer().length || !revealed()) return;
    S.shown = true;
    S.since = S.t;
  }

  SCREENS.pack = { items: packItems, bg: packBg, top: packReveal, hint: packHint, over: packConfirm, fresh, sounds, tick, busy: () => !revealed(), skip };
  SCREENS.packs = { items: packsItems, bg: packsBg };
})();
