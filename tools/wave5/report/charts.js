'use strict';
// Wave 5A report: the drawings. SVG built node by node, so nothing from a file is ever read as markup.
(function (root) {
  const W5 = (root.W5 = root.W5 || {});
  const C = W5.contract;
  const V = W5.view;
  const G = (W5.charts = {});
  const NS = 'http://www.w3.org/2000/svg';

  function set(el, attrs) {
    for (const k of Object.keys(attrs || {})) {
      const v = attrs[k];
      if (v === null || v === undefined || v === false) continue;
      if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
      else if (k === 'text') el.textContent = v;
      else el.setAttribute(k, v === true ? '' : v);
    }
    return el;
  }
  function add(el, kids) {
    for (const k of kids.flat(Infinity)) if (k !== null && k !== undefined && k !== false) el.append(k);
    return el;
  }
  const h = (G.h = (tag, attrs, ...kids) => add(set(document.createElement(tag), attrs), kids));
  const s = (G.s = (tag, attrs, ...kids) => add(set(document.createElementNS(NS, tag), attrs), kids));
  const text = (x, y, str, cls, anchor) => s('text', { x, y, class: cls || 'lbl', 'text-anchor': anchor, text: str });

  // One tooltip for every mark, on hover and on focus.
  function tip(el, lines) {
    const box = () => document.getElementById('tip');
    const show = () => {
      const t = box();
      t.replaceChildren(...lines.map((l, i) => h(i ? 'span' : 'strong', { text: l })));
      t.hidden = false;
      const r = el.getBoundingClientRect();
      const x = Math.min(Math.max(8, r.left + r.width / 2 - t.offsetWidth / 2), document.documentElement.clientWidth - t.offsetWidth - 8);
      const above = r.top - t.offsetHeight - 8;
      t.style.left = x + 'px';
      t.style.top = (above < 4 ? r.bottom + 8 : above) + 'px';
    };
    const hide = () => { box().hidden = true; };
    el.addEventListener('pointerenter', show);
    el.addEventListener('pointerleave', hide);
    el.addEventListener('focus', show);
    el.addEventListener('blur', hide);
  }

  // A mark that can be picked: a button for keyboard and screen reader, with a hit area bigger than itself.
  function mark(key, lines, pick, hit, ...kids) {
    const el = s('g', { class: 'mark', role: 'button', tabindex: '-1', 'data-key': key, 'aria-label': lines.join('. ') }, hit, ...kids);
    el.addEventListener('click', () => pick(key));
    el.addEventListener('keydown', (ev) => {
      if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); pick(key); }
    });
    tip(el, lines);
    return el;
  }
  const hit = (x, y, r) => s('circle', { cx: x, cy: y, r: r || 12, class: 'hit' });

  // A chart is one tab stop; arrow keys move between its marks.
  function rove(svg) {
    const marks = [...svg.querySelectorAll('.mark')];
    if (!marks.length) return svg;
    marks[0].setAttribute('tabindex', '0');
    svg.addEventListener('keydown', (ev) => {
      const at = marks.indexOf(ev.target);
      const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[ev.key];
      let to = step ? at + step : ev.key === 'Home' ? 0 : ev.key === 'End' ? marks.length - 1 : null;
      if (at < 0 || to === null) return;
      ev.preventDefault();
      to = (to + marks.length) % marks.length;
      marks[at].setAttribute('tabindex', '-1');
      marks[to].setAttribute('tabindex', '0');
      marks[to].focus();
    });
    return svg;
  }

  // The outcome of a shot is its shape, so colour is never needed to read it.
  function shape(outcome, x, y, r) {
    switch (outcome) {
      case 'goal': return s('g', {}, s('circle', { cx: x, cy: y, r: r + 1.5, class: 'fill ring' }), s('circle', { cx: x, cy: y, r: r / 3, class: 'pip' }));
      case 'save': return s('circle', { cx: x, cy: y, r, class: 'line' });
      case 'block': return s('rect', { x: x - r * 0.85, y: y - r * 0.85, width: r * 1.7, height: r * 1.7, class: 'fill ring' });
      case 'post': return s('path', { d: `M${x} ${y - r - 1}L${x + r + 1} ${y + r}L${x - r - 1} ${y + r}Z`, class: 'line' });
      case 'off': return s('path', { d: `M${x - r} ${y - r}L${x + r} ${y + r}M${x + r} ${y - r}L${x - r} ${y + r}`, class: 'line' });
      default: return s('g', {}, s('path', { d: `M${x} ${y - r - 1}L${x + r + 1} ${y}L${x} ${y + r + 1}L${x - r - 1} ${y}Z`, class: 'line thin' }), text(x, y + 3, '?', 'tiny', 'middle'));
    }
  }
  G.legend = function () {
    return h('ul', { class: 'legend', 'aria-label': 'Shot marks' }, C.OUTCOMES.map((o) =>
      h('li', {}, s('svg', { width: 18, height: 18, class: 'ink', 'aria-hidden': 'true' }, shape(o, 9, 9, 5)), V.OUTCOME[o])));
  };

  function hatch(id) {
    return s('pattern', { id, width: 6, height: 6, patternUnits: 'userSpaceOnUse', patternTransform: 'rotate(45)' },
      s('line', { x1: 0, y1: 0, x2: 0, y2: 6, class: 'hatch' }));
  }

  // ---------- Timeline ----------
  G.timeline = function (model, width, pick) {
    const kicks = model.events.filter((e) => e.type === 'kick');
    const left = 76;
    const shootW = kicks.length || (model.summary && model.summary.pens) ? Math.max(90, 24 + Math.ceil(kicks.length / 2) * 18) : 0;
    const W = Math.max(600, width);
    const plotW = W - left - shootW - 64; // room for the final score after the last step
    const X = (t) => left + 8 + (t / model.domainMs) * plotW;
    const bars = [0, 1].map((side) => model.departures.filter((d) => d.side === side));
    const rows = bars.map(V.stackRows);
    const depth = rows.map((r) => Math.max(1, ...r.map((n) => n + 1)));

    const lanes = {};
    let y = 30;
    const lane = (name, height) => { lanes[name] = { y, h: height, mid: y + height / 2 }; y += height + 4; };
    lane('score', 68);
    lane('s0', 34);
    lane('s1', 34);
    lane('fights', 34);
    lane('cards', 30);
    lane('p0', 18 * depth[0] + 4);
    lane('p1', 18 * depth[1] + 4);
    lane('men', 24);
    const H = y + 4;

    const svg = s('svg', { width: W, height: H, viewBox: `0 0 ${W} ${H}`, class: 'timeline', role: 'group',
      'aria-label': 'Match timeline over live time. Arrow keys move between events; the table below lists them all.' },
    s('defs', {}, hatch('gone')));

    const names = { score: 'Score', s0: 'Blue shots', s1: 'Red shots', fights: 'Fights', cards: 'Cards', p0: 'Blue off', p1: 'Red off', men: 'On pitch' };
    for (const [k, l] of Object.entries(lanes)) {
      svg.append(s('line', { x1: left, x2: left + plotW + 16, y1: l.y + l.h + 2, y2: l.y + l.h + 2, class: 'grid' }),
        text(0, l.mid + 4, names[k], 'lbl'));
    }
    // Time ticks, then the period boundaries.
    const stepMs = [5000, 10000, 15000, 30000, 60000, 120000, 300000, 600000].find((st) => (plotW * st) / model.domainMs >= 56) || 600000;
    for (let t = 0; t <= model.domainMs; t += stepMs) {
      svg.append(s('line', { x1: X(t), x2: X(t), y1: 26, y2: H - 4, class: 'grid' }), text(X(t), 22, V.time(t), 'axis', 'middle'));
    }
    model.periods.forEach((p, i) => {
      if (i) svg.append(s('line', { x1: X(p.fromMs), x2: X(p.fromMs), y1: 10, y2: H - 4, class: 'boundary' }));
      svg.append(text(X(p.fromMs) + 4, 9, V.PERIOD[p.period], 'tiny'));
    });
    if (model.unfinished) {
      const x = X(model.liveMs);
      svg.append(s('rect', { x, y: 30, width: Math.max(6, X(model.domainMs) - x + 8), height: H - 34, fill: 'url(#gone)' }),
        s('line', { x1: x, x2: x, y1: 14, y2: H - 4, class: 'stop' }),
        text(x - 4, 40, 'Unfinished: stopped here', 'lbl strong', 'end'));
    }

    // Score steps.
    const line = model.summary && model.summary.scoreline;
    const sc = lanes.score;
    if (line) {
      const top = Math.max(1, ...line.map((p) => Math.max(p.score[0], p.score[1])));
      const Y = (n) => sc.y + sc.h - 8 - (n / top) * (sc.h - 22);
      for (const side of [0, 1]) {
        const off = side ? 2 : -2; // level scores must not hide one another
        let d = `M${X(0)} ${Y(line[0].score[side]) + off}`;
        for (const p of line.slice(1)) d += `H${X(p.t)}V${Y(p.score[side]) + off}`;
        d += `H${X(model.liveMs)}`;
        svg.append(s('path', { d, class: `step side${side}` }));
      }
      // The final score, the higher side's on top, so the two never sit on each other.
      const last = line[line.length - 1].score;
      const high = last[1] > last[0] ? 1 : 0;
      const at = Math.min(Y(last[high]) + 3, Y(last[1 - high]) - 9);
      for (const [side, ty] of [[high, at], [1 - high, Math.max(at + 12, Y(last[1 - high]) + 3)]]) {
        svg.append(text(X(model.liveMs) + 8, ty, V.SIDE[side] + ' ' + last[side], 'axis strong'));
      }
      model.goalMarks = model.events.filter((e) => e.type === 'goal');
      for (const g of model.goalMarks) {
        const at = line.find((p) => p.t === g.t) || line[line.length - 1];
        const x = X(g.t);
        const gy = Y(at.score[g.side]) + (g.side ? 2 : -2);
        svg.append(mark(g.key, [V.describe(g), 'Score ' + at.score[0] + '–' + at.score[1]], pick, hit(x, gy),
          s('circle', { cx: x, cy: gy, r: 8, class: `dot side${g.side}` }), text(x, gy + 3.5, V.SIDE[g.side][0], 'in', 'middle')));
      }
    } else {
      svg.append(text(left + 8, sc.mid + 4, 'Score steps unavailable: goals are not completely recorded.', 'lbl'));
    }

    const none = (laneName, family, what) => {
      const cov = model.coverage[family];
      const any = model.events.some((e) => C.FAMILY_OF[e.type] === family);
      const l = lanes[laneName];
      if (cov === 'absent') svg.append(text(left + 8, l.mid + 4, what + ' unavailable: not recorded.', 'lbl'));
      else if (cov === 'partial') svg.append(text(left + plotW + 16, l.y + 10, any ? 'partial record' : 'partial record, none seen', 'tiny', 'end'));
    };
    none('s0', 'shots', 'Shots');
    none('fights', 'fights', 'Fights');
    none('cards', 'cards', 'Cards');
    none('p0', 'presence', 'Players off');

    for (const e of model.events) {
      if (e.period === 'pens') continue;
      const x = X(e.t);
      if (e.type === 'shot') {
        const l = lanes['s' + e.side];
        svg.append(mark(e.key, [V.describe(e)], pick, hit(x, l.mid), s('g', { class: `side${e.side}` }, shape(e.outcome, x, l.mid, 6))));
      } else if (e.type === 'fight') {
        const my = lanes.fights.mid;
        svg.append(mark(e.key, [V.describe(e)], pick, hit(x, my),
          s('path', { d: `M${x} ${my - 11}L${x + 11} ${my}L${x} ${my + 11}L${x - 11} ${my}Z`, class: `dot side${e.side}` }),
          text(x, my + 3.5, V.SIDE[e.side][0], 'in', 'middle')));
      } else if (e.type === 'card') {
        const my = lanes.cards.mid;
        const dx = e.side ? 5 : -5; // two cards can come in the same moment
        svg.append(mark(e.key, [V.describe(e)], pick, hit(x + dx, my),
          s('rect', { x: x + dx - 6, y: my - 10, width: 12, height: 18, rx: 2, class: `card ${e.color}` }),
          text(x + dx, my + 3, V.SIDE[e.side][0], e.color === 'red' ? 'in' : 'in dark', 'middle')));
      }
    }
    bars.forEach((list, side) => {
      const l = lanes['p' + side];
      list.forEach((d, i) => {
        const x = X(d.fromMs);
        const w = Math.max(4, X(d.toMs) - x);
        const by = l.y + 4 + rows[side][i] * 18;
        const label = V.SLOT[d.slot] + (d.open ? ' · still out' : '');
        svg.append(mark(d.key, [V.SIDE[side] + ' ' + V.SLOT[d.slot] + ' off ' + V.time(d.fromMs) + ' to ' + V.time(d.toMs),
          V.REASON[d.reason] + (d.open ? '; never came back' : '')], pick,
        s('rect', { x: x - 4, y: by - 4, width: w + 8, height: 22, class: 'hit' }),
        s('rect', { x, y: by, width: w, height: 14, rx: 3, class: `bar side${side}` + (d.open ? ' open' : '') }),
        w > label.length * 6.2 + 8 ? text(x + 5, by + 11, label, 'in') : null));
      });
    });
    const men = model.summary && model.summary.manpower;
    if (men) {
      for (const seg of men) {
        const x = X(seg.fromMs);
        const w = X(seg.toMs) - x;
        const even = seg.players[0] === seg.players[1];
        svg.append(s('rect', { x: x + 1, y: lanes.men.y + 3, width: Math.max(1, w - 2), height: 18, rx: 3, class: even ? 'men' : 'men uneven' },
          s('title', { text: `Blue ${seg.players[0]}, Red ${seg.players[1]}, ${V.time(seg.fromMs)} to ${V.time(seg.toMs)}` })));
        if (w >= 30) svg.append(text(x + w / 2, lanes.men.y + 16, seg.players[0] + 'v' + seg.players[1], even ? 'axis' : 'axis strong', 'middle'));
      }
    } else {
      svg.append(text(left + 8, lanes.men.mid + 4, 'Players on the pitch unavailable.', 'lbl'));
    }

    // The shootout has no live time, so it stands apart from the clock.
    if (shootW) {
      const x0 = left + plotW + 54; // clear of the final score
      svg.append(s('rect', { x: x0, y: 26, width: shootW - 10, height: H - 30, rx: 6, class: 'shootout' }),
        text(x0 + 8, 40, 'Shootout', 'lbl strong'));
      const count = [0, 0];
      for (const k of kicks) {
        const x = x0 + 14 + count[k.side]++ * 18;
        const l = lanes['s' + k.side];
        svg.append(mark(k.key, [V.describe(k)], pick, hit(x, l.mid, 9),
          s('g', { class: `side${k.side}` }, shape(k.scored ? 'goal' : 'off', x, l.mid, 5))));
      }
      const pens = model.summary && model.summary.pens;
      svg.append(text(x0 + 8, lanes.fights.mid + 4, pens ? 'Pens ' + pens[0] + '–' + pens[1] : 'No result', 'lbl'));
      if (!kicks.length) svg.append(text(x0 + 8, lanes.cards.mid + 4, 'kicks not recorded', 'tiny'));
    }
    return rove(svg);
  };

  // ---------- Pitch ----------
  function pitchBase(width, label) {
    const w = Math.max(260, Math.floor(width));
    const pad = 10;
    const goal = 12;
    const pw = w - pad * 2 - goal;
    const ph = (pw * C.PITCH.h) / C.PITCH.w;
    const H = ph + pad * 2;
    const X = (v) => pad + v * pw;
    const Y = (v) => pad + v * ph;
    const svg = s('svg', { width: w, height: H, viewBox: `0 0 ${w} ${H}`, class: 'pitch', role: 'group', 'aria-label': label },
      s('rect', { x: X(0), y: Y(0), width: pw, height: ph, class: 'turf' }),
      [1, 3, 5, 7].map((i) => s('rect', { x: X(i / 8), y: Y(0), width: pw / 8, height: ph, class: 'mow' })),
      s('g', { class: 'chalk' },
        s('rect', { x: X(0), y: Y(0), width: pw, height: ph }),
        s('line', { x1: X(0.5), x2: X(0.5), y1: Y(0), y2: Y(1) }),
        s('circle', { cx: X(0.5), cy: Y(0.5), r: ph * 0.16 }),
        s('rect', { x: X(0), y: Y(0.22), width: pw * 0.14, height: ph * 0.56 }),
        s('rect', { x: X(0.86), y: Y(0.22), width: pw * 0.14, height: ph * 0.56 })),
      s('rect', { x: X(1), y: Y(C.PITCH.goalY0), width: goal, height: Y(C.PITCH.goalY1) - Y(C.PITCH.goalY0), class: 'goalmouth' }));
    return { svg, X, Y, w, ph };
  }

  // Shots, all drawn attacking right. With sides, each mark carries B or R as well as its colour.
  G.shotMap = function (shots, width, pick, sides) {
    const p = pitchBase(width, 'Shot map, attacking to the right. Arrow keys move between shots; the list beside it names each one.');
    for (const sh of shots) {
      if (!sh.origin) continue;
      const x = p.X(sh.origin.x);
      const y = p.Y(sh.origin.y);
      p.svg.append(mark(sh.key, sh.lines, pick, hit(x, y),
        s('g', { class: sides ? `side${sh.side}` : 'ink' }, shape(sh.outcome, x, y, sides ? 6 : 4.5)),
        sides ? text(x + 8, y - 6, V.SIDE[sh.side][0], 'onpitch') : null));
    }
    return rove(p.svg);
  };
  // The keeper of the picked shot, drawn on the same map.
  G.showKeeper = function (svg, keeper) {
    for (const old of svg.querySelectorAll('.keeper')) old.remove();
    if (!keeper) return;
    const box = svg.querySelector('.turf');
    const x = Number(box.getAttribute('x')) + keeper.x * Number(box.getAttribute('width'));
    const y = Number(box.getAttribute('y')) + keeper.y * Number(box.getAttribute('height'));
    svg.append(s('g', { class: 'keeper', 'aria-hidden': 'true' },
      s('rect', { x: x - 3, y: y - 11, width: 6, height: 22, rx: 3 }), text(x, y + 22, 'keeper', 'onpitch', 'middle')));
  };

  // Conversion by zone: deeper colour, more of the known shots went in. Numbers say the same.
  G.zoneMap = function (zones, width, pick, chosen) {
    const p = pitchBase(width, 'Conversion by zone, attacking to the right. Choose a zone to list its shots.');
    p.svg.append(s('defs', {}, hatch('nozone')));
    const xs = C.ZONES.x;
    const ys = C.ZONES.y;
    for (const z of zones) {
      const x = p.X(xs[z.x]);
      const y = p.Y(ys[z.y]);
      const w = p.X(xs[z.x + 1]) - x;
      const ht = p.Y(ys[z.y + 1]) - y;
      const m = V.measure(z.conversion);
      const key = z.x + ',' + z.y;
      const known = z.conversion.den;
      const lines = [G.zoneName(z), m.missing ? 'Conversion unavailable' : m.value + ' scored (' + m.detail + ')',
        V.plural(z.attempts, 'attempt') + (z.unresolved ? ', ' + z.unresolved + ' unresolved' : '')];
      const fill = s('rect', { x: x + 1, y: y + 1, width: w - 2, height: ht - 2, rx: 2, class: 'zone' });
      if (m.missing) fill.style.fill = 'url(#nozone)';
      else fill.style.fillOpacity = String(0.12 + 0.55 * z.conversion.value);
      const big = w >= 30 && ht >= 26;
      const el = mark(key, lines, pick, fill,
        big ? text(x + w / 2, y + ht / 2 + (ht >= 34 ? -2 : 4), known ? z.conversion.num + '/' + known : '?', 'zn', 'middle') : null,
        big && ht >= 34 && !m.missing ? text(x + w / 2, y + ht / 2 + 12, m.value, 'zp', 'middle') : null);
      if (key === chosen) el.classList.add('is-selected');
      el.setAttribute('aria-pressed', String(key === chosen));
      p.svg.append(el);
    }
    return rove(p.svg);
  };
  const BANDS_X = ['own half', 'far range', 'mid range', 'close', 'point blank'];
  const BANDS_Y = ['left wing', 'left of goal', 'in front of goal', 'right of goal', 'right wing'];
  G.zoneName = (z) => BANDS_X[z.x][0].toUpperCase() + BANDS_X[z.x].slice(1) + ', ' + BANDS_Y[z.y];

  // ---------- A count a day ----------
  // One series, so no legend: the heading names it. Every day of the range has its place, empty ones too.
  G.dayBars = function (days, key, width, label) {
    const W = Math.max(260, Math.floor(width));
    const H = 150;
    const left = 30;
    const top = 16;
    const bottom = 20;
    const plotW = W - left - 6;
    const plotH = H - top - bottom;
    const most = Math.max(1, ...days.map((d) => d[key]));
    const step = plotW / Math.max(1, days.length);
    const bw = Math.min(22, Math.max(1.5, step - 2));
    const Y = (n) => top + plotH - (n / most) * plotH;
    const svg = s('svg', { width: W, height: H, viewBox: `0 0 ${W} ${H}`, class: 'daybars', role: 'group',
      'aria-label': label + '. Arrow keys move between days; the table below lists them.' });
    for (const n of [...new Set([0, Math.ceil(most / 2), most])]) {
      svg.append(s('line', { x1: left, x2: W - 6, y1: Y(n), y2: Y(n), class: 'grid' }), text(left - 5, Y(n) + 3.5, String(n), 'axis', 'end'));
    }
    days.forEach((d, i) => {
      if (!d[key]) return;
      const x = left + i * step + (step - bw) / 2;
      const y = Y(d[key]);
      const r = Math.min(4, bw / 2, top + plotH - y);
      const bar = s('path', { class: 'daybar', d: `M${x} ${top + plotH}V${y + r}Q${x} ${y} ${x + r} ${y}H${x + bw - r}Q${x + bw} ${y} ${x + bw} ${y + r}V${top + plotH}Z` });
      const el = mark(d.day, [d.day + ': ' + d[key], V.plural(d.matches, 'match', 'matches') + ', ' + V.plural(d.sessions, 'session')], () => {},
        s('rect', { x: left + i * step, y: top, width: Math.max(1, step), height: plotH, class: 'hit' }), bar);
      el.setAttribute('role', 'img');
      svg.append(el);
    });
    const at = days.length > 1 ? [[0, 'start'], [days.length - 1, 'end']] : [[0, 'start']];
    if (W >= 420 && days.length > 4) at.push([Math.floor(days.length / 2), 'middle']);
    for (const [i, anchor] of at) {
      const x = anchor === 'start' ? left : anchor === 'end' ? W - 6 : left + (i + 0.5) * step;
      svg.append(text(x, H - 5, days[i].day, 'axis', anchor));
    }
    return rove(svg);
  };

  // ---------- Small bars, dots and intervals ----------
  // A share from 0 to 1 as a thin bar. Unavailable is hatched-empty, zero is a tick at the start.
  G.bar = function (value, max) {
    const svg = s('svg', { class: 'minibar', viewBox: '0 0 100 10', preserveAspectRatio: 'none', 'aria-hidden': 'true' });
    if (value === null) return add(svg, [s('rect', { x: 0.5, y: 1, width: 99, height: 8, class: 'none' })]);
    return add(svg, [s('rect', { x: 0, y: 1, width: 100, height: 8, class: 'track' }),
      s('rect', { x: 0, y: 1, width: value > 0 ? Math.max(1, (value / (max || 1)) * 100) : 0.8, height: 8, class: 'val' })]);
  };

  G.split = function (parts, total) {
    const bar = h('div', { class: 'split', role: 'img', 'aria-label': parts.map((p) => p.name + ' ' + p.n).join(', ') });
    for (const p of parts) {
      if (!p.n) continue;
      const seg = h('span', { class: 'seg ' + p.cls, title: p.name + ': ' + p.n + ' of ' + total, text: String(p.n) });
      seg.style.flexGrow = String(p.n);
      bar.append(seg);
    }
    return bar;
  };

  // Two builds on one scale: A is a circle, B a square.
  G.dots = function (row, max) {
    const svg = s('svg', { class: 'dots', viewBox: '0 0 200 34', 'aria-hidden': 'true' }, s('line', { x1: 10, x2: 190, y1: 17, y2: 17, class: 'grid' }));
    const X = (v) => 10 + (v / max) * 180;
    if (row.a.value !== null) svg.append(s('circle', { cx: X(row.a.value), cy: 11, r: 5.5, class: 'buildA' }));
    else svg.append(text(10, 13, 'A unavailable', 'tiny'));
    if (row.b.value !== null) svg.append(s('rect', { x: X(row.b.value) - 5, y: 18, width: 10, height: 10, class: 'buildB' }));
    else svg.append(text(10, 30, 'B unavailable', 'tiny'));
    return svg;
  };
  G.interval = function (row, extent) {
    const svg = s('svg', { class: 'dots', viewBox: '0 0 200 34', 'aria-hidden': 'true' }, s('line', { x1: 100, x2: 100, y1: 2, y2: 32, class: 'zero' }));
    const X = (v) => 100 + (v / extent) * 90;
    if (row.diff === null) return add(svg, [text(108, 21, 'unavailable', 'tiny')]);
    if (row.interval) {
      svg.append(s('path', { class: 'whisker', d: `M${X(row.interval.lo)} 17H${X(row.interval.hi)}M${X(row.interval.lo)} 11v12M${X(row.interval.hi)} 11v12` }));
    }
    svg.append(s('path', { d: `M${X(row.diff)} 11l6 6l-6 6l-6-6Z`, class: 'diffmark' }));
    return svg;
  };
})(typeof globalThis !== 'undefined' ? globalThis : window);
