'use strict';
// Fight Soccer — a custom captain's personality, chosen and tried on. On the left he does it,
// on the right are the buttons: six personalities or none, and how he celebrates a goal.
// docs/legends/wave-3b-interface.md
//   PersonaPick.items(area, at, set)  → [{ id, x, y, w, h, label, act, sel, draw(ctx, it, hot) }]
//   PersonaPick.draw(ctx, area, at)   the headings and the preview of him
// at: { voice, cel, look, kit, name, t, focus }. set({ voice }) or set({ cel }), null for none.
(function () {
  const FS = window.FS;
  const K = (FS.PersonaPick = {});

  const GOLD = '#ffe600';
  const CYAN = '#19e6ff';
  const INK = '#14101f';
  const PICKED = '#4a3d10';
  const PLAIN = '#2c2a46';
  const LEFT = 292; // how wide the preview is
  const SIDE = 308; // where the buttons begin
  const SWAP = 3; // seconds of one move before the other is shown

  const calm = () => !!FS.PowerArt && FS.PowerArt.silent();
  const voiceOf = (id) => FS.Persona.VOICES.find((v) => v.id === id) || null;
  const kitOf = (at) => FS.Render.kitOf({ role: at.look && at.look.pos === 'gk' ? 'gk' : 'out' }, at.kit || FS.TEAMS[0]);

  function doing(ctx, at, x, y, scale, pose, style, t) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);
    FS.Render.figure(ctx, { look: at.look, kit: kitOf(at), pose, style, t, a: 0, seed: 0, gk: !!at.look && at.look.pos === 'gk' });
    ctx.restore();
  }

  // The one that is chosen says so with a tick and a thick edge, not only its colour.
  function button(ctx, it, hot) {
    const C = FS.CareerCards;
    const y = it.y - (hot ? 3 : 0);
    if (hot) C.box(ctx, it.x, it.y + 2, it.w, it.h, 'rgba(0,0,0,0.5)', null, 0, 14);
    C.box(ctx, it.x, y, it.w, it.h, it.sel ? PICKED : PLAIN, it.sel ? GOLD : 'rgba(255,255,255,0.2)', it.sel ? 5 : 2, 14);
    if (hot) C.box(ctx, it.x - 4, y - 4, it.w + 8, it.h + 8, null, CYAN, 4, 17);
    return y;
  }
  function tick(ctx, it, y) {
    if (!it.sel) return;
    const x = it.x + it.w - 13;
    ctx.fillStyle = GOLD;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x, y + 13, 11, 0, FS.TAU);
    ctx.fill();
    ctx.stroke();
    ctx.lineWidth = 3.5;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(x - 5, y + 13);
    ctx.lineTo(x - 1, y + 17);
    ctx.lineTo(x + 6, y + 9);
    ctx.stroke();
  }

  K.items = function (area, at, set) {
    const C = FS.CareerCards;
    const out = [];
    const rx = area.x + SIDE;
    const rw = area.w - SIDE;
    const add = (id, x, y, w, h, label, sel, patch, draw) => out.push({ id, x, y, w, h, label, sel, act: () => set(patch), draw });

    // Who he is.
    const half = (rw - 10) / 2;
    FS.Persona.VOICES.forEach((v, i) => {
      add('voice:' + v.id, rx + (i % 2) * (half + 10), area.y + 34 + Math.floor(i / 2) * 78, half, 70, v.name, at.voice === v.id, { voice: v.id }, (ctx, it, hot) => {
        const y = button(ctx, it, hot);
        FS.Render.emoji(ctx, v.icon, it.x + 32, y + it.h / 2 + 1, 34);
        C.say(ctx, v.name, it.x + 60, y + 23, 27, it.sel ? GOLD : '#ffffff', it.w - 90, { align: 'left' });
        C.say(ctx, v.text, it.x + 60, y + 50, C.MIN, C.SOFT, it.w - 68, { align: 'left', font: C.SANS });
        tick(ctx, it, y);
      });
    });
    add('voice:none', rx, area.y + 268, rw, 56, 'NONE', !voiceOf(at.voice), { voice: null }, (ctx, it, hot) => {
      const y = button(ctx, it, hot);
      C.say(ctx, 'NONE  ·  plain and friendly', it.x + it.w / 2, y + it.h / 2 + 1, 24, it.sel ? GOLD : '#ffffff', it.w - 60);
      tick(ctx, it, y);
    });

    // How he celebrates a goal, each shown by somebody doing it.
    const w = (rw - 24) / 4;
    const cels = FS.Persona.VOICES.map((v) => ({ id: v.id, name: FS.PersonaArt.NAMES[v.cel], pose: v.cel, style: v.style }));
    const mine = voiceOf(at.voice) || FS.Persona.NEUTRAL;
    cels.push({ id: null, name: 'SAME AS ME', pose: mine.cel, style: mine.style, wide: true });
    cels.forEach((q, i) => {
      const sel = q.id ? at.cel === q.id : !voiceOf(at.cel);
      add('cel:' + (q.id || 'none'), rx + (i % 4) * (w + 8), area.y + 368 + Math.floor(i / 4) * 80, q.wide ? w * 2 + 8 : w, 74, q.name, sel, { cel: q.id }, (ctx, it, hot) => {
        const y = button(ctx, it, hot);
        // It moves when you are looking at it or have picked it.
        doing(ctx, at, it.x + 28, y + it.h - 7, 0.62, q.pose, q.style, hot || it.sel ? at.t : 0.45);
        const left = 54;
        const room = it.w - left - 6;
        const words = C.lines(ctx, q.name, C.MIN, room, 2, { font: C.LOUD });
        words.out.forEach((row, k) => C.say(ctx, row, it.x + left + room / 2, y + it.h / 2 + 3 + (k - (words.out.length - 1) / 2) * 24, words.size, it.sel ? GOLD : '#ffffff', room));
        tick(ctx, it, y);
      });
    });
    return out;
  };

  // What the preview is trying on: the button under the finger or the keys, else what is chosen.
  function trying(at) {
    const [kind, id] = String(at.focus || '').split(':');
    const voice = kind === 'voice' ? voiceOf(id) : voiceOf(at.voice);
    const cel = kind === 'cel' ? voiceOf(id) : voiceOf(at.cel);
    const who = voice || FS.Persona.NEUTRAL;
    const party = kind === 'cel' || (kind !== 'voice' && !calm() && Math.floor((at.t || 0) / SWAP) % 2 === 1);
    return { who, party, pose: party ? (cel || who).cel : who.sign };
  }

  K.draw = function (ctx, area, at) {
    const C = FS.CareerCards;
    const R = FS.Render;
    const now = trying(at);
    const x = area.x;
    const y = area.y;
    const cx = x + LEFT / 2;
    const t = at.t || 0;
    ctx.save();

    C.say(ctx, 'PERSONALITY', x + SIDE, y + 14, 24, GOLD, area.w - SIDE, { align: 'left', italic: true });
    C.say(ctx, 'WHEN YOU SCORE', x + SIDE, y + 348, 24, GOLD, area.w - SIDE, { align: 'left', italic: true });

    // The stage.
    C.box(ctx, x, y, LEFT, area.h, '#191631', 'rgba(255,255,255,0.18)', 2, 18);
    ctx.save();
    R.rr(ctx, x + 2, y + 2, LEFT - 4, area.h - 4, 16);
    ctx.clip();
    const beam = ctx.createLinearGradient(0, y, 0, y + 396);
    beam.addColorStop(0, 'rgba(255,230,120,0.02)');
    beam.addColorStop(1, 'rgba(255,230,120,0.3)');
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(cx - 34, y);
    ctx.lineTo(cx + 34, y);
    ctx.lineTo(cx + 132, y + 382);
    ctx.lineTo(cx - 132, y + 382);
    ctx.fill();
    ctx.fillStyle = '#2b2752';
    ctx.fillRect(x, y + 372, LEFT, area.h - 372);
    ctx.fillStyle = 'rgba(255,230,120,0.28)';
    ctx.beginPath();
    ctx.ellipse(cx, y + 374, 112, 22, 0, 0, FS.TAU);
    ctx.fill();
    // Confetti for a goal.
    if (now.party && !calm()) {
      for (let i = 0; i < 26; i++) {
        const k = (t * (0.18 + (i % 5) * 0.03) + i * 0.137) % 1;
        ctx.fillStyle = [GOLD, CYAN, '#ff5ca8', '#6dfc9a'][i % 4];
        ctx.fillRect(x + 14 + ((i * 71) % (LEFT - 28)) + Math.sin(t * 2 + i) * 6, y + 40 + k * 320, 6, 9);
      }
    }
    ctx.restore();

    C.say(ctx, String(at.name || 'YOUR CAPTAIN').toUpperCase(), cx, y + 28, 30, '#ffffff', LEFT - 24, { italic: true });
    // What he says.
    const words = C.lines(ctx, now.who.sample, 22, LEFT - 52, 2);
    const high = 20 + words.out.length * 27;
    const top = y + 120 - high;
    ctx.beginPath();
    ctx.moveTo(cx - 6, top + high - 2);
    ctx.lineTo(cx + 8, top + high + 13);
    ctx.lineTo(cx + 18, top + high - 2);
    ctx.fillStyle = '#ffffff';
    C.box(ctx, x + 14, top, LEFT - 28, high, '#ffffff', INK, 3, 16);
    ctx.beginPath();
    ctx.moveTo(cx - 6, top + high - 2);
    ctx.lineTo(cx + 8, top + high + 13);
    ctx.lineTo(cx + 18, top + high - 2);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    words.out.forEach((row, i) => C.say(ctx, row, cx, top + 24 + i * 27, words.size, INK, LEFT - 44, { font: C.SANS }));

    doing(ctx, at, cx, y + 374, 2.4, now.pose, now.who.style, t);

    // Which of his two moves this is.
    C.box(ctx, cx - 116, y + 402, 232, 34, now.party ? '#ff5ca8' : CYAN, INK, 3, 17);
    C.say(ctx, now.party ? 'GOAL CELEBRATION' : 'SIGNATURE MOVE', cx, y + 420, C.MIN, INK, 220);
    C.say(ctx, now.who.name, cx, y + 468, 38, GOLD, LEFT - 24, { italic: true, stroke: INK });
    C.say(ctx, now.who.text, cx, y + 505, C.MIN, '#ffffff', LEFT - 24, { font: C.SANS });
    ctx.restore();
  };
})();
