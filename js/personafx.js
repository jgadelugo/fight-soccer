'use strict';
// Fight Soccer — Rookie careers: what everybody does and says during a match: a bubble now
// and then, a celebration of his own after a goal, and four of yours introduced before the
// first kick-off. It only watches: no dice, nothing written on m or a player. Its notes are
// kept here. docs/legends/wave-3b-interface.md
//   FX.start(m, plan)     listen to this match, after the tally
//   FX.pose(p, m)         how p celebrates, or null
//   FX.draw(ctx, m, pr)   the bubble, on the pitch
//   FX.entrance(ctx, m)   the strip during the first countdown
(function () {
  const FS = window.FS;
  const FX = (FS.PersonaFX = {});
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const notes = new WeakMap();

  // Times are seconds of the match. gap: from one bubble to the next. small: before a
  // bubble about something small. show: how long one stays. keep: how long a thing is
  // still worth saying.
  const T = { gap: 6, small: 9, show: 2.4, keep: 4.5, briefly: 1.5, move: 8 };
  FX.TIMES = T;
  const FONT = 'bold 22px Arial, sans-serif';
  const HIGH = 38; // of a bubble

  let failed = false;
  // Nothing here is worth a match: the first trouble is told, and the match plays on.
  function safely(f) {
    try {
      return f();
    } catch (e) {
      if (!failed) console.error('PersonaFX', e);
      failed = true;
      return null;
    }
  }

  // The same for drawing: what was half done to the canvas is put back, and a match that
  // has had trouble is not drawn on again.
  function drawing(ctx, n, f) {
    if (n.broken) return;
    const was = ctx.getTransform && ctx.getTransform();
    const alpha = ctx.globalAlpha;
    if (safely(() => (f(), true))) return;
    n.broken = true;
    if (was && ctx.setTransform) ctx.setTransform(was);
    ctx.globalAlpha = alpha;
  }

  const calm = () => !!FS.PowerArt && FS.PowerArt.silent();
  const keyOf = (p) => (p.look.legend ? 'captain' : p.look.id);
  const group = (p) => (p.look.legend ? 'captain' : p.look.pos || p.role);
  const former = (p) => !!(p && p.look.show && p.look.show.former);
  const recent = (n, m, p) => m.time - (n.used.has(p) ? n.used.get(p).at : -99) <= T.move;
  const moveOf = (n, m, p) => (p.mv && recent(n, m, p) ? p.mv.id : undefined);

  // Something worth saying. rank: 1 small, 2 and up big. One for each of them at a time.
  function want(n, m, p, moment, o, rank, after) {
    if (!p || !p.look) return;
    const born = m.time + (after || 0);
    const i = n.wants.findIndex((w) => w.p === p);
    if (i >= 0) {
      if (n.wants[i].rank > rank && n.wants[i].born + n.wants[i].ttl >= m.time) return;
      n.wants.splice(i, 1);
    }
    n.wants.push({ p, moment, o: o || {}, rank, born, ttl: rank < 2 ? T.briefly : T.keep });
    if (n.wants.length > 8) n.wants.shift();
  }

  // Once a match for each of them: somebody who played for the other side says so.
  function hello(n, m, p, foe) {
    if (!former(p) || n.greeted.has(p)) return false;
    n.greeted.add(p);
    want(n, m, p, 'former', { foe: foe && foe.name }, 2);
    return true;
  }

  // His move has come off. Once for each time he uses it.
  function worked(n, m, p) {
    const u = n.used.get(p);
    // Pinball is only worth a word when his own side gets the ball back.
    if (!u || u.done || !p.mv || p.mv.id === 'loco.pinball' || m.time - u.at > T.move) return;
    u.done = true;
    // A giant says it once he is his own size again.
    const after = p.sig && (p.sig.k === 'zilla' || p.sig.beast) && p.eff.star > 0 ? p.eff.star : 0.3;
    want(n, m, p, 'special', { move: p.mv.id }, 2.5, after);
  }

  function heard(n, m, p, what, info, goals) {
    if (what === 'special') {
      n.used.set(p, { at: m.time, done: false });
      if (p.mv && p.mv.id === 'loco.pinball') n.pinball = { p, until: m.time + T.move };
    } else if (what === 'touch') {
      const q = n.pinball;
      if (!q || m.phase !== 'play' || p === q.p || m.time > q.until) return;
      if (p.team === q.p.team) want(n, m, q.p, 'save', { move: 'loco.pinball', to: p.name }, 3);
      n.pinball = null;
    } else if (what === 'goal') {
      if (!info) return;
      n.pinball = null;
      // Nobody boasts about something while the other side celebrates.
      n.wants = n.wants.filter((w) => w.p.team === info.team);
      if (n.bubble && n.bubble.p.team !== info.team) n.bubble = null;
      if (info.own) return;
      const keeper = m.players.find((q) => q.team !== p.team && q.role === 'gk');
      const g = m.tally && m.tally.goals.length > goals ? m.tally.goals[goals] : null;
      const a = g && g.assist ? m.players.find((q) => q.team === p.team && keyOf(q) === g.assist) : null;
      const move = info.star && p.mv ? p.mv.id : moveOf(n, m, p);
      if (n.used.has(p)) n.used.get(p).done = true;
      // A moment for the shout of GOAL first.
      want(n, m, p, info.star ? 'special' : 'goal', { move, to: a ? a.name : undefined, foe: keeper && keeper.name }, 3, 0.4);
      if (a) want(n, m, a, 'assist', { move: moveOf(n, m, a), to: p.name }, 3.5, 0.4);
    } else if (what === 'save') {
      const shooter = m.ball.lastKicker;
      want(n, m, p, 'save', { move: moveOf(n, m, p), foe: shooter && shooter.team !== p.team ? shooter.name : undefined }, 3);
    } else if (what === 'steal' || what === 'block') {
      const from = m.ball.lastKicker;
      if (!hello(n, m, p, from && from.team !== p.team ? from : null)) want(n, m, p, 'stop', { move: moveOf(n, m, p) }, 1);
    } else if (what === 'fight') {
      if (!hello(n, m, p, info) && !(info && hello(n, m, info, p))) want(n, m, p, 'fight', { foe: info && info.name }, 1);
    }
  }

  FX.start = function (m) {
    if (!m || !m.career || notes.has(m)) return;
    safely(() => {
      const n = { wants: [], bubble: null, last: -99, said: 0, count: { gk: 0, def: 0, fwd: 0, captain: 0 }, used: new Map(), greeted: new Set(), pinball: null, intro: null };
      notes.set(m, n);

      const credit = m.credit;
      m.credit = function (p, what, info) {
        const goals = m.tally ? m.tally.goals.length : 0;
        const got = credit.call(this, p, what, info);
        if (p && !m.pens && !m.done) safely(() => heard(n, m, p, what, info, goals));
        return got;
      };
      const note = m.mvNote;
      if (note)
        m.mvNote = function (p, what, x) {
          const got = note.call(this, p, what, x);
          if (p && !m.pens && (what === 'good' || what === 'win' || what === 'hit' || what === 'feat:magic')) safely(() => worked(n, m, p));
          return got;
        };
      // OSCARZILLA knocks people over without telling anyone.
      const zilla = m.stepZilla;
      if (zilla)
        m.stepZilla = function (p, dt) {
          const up = this.players.filter((q) => q.team !== p.team && q.state !== 'down');
          const got = zilla.call(this, p, dt);
          if (up.some((q) => q.state === 'down')) safely(() => worked(n, m, p));
          return got;
        };
    });
  };

  FX.pose = (p, m) => (notes.has(m) ? safely(() => FS.Persona.of(p.look).cel) : null);

  // ---------------------------------------------------------------- choosing who speaks
  function pick(n, m) {
    const since = m.time - n.last;
    n.wants = n.wants.filter((w) => w.born + w.ttl >= m.time);
    if (since < T.gap) return null;
    const least = Math.min(...Object.values(n.count));
    let best = null;
    for (const w of n.wants) {
      if (w.born > m.time || w.p.state === 'bin' || w.p.state === 'down') continue;
      // Something small waits longer, and not from those who have had their turn.
      if (w.rank < 2 && (since < T.small || n.count[group(w.p)] > least + 1)) continue;
      const better = !best || Math.floor(w.rank) > Math.floor(best.rank) ||
        (Math.floor(w.rank) === Math.floor(best.rank) && (n.count[group(w.p)] < n.count[group(best.p)] || (n.count[group(w.p)] === n.count[group(best.p)] && w.rank > best.rank)));
      if (better) best = w;
    }
    return best;
  }

  function speak(ctx, n, m) {
    const w = pick(n, m);
    if (!w) return;
    n.wants.splice(n.wants.indexOf(w), 1);
    const cue = FS.Persona.cue(w.p.look, w.moment, m.career + '#' + n.said, w.o);
    if (!cue) return;
    n.said++;
    n.last = m.time;
    n.count[group(w.p)]++;
    ctx.font = FONT;
    n.bubble = { p: w.p, line: cue.line, moment: w.moment, at: m.time, wide: Math.ceil(ctx.measureText(cue.line).width) + 28, spot: 0 };
  }

  // ---------------------------------------------------------------- where the bubble goes
  const hits = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
  const rect = (x, y, w, h) => ({ x, y, w, h });

  function body(m, p, pr) {
    const g = pr(p.x, p.y, 0);
    let s = g.s * 1.08;
    if (p.eff.giant > 0 || (p.eff.star > 0 && p.sig && (p.sig.k === 'zilla' || p.sig.beast))) s *= 1.7;
    const team = m.teams[p.team];
    const you = team.human !== null && team.ctrl === p;
    return { x: g.x, y: g.y - p.z * g.s, s, you };
  }

  // What a bubble may not cover: the ball, you and your ring, shots being charged, shouts
  // and warnings, and the big words after a goal.
  function taken(m, pr) {
    const out = [];
    const b = pr(m.ball.x, m.ball.y, m.ball.z);
    const r = 16 * b.s + 10;
    out.push(rect(b.x - r, b.y - r, r * 2, r * 2));
    for (const p of m.players) {
      if (p.state === 'bin') continue;
      const q = body(m, p, pr);
      if (q.you) out.push(rect(q.x - 34, q.y - 94 * q.s - 40, 68, 94 * q.s + 54));
      if (p.charging) out.push(rect(q.x - 60, q.y - 94 * q.s - 60, 120, 94 * q.s + 60));
    }
    for (const t of m.texts) {
      const g = pr(t.x, t.y, t.z);
      const w = t.txt.length * t.size * 0.5;
      out.push(rect(clamp(g.x, 80, 1200) - w / 2, Math.max(90, g.y) - t.size / 2, w, t.size));
    }
    if (m.banner) out.push(rect(280, 92, 720, 62));
    if (m.phase === 'goal') {
      out.push(m.goalInfo && m.goalInfo.star ? rect(170, 180, 940, 340) : rect(300, 240, 700, 226));
      // The two of a duo have their picture taken at the side.
      if (m.chem && m.chem.photo) out.push(b.x < FS.W / 2 ? rect(975, 150, 230, 230) : rect(75, 150, 230, 230));
    }
    return out;
  }

  // The places it may sit, the best first. y is its top.
  function spots(q, w) {
    const over = q.y - 94 * q.s - (q.you ? 46 : 8) - HIGH;
    const side = q.y - 72 * q.s;
    return [
      [q.x - w / 2, over], [q.x - 24, over - 6], [q.x + 24 - w, over - 6],
      [q.x + 30 * q.s, side], [q.x - 30 * q.s - w, side], [q.x - w / 2, over - 44], [q.x - w / 2, q.y + 24],
      // Under or over the big words, when he is behind them.
      [q.x - w / 2, 476], [q.x - w / 2, 188],
    ].map(([x, y]) => rect(clamp(x, 8, FS.W - w - 8), clamp(y, 100, 660 - HIGH), w, HIGH));
  }

  function place(m, u, pr) {
    const q = body(m, u.p, pr);
    const all = spots(q, u.wide);
    const no = taken(m, pr);
    const free = (r) => !no.some((b) => hits(r, b));
    // It stays where it was for as long as it can, so that it does not jump about.
    if (!free(all[u.spot])) u.spot = all.findIndex(free);
    if (u.spot < 0) {
      u.spot = 0;
      return null;
    }
    return { at: all[u.spot], who: q };
  }

  function bubble(ctx, m, u, spot) {
    const R = FS.Render;
    const { x, y, w, h } = spot.at;
    const age = m.time - u.at;
    ctx.save();
    ctx.globalAlpha = calm() ? 1 : clamp((T.show - age) / 0.25, 0, 1);
    const k = calm() ? 1 : FS.easeOutBack(clamp(age / 0.18, 0, 1));
    ctx.translate(x + w / 2, y + h / 2);
    ctx.scale(k, k);
    ctx.translate(-x - w / 2, -y - h / 2);
    // The tail points at whoever says it.
    const hx = spot.who.x;
    const hy = spot.who.y - 76 * spot.who.s;
    const below = hy > y + h;
    const above = hy < y;
    const tx = clamp(hx, x + 18, x + w - 18);
    const edge = hx < x ? x : x + w;
    ctx.beginPath();
    if (below || above) {
      const base = below ? y + h - 2 : y + 2;
      ctx.moveTo(tx - 9, base);
      ctx.lineTo(clamp(hx, tx - 22, tx + 22), below ? y + h + 11 : y - 11);
      ctx.lineTo(tx + 9, base);
    } else {
      ctx.moveTo(edge, y + 9);
      ctx.lineTo(edge + (hx < x ? -12 : 12), y + h / 2 + 4);
      ctx.lineTo(edge, y + h - 9);
    }
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#111111';
    ctx.lineWidth = 6;
    ctx.stroke();
    R.rr(ctx, x, y, w, h, 14);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.fill();
    ctx.beginPath();
    if (below || above) {
      const base = below ? y + h - 3 : y + 3;
      ctx.moveTo(tx - 9, base);
      ctx.lineTo(clamp(hx, tx - 22, tx + 22), below ? y + h + 11 : y - 11);
      ctx.lineTo(tx + 9, base);
    } else {
      ctx.moveTo(edge, y + 9);
      ctx.lineTo(edge + (hx < x ? -12 : 12), y + h / 2 + 4);
      ctx.lineTo(edge, y + h - 9);
    }
    ctx.fill();
    // His side's colour along the bottom.
    ctx.fillStyle = m.teams[u.p.team].def.c1;
    R.rr(ctx, x + 14, y + h - 7, w - 28, 3.5, 1.5);
    ctx.fill();
    ctx.font = FONT;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#14101f';
    ctx.fillText(u.line, x + w / 2, y + h / 2 - 1);
    ctx.restore();
  }

  FX.draw = function (ctx, m, pr) {
    const n = notes.get(m);
    if (!n) return;
    drawing(ctx, n, () => {
      // The shootout, a break and the first countdown are not for chatting.
      if (m.pens || m.phase === 'break' || m.phase === 'replay' || (m.phase === 'kickoff' && m.first)) return;
      if (n.bubble && (m.time - n.bubble.at >= T.show || n.bubble.p.state === 'bin')) n.bubble = null;
      if (!n.bubble) speak(ctx, n, m);
      if (!n.bubble) return;
      const spot = place(m, n.bubble, pr);
      if (spot) bubble(ctx, m, n.bubble, spot);
    });
  };

  // What is on show now, for the checks and pictures.
  FX.saying = (m) => {
    const u = notes.has(m) && notes.get(m).bubble;
    return u ? { key: keyOf(u.p), team: u.p.team, moment: u.moment, line: u.line, at: u.at } : null;
  };

  // ---------------------------------------------------------------- the entrance
  const CARD = { w: 176, gap: 10, y: 482, h: 146 };
  const COUNT = 3.3; // the first countdown of js/game.js

  // Somebody on the pitch who once played for the other side, and what they say about it.
  function remark(m) {
    const p = m.players.find((q) => q.team === 1 && former(q)) || m.players.find((q) => q.team === 0 && former(q));
    if (!p) return null;
    const cue = FS.Persona.cue(p.look, 'former', m.career, {});
    return cue && { p, line: cue.line };
  }

  function card(ctx, m, p, x, y) {
    const R = FS.Render;
    const C = FS.CareerCards;
    const def = m.teams[p.team].def;
    const w = CARD.w;
    const cx = x + w / 2;
    C.box(ctx, x, y, w, CARD.h, 'rgba(14,12,28,0.93)', def.c1, 4, 14);
    const glow = ctx.createRadialGradient(cx, y + 58, 6, cx, y + 58, 66);
    glow.addColorStop(0, 'rgba(255,255,255,0.22)');
    glow.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(x + 4, y + 4, w - 8, 92);
    ctx.save();
    ctx.translate(cx, y + 94);
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.beginPath();
    ctx.ellipse(0, 0, 21, 6, 0, 0, FS.TAU);
    ctx.fill();
    // The gloves and the keeper's kit, as on the pitch.
    ctx.scale(0.93, 0.93);
    R.figure(ctx, { look: p.look, kit: R.kitOf(p, def), pose: FS.Persona.of(p.look).sign, t: m.time, seed: 0, a: 0, gk: p.role === 'gk' });
    ctx.restore();
    const id = p.look.show && p.look.show.title;
    const title = id && FS.CareerTitles && FS.CareerTitles.get(id);
    C.say(ctx, p.name, cx, y + (title ? 111 : 120), title ? 22 : 24, '#ffffff', w - 14, { italic: true });
    if (title) C.say(ctx, title.name, cx, y + 133, C.MIN, C.YELLOW, w - 14);
  }

  FX.entrance = function (ctx, m) {
    const n = notes.get(m);
    if (!n || m.phase !== 'kickoff' || !m.first || m.half !== 1 || m.period) return;
    drawing(ctx, n, () => {
      const four = m.players.filter((p) => p.team === 0 && p.state !== 'bin');
      if (!n.intro) n.intro = { remark: remark(m) };
      const C = FS.CareerCards;
      const still = calm();
      const step = CARD.w + CARD.gap;
      const left = FS.W / 2 - (four.length * step - CARD.gap) / 2;
      ctx.save();
      // They go as the whistle does.
      if (!still) ctx.globalAlpha = clamp(m.phaseT / 0.25, 0, 1);
      four.forEach((p, i) => {
        // One after the other, up from the bottom.
        const k = still ? 1 : FS.easeOutBack(clamp((COUNT - m.phaseT - i * 0.09) / 0.3, 0, 1));
        card(ctx, m, p, left + i * step, CARD.y + (1 - k) * (FS.H - CARD.y));
      });
      const q = n.intro.remark;
      if (q) {
        const words = q.p.name + ':  “' + q.line + '”';
        ctx.font = FONT;
        const w = Math.min(760, ctx.measureText(words).width + 40);
        C.box(ctx, FS.W / 2 - w / 2, 631, w, 32, '#ffffff', m.teams[q.p.team].def.c1, 4, 16);
        C.say(ctx, words, FS.W / 2, 648, C.MIN, '#14101f', w - 28, { font: C.SANS });
      }
      ctx.restore();
    });
  };
})();
