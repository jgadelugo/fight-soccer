'use strict';
// Wave 5A report: the views. Each takes the page's state and one source of the analysis and returns nodes.
(function (root) {
  const W5 = (root.W5 = root.W5 || {});
  const C = W5.contract;
  const V = W5.view;
  const P = W5.shared;
  const G = W5.charts;
  const h = G.h;
  const S = (W5.sections = {});

  // ---------- Shared pieces ----------
  const sparseMark = () => h('span', { class: 'sparse', title: 'Too few to lean on. See Data and definitions for the limits.' }, h('span', { 'aria-hidden': 'true', text: '⚠ ' }), 'small sample');
  // One measure in a cell: the figure, what it is out of, and whether the sample is small.
  function figure(m) {
    const t = V.measure(m);
    return h('span', { class: 'figure' }, h('b', { class: t.missing ? 'missing' : '', text: t.value }),
      h('span', { class: 'of', text: t.detail }), t.sparse && !t.missing ? sparseMark() : null);
  }
  function table(caption, head, rows, cls) {
    return h('div', { class: 'scroll', tabindex: '0', role: 'region', 'aria-label': caption },
      h('table', { class: cls || '' }, h('caption', { text: caption }),
        h('thead', {}, h('tr', {}, head.map((t) => h('th', { scope: 'col', text: t })))),
        h('tbody', {}, rows.map((r) => h('tr', r.attrs || {}, (r.cells || r).map((c, i) =>
          h(i ? 'td' : 'th', i ? {} : { scope: 'row' }, c)))))));
  }
  const section = (title, note, ...kids) => h('section', {}, h('h2', { text: title }), note ? h('p', { class: 'note', text: note }) : null, kids);
  const excluded = (family, part) => V.coverageLine(family, part);
  const button = (label, onclick, attrs) => h('button', Object.assign({ type: 'button', onclick, text: label }, attrs));
  // A long list, shown a page at a time.
  function paged(ctx, id, all, size, draw) {
    const limit = ctx.state.limits[id] || size;
    return [draw(all.slice(0, limit)), all.length > limit
      ? button('Show more (' + (all.length - limit) + ' not shown)', () => { ctx.state.limits[id] = limit + size * 4; ctx.render(); }, { 'data-focus': 'more-' + id })
      : null];
  }
  function choice(label, value, options, onchange, id) {
    const sel = h('select', { id, 'data-focus': id, onchange: (e) => onchange(e.target.value) },
      options.map(([v, t]) => h('option', { value: v, text: t })));
    sel.value = value;
    return h('label', { class: 'field' }, label + ' ', sel);
  }

  // ---------- Who played ----------
  // Shots and fights can be split by whose side it was, where the data has both.
  const whoNow = (ctx) => {
    const mine = ctx.matches.filter((m) => m.source === ctx.state.source);
    return P.hasBoth(mine) ? { offered: true, who: ctx.state.who === 'both' ? null : ctx.state.who } : { offered: false, who: null };
  };
  const whoChoice = (ctx, label) => [
    choice(label, ctx.state.who, [['both', 'Everybody'], ['person', 'A person’s side'], ['cpu', 'The computer’s side']],
      (v) => { ctx.state.who = v; ctx.state.limits = {}; ctx.state.zone = null; ctx.render(); }, 'who'),
    h('p', { class: 'note', text: 'A person’s side is a side somebody played; its team mates may be the computer.' }),
  ];

  // ---------- Overview ----------
  S.overview = function (ctx, data) {
    const done = data.completion;
    const tile = (label, m, extra) => {
      const t = V.measure(m);
      return h('li', {}, h('span', { class: 'label', text: label }), h('b', { class: t.missing ? 'missing' : '', text: t.value }),
        h('span', { class: 'of', text: t.detail }), extra ? h('span', { class: 'of', text: extra }) : null, t.sparse && !t.missing ? sparseMark() : null);
    };
    const plain = (label, value, detail, extra) => h('li', {}, h('span', { class: 'label', text: label }), h('b', { text: String(value) }),
      h('span', { class: 'of', text: detail }), extra ? h('span', { class: 'of', text: extra }) : null);
    const left = (part) => (part.excluded ? V.plural(part.excluded, 'match', 'matches') + ' left out' : 'none left out');
    const flow = data.flow;
    const tiles = h('ul', { class: 'tiles' },
      plain('Matches', done.total, done.completed + ' of ' + done.total + ' completed'),
      tile('Completion', done.share),
      tile('Lead changes a match', flow.leadChanges, left(flow)),
      tile('Comebacks', flow.comebacks, left(flow)),
      tile('Late goals', flow.lateGoals, left(flow)),
      tile('Shot conversion', data.shots.all.conversion, left(data.shots)),
      plain('Fights', data.fights.eligible ? data.fights.total : 'unavailable', 'in ' + V.plural(data.fights.eligible, 'match', 'matches') + ' that record fights', left(data.fights)));

    const checkpoints = flow.checkpoints.map((c) => {
      const total = c.tied + c.side0 + c.side1 + c.unavailable;
      return h('div', { class: 'checkpoint' }, h('h3', { text: Math.round(c.fraction * 100) + '% of regulation' }),
        total ? G.split([{ name: 'Blue ahead', n: c.side0, cls: 'side0' }, { name: 'Level', n: c.tied, cls: 'level' },
          { name: 'Red ahead', n: c.side1, cls: 'side1' }, { name: 'Ended earlier', n: c.unavailable, cls: 'none' }], total)
          : h('p', { class: 'missing', text: 'unavailable' }));
    });
    const f = flow.firstGoal;
    const r = flow.results;
    return [
      tiles,
      h('div', { class: 'two' },
        section('Who was ahead', excluded('goals', flow),
          h('ul', { class: 'legend' }, [['side0', 'Blue ahead'], ['level', 'Level'], ['side1', 'Red ahead'], ['none', 'Match ended earlier']]
            .map(([cls, label]) => h('li', {}, h('span', { class: 'swatch ' + cls }), label))),
          checkpoints,
          table('Lead at each checkpoint, in matches', ['Point in regulation', 'Blue ahead', 'Level', 'Red ahead', 'Unavailable'],
            flow.checkpoints.map((c) => [Math.round(c.fraction * 100) + '%', c.side0, c.tied, c.side1, c.unavailable]), 'num')),
        section('How matches went', null,
          table('Flow of play', ['Measure', 'Value'], [
            ['Median time to first goal', f.medianMs === null ? h('span', { class: 'missing', text: 'unavailable' }) : V.time(f.medianMs) + ' (' + V.plural(f.matches, 'match', 'matches') + ' with a goal)'],
            ['First scorer went on to win', figure(f.scorerWon)],
            ['Time spent level', figure(flow.tied)],
            ['Went to golden goal, extra time or penalties', figure(flow.overtime)],
            ['Goals after regulation', String(flow.extraGoals)],
            ['Shootouts', String(flow.shootouts)],
            ['Rematches', ctx.shared ? h('span', { class: 'missing', text: 'not shared' }) : String(flow.rematches)],
            ['Completed: Blue won in play', String(r.side0)],
            ['Completed: Red won in play', String(r.side1)],
            ['Completed: draws', String(r.draws)],
            ['Shootout wins, Blue and Red', r.pens0 + ' and ' + r.pens1],
          ], 'num'),
          table('How matches ended', ['Status', 'Matches'], C.STATUSES.map((k) => [V.STATUS[k], String(done[k])]), 'num'),
          table('What was recorded, in matches', ['Events', 'Complete', 'Partial', 'Not recorded'],
            C.FAMILIES.map((k) => [k, data.coverage[k].complete, data.coverage[k].partial, data.coverage[k].absent]), 'num'))),
    ];
  };

  // ---------- One match ----------
  function shotLines(e) {
    return [V.describe(e), 'Type: ' + V.flags(e.flags) + (e.deflected ? ', deflected' : '')];
  }
  function detail(model, e) {
    if (!e) return [h('p', { class: 'note', text: 'Pick a shot, fight, card or dismissal in the timeline, the pitch or the table.' })];
    const rows = [];
    const row = (k, v) => rows.push(h('dt', { text: k }), h('dd', {}, v));
    if (e.type === 'shot') {
      row('Outcome', V.OUTCOME[e.outcome]);
      row('Type', V.flags(e.flags) + (e.deflected ? ', deflected' : ''));
      row('Move', e.move || 'none recorded');
      row('Keeper', e.keeper ? V.KEEPER[C.keeperBand(e.keeper)].toLowerCase() : 'position unknown');
      row('Where', e.origin ? G.zoneName(C.zoneOf(e.origin)) : 'location unknown');
      row('Players on pitch', e.info && e.info.players ? e.info.players[0] + ' v ' + e.info.players[1] + ' (shooter’s side first)' : 'unavailable');
      if (e.reboundOf) row('Rebound of', 'an earlier shot');
    } else if (e.type === 'fight') {
      const f = e.info;
      row('Against', V.SIDE[1 - e.side] + ' ' + (V.SLOT[e.foeSlot] || 'unknown'));
      row('Winner', e.winnerSide === null ? 'unknown' : V.SIDE[e.winnerSide]);
      if (!f) row('More', 'unavailable: fights are not completely recorded in this match');
      else {
        row('Starter was', f.situation === 'unknown' ? 'unknown (goals not complete)' : f.situation);
        row('Cards', f.cards === null ? 'unavailable' : f.cards.map((c) => V.SIDE[c.side] + ' ' + c.color).join(', ') || 'none');
        row('Sent off', f.departures === null ? 'unavailable' : f.departures.map((d) => V.SIDE[d.side] + ' ' + V.SLOT[d.slot] + ' until ' + (d.open ? 'the end' : V.time(d.toMs))).join(', ') || 'nobody');
        const a = f.after;
        const n = (v) => (v === null ? 'unavailable' : String(v));
        row('Next ' + V.time(f.windowEndMs - f.t) + ', starter’s side', 'goals ' + n(a.goalsFor) + ' for, ' + n(a.goalsAgainst) + ' against; shots ' + n(a.shotsFor) + ' for, ' + n(a.shotsAgainst) + ' against');
      }
    } else if (e.type === 'depart') {
      const d = model.departures.find((x) => x.key === e.key);
      row('Reason', V.REASON[d.reason]);
      row('Off', V.time(d.fromMs) + (d.open ? ', never came back' : ' to ' + V.time(d.toMs)));
    } else if (e.type === 'card') {
      row('Card', e.color);
      row('From a fight', e.fightId ? 'yes' : 'no');
    }
    return [h('h3', { text: V.describe(e) }), h('dl', {}, rows)];
  }

  S.matches = function (ctx, data) {
    const st = ctx.state;
    const rows = data.matches;
    let chosen = rows.find((m) => m.matchId === st.matchId);
    if (!chosen) {
      // The game worked out by hand is the one to start with.
      chosen = rows.find((m) => m.matchId === 'syn-example-comeback') || rows[0];
      st.matchId = chosen.matchId;
      st.eventKey = null;
    }
    // Keep the picked match in the shown part of a long list.
    const at = rows.indexOf(chosen);
    if (at >= (st.limits.matches || 50)) st.limits.matches = at + 1;
    const info = ctx.shared ? ctx.shared.info : null;
    const open1 = (id) => { st.matchId = id; st.eventKey = null; ctx.render(); };
    const head = ['Match', 'Result', 'Score', 'Live time', 'Build', 'Setup'].concat(info ? ['Day received', 'Session'] : []);
    const list = paged(ctx, 'matches', rows, 50, (part) => table('Matches (' + rows.length + ')', head,
      part.map((m) => {
        const setup = ctx.byId.get(m.matchId).setup;
        const x = info ? info.get(m.matchId) : null;
        const on = m.matchId === chosen.matchId;
        return {
          attrs: { class: on ? 'on' : '' },
          cells: [button(V.shortId(m.matchId), () => open1(m.matchId), { class: 'link', title: m.matchId, 'data-focus': 'm-' + m.matchId, 'aria-current': on ? 'true' : null }),
            (m.status === 'completed' ? '' : '⏹ ') + V.result(m), V.score(m), V.time(m.liveMs), m.build,
            setup.mode + ' · ' + setup.ruleset + ' · ' + setup.venue].concat(info ? [x ? x.day : '–', x ? x.session.slice(0, 8) + '…' : '–'] : []),
        };
      }), 'num'));

    const record = ctx.byId.get(chosen.matchId);
    const model = V.matchModel(record, chosen, data);
    const byKey = new Map(model.events.map((e) => [e.key, e]));
    const panel = h('div', { class: 'detail', 'aria-live': 'polite' });
    let pitchSvg = null;
    const paint = () => {
      const e = byKey.get(st.eventKey);
      for (const el of ctx.view.querySelectorAll('[data-key]')) {
        const on = el.getAttribute('data-key') === st.eventKey;
        el.classList.toggle('is-selected', on);
        if (el.getAttribute('role') === 'button') el.setAttribute('aria-pressed', String(on));
      }
      panel.replaceChildren(...detail(model, e));
      if (pitchSvg) G.showKeeper(pitchSvg, e && e.type === 'shot' ? e.keeper : null);
    };
    const pick = (key) => { st.eventKey = key; paint(); };
    ctx.after(paint);
    // Drawing again puts the list back at its top: bring the picked match into it.
    ctx.after(() => {
      const box = ctx.view.querySelector('.matchlist');
      const row = box.querySelector('tr.on');
      const above = row.getBoundingClientRect().top - box.getBoundingClientRect().top;
      if (above + row.offsetHeight > box.clientHeight) box.scrollTop += above - box.clientHeight / 2;
    });

    const shots = model.events.filter((e) => e.type === 'shot').map((e) => Object.assign({}, e, { lines: shotLines(e) }));
    const unlocated = shots.filter((e) => !e.origin).length;
    const cov = model.coverage.shots;
    const pitch = h('div', { class: 'chart' });
    if (cov !== 'absent') ctx.draw(pitch, (w) => (pitchSvg = G.shotMap(shots, w, pick, true)));
    const timeline = h('div', { class: 'scroll', tabindex: '0', role: 'region', 'aria-label': 'Match timeline, scrolls sideways on a narrow screen' });
    ctx.draw(timeline, (w) => G.timeline(model, w, pick));

    const events = model.events.filter((e) => e.type !== 'return');
    const m = chosen;
    // The other matches of the same visit, as far as anything says what order they came in.
    const visit = info ? P.session(rows, info, m.matchId) : null;
    const step = (to, label, id) => button(label, () => open1(visit.ids[to]), { 'data-focus': id, id, disabled: to < 0 || to >= visit.ids.length || null });
    const stepper = visit ? h('div', { class: 'visit' },
      h('p', { text: 'Match ' + (visit.at + 1) + ' of ' + visit.ids.length + ' of this session, received ' + info.get(m.matchId).day }),
      h('div', { class: 'row' }, step(visit.at - 1, '‹ Earlier', 'earlier'), step(visit.at + 1, 'Later ›', 'later')),
      visit.ids.length > 1 ? h('p', { class: 'note', text: visit.known ? 'In the order they arrived. The game sends the oldest first, so that is nearly always the order played.' : 'Only the day each match arrived is known. Within one day this is not the order they were played in.' }) : null) : null;
    return [
      h('div', { class: 'matchlist' }, list),
      h('div', { class: 'matchhead' },
        h('h2', {}, h('span', { class: 'team side0', text: 'Blue' }), ' ' + V.score(m) + ' ', h('span', { class: 'team side1', text: 'Red' })),
        h('p', { class: 'note ids', text: [m.matchId, V.result(m), 'started ' + m.startScore.join('–'), V.time(m.liveMs) + ' of live time'].join(' · ') }),
        h('p', { class: 'note', text: P.sidesLine(record) }),
        stepper,
        model.unfinished ? h('p', { class: 'unfinished', text: '⏹ Unfinished match: it counts towards completion, never towards wins.' }) : null),
      h('div', { class: 'match' },
        h('div', { class: 'main' }, timeline,
          h('details', { open: st.eventsOpen || null, ontoggle: (e) => { st.eventsOpen = e.target.open; } },
            h('summary', { text: 'All events as a table (' + events.length + ')' }),
            paged(ctx, 'events', events, 100, (part) => table('Events in order', ['When', 'What happened'], part.map((e) => ({
              attrs: { 'data-key': e.key },
              cells: [e.period === 'pens' ? 'Shootout' : V.time(e.t), button(V.describe(e), () => pick(e.key), { class: 'link', 'data-focus': 'e-' + e.key })],
            })), 'num')))),
        h('aside', {},
          h('h3', { text: 'Shot map' }),
          cov === 'absent' ? h('p', { class: 'missing', text: 'Shot map unavailable: shots were not recorded in this match.' })
            : [h('p', { class: 'note', text: 'Both sides drawn attacking right, B or R beside each shot.' + (cov === 'partial' ? ' Partial record: some shots are missing.' : '') + (unlocated ? ' ' + V.plural(unlocated, 'shot') + ' with no recorded place.' : '') }), pitch, G.legend()],
          panel)),
    ];
  };

  // ---------- Shot analysis ----------
  const MAP_CAP = 2000; // more marks than this is a smudge, and slow
  S.shots = function (ctx, data) {
    const st = ctx.state;
    const split = whoNow(ctx);
    let sh = data.shots;
    if (split.who) {
      const only = W5.metrics.analyze(P.onlyShotsBy(ctx.matches, split.who), V.toFilter(st.source, st.chosen)).sources.find((s) => s.source === st.source);
      if (only) sh = only.shots;
    }
    if (!sh.eligible) return [section('Shots', null, h('p', { class: 'missing', text: 'Unavailable: no match here records shots completely. ' + excluded('shots', sh) }))];

    const key = (x) => x.matchId + '/' + x.id;
    const open = (x) => ctx.openMatch(x.matchId, key(x));
    const list = st.zone ? sh.list.filter((x) => x.zone && x.zone.x + ',' + x.zone.y === st.zone) : sh.list;
    const zone = sh.byZone.find((z) => z.x + ',' + z.y === st.zone);
    const map = h('div', { class: 'chart' });
    ctx.draw(map, (w) => G.zoneMap(sh.byZone, w, (k) => { st.zone = st.zone === k ? null : k; st.limits.shots = 0; ctx.render(); }, st.zone));
    const dots = h('div', { class: 'chart' });
    const located = list.filter((x) => x.origin);
    ctx.draw(dots, (w) => G.shotMap(located.slice(0, MAP_CAP).map((x) => Object.assign({}, x, {
      key: key(x), lines: [V.SIDE[x.side] + ' ' + (V.SLOT[x.slot] || '') + ' · ' + V.OUTCOME[x.outcome], V.shortId(x.matchId) + ' at ' + V.time(x.t), V.flags(x.flags)],
    })), w, (k) => open(located.find((x) => key(x) === k)), false));

    const groups = (caption, pairs) => table(caption, ['Group', 'Scored, of shots with a known outcome', '', 'Attempts', 'Unresolved', 'No place'],
      pairs.map(([name, g]) => [name, figure(g.conversion), G.bar(g.conversion.value), g.attempts, g.unresolved, g.unlocated]), 'num groups');

    return [
      split.offered ? h('div', { class: 'who' }, whoChoice(ctx, 'Shots by')) : null,
      split.who ? h('p', { class: 'caution', text: 'Only shots by ' + P.WHO[split.who] + '.' }) : null,
      h('p', { class: 'note', text: excluded('shots', sh) + ' ' + V.plural(sh.all.attempts, 'attempt') + '; ' + sh.all.unlocated + ' with no recorded place (not on the maps); ' + sh.all.unresolved + ' with an unresolved outcome (not in conversion).' }),
      h('div', { class: 'two' },
        section('Conversion by zone', 'Every shot drawn attacking right. Deeper colour means more went in; each cell shows goals out of known shots. Choose a cell to list its shots.', map,
          table('Zones with attempts', ['Zone', 'Scored', 'Attempts', 'Unresolved'], sh.byZone.map((z) => [
            button(G.zoneName(z), () => { st.zone = z.x + ',' + z.y; st.limits.shots = 0; ctx.render(); }, { class: 'link', 'data-focus': 'z-' + z.x + z.y, 'aria-pressed': String(st.zone === z.x + ',' + z.y) }),
            figure(z.conversion), z.attempts, z.unresolved]), 'num')),
        section(zone ? 'Shots from: ' + G.zoneName(zone) : 'Every located shot', 'Choose a shot to open its match.' + (located.length > MAP_CAP ? ' The map draws the first ' + MAP_CAP + ' of ' + located.length + '.' : ''),
          st.zone ? button('Show all zones', () => { st.zone = null; ctx.render(); }, { 'data-focus': 'allzones' }) : null,
          dots, G.legend(),
          paged(ctx, 'shots', list, 15, (part) => table('Shots listed (' + list.length + ')', ['Match and time', 'Side', 'Outcome', 'Type', 'Players'], part.map((x) => [
            button(V.shortId(x.matchId) + ' ' + V.time(x.t), () => open(x), { class: 'link', title: x.matchId }), V.SIDE[x.side], V.OUTCOME[x.outcome], V.flags(x.flags),
            x.players ? x.players[0] + 'v' + x.players[1] : 'unavailable']), 'num')))),
      section('By shot type', 'Types overlap: a timed chip counts as both, so do not add the rows up.',
        groups('Conversion by shot type', Object.keys(V.TYPE).map((k) => [V.TYPE[k], sh.byType[k]]))),
      h('div', { class: 'two' },
        section('By where the keeper was', 'Depth of the keeper being shot at.', groups('Conversion by keeper depth', Object.keys(V.KEEPER).map((k) => [V.KEEPER[k], sh.byKeeper[k]]))),
        section('By side', null, groups('Conversion by side', sh.bySide.map((g, i) => [V.SIDE[i], g])))),
    ];
  };

  // ---------- Fights ----------
  const RATES = [['goalsFor', 'Goals for'], ['goalsAgainst', 'Goals against'], ['shotsFor', 'Shots for'], ['shotsAgainst', 'Shots against']];
  const ROLL = { up: 'A player up', level: 'Level numbers', down: 'A player down' };
  S.fights = function (ctx, data) {
    const st = ctx.state;
    const split = whoNow(ctx);
    const f = split.who ? P.fightsBy(data.fights, ctx.matches, split.who) : data.fights;
    const mp = data.manpower;
    const out = [h('p', { class: 'caution', text: 'These are associations, not effects: the side that picks a fight may differ in other ways, such as already chasing the game.' })];
    if (split.offered) out.push(h('div', { class: 'who' }, whoChoice(ctx, 'Fights started by')));
    if (split.who) out.push(h('p', { class: 'note', text: 'Only fights started by ' + P.WHO[split.who] + '. Playing a player up or down, below, is not split: it has its own choice of side.' }));

    if (!f.eligible) out.push(section('Fights', null, h('p', { class: 'missing', text: 'Unavailable: no match here records fights completely.' })));
    else {
      out.push(h('div', { class: 'two' },
        section('Fights', excluded('fights', f),
          table('Fight results', ['Measure', 'Value'], [
            ['Fights', String(f.total)], ['Winner unknown', String(f.unknownWinner)], ['Won by the side that started it', figure(f.initiatorWins)],
          ], 'num')),
        section('Cards and dismissals', 'Cards linked to a fight. A dismissal is a player leaving the pitch, never guessed from a card.',
          table('Cards from fights (recorded in ' + V.plural(f.cards.eligible, 'match', 'matches') + ')', ['Card', 'Number'],
            [['Yellow', f.cards.yellow], ['Red', f.cards.red], ['To the starter', f.cards.initiator], ['To the other player', f.cards.foe]]
              .map(([k, v]) => [k, f.cards.eligible ? String(v) : 'unavailable']), 'num'),
          table('Dismissals (players on the pitch recorded in ' + V.plural(f.dismissals.eligible, 'match', 'matches') + ')', ['What happened', 'Fights'],
            [['Fights with a known winner', f.dismissals.fights], ['Loser left the pitch', f.dismissals.loserOut], ['Winner left the pitch', f.dismissals.winnerOut], ['Nobody left', f.dismissals.nobodyOut]]
              .map(([k, v]) => [k, f.dismissals.eligible ? String(v) : 'unavailable']), 'num'))));
    }

    // Manpower. The three rows of one measure share a scale.
    if (!mp.eligible) out.push(section('Playing a player up or down', null, h('p', { class: 'missing', text: 'Unavailable: no match here records players on the pitch completely. ' + excluded('presence', mp) })));
    else {
      const t = st.manSide === 'both' ? mp.both : mp.sides[Number(st.manSide)];
      const cards = RATES.map(([id, label]) => {
        const max = Math.max(0, ...Object.keys(ROLL).map((k) => t.rollup[k][id].value || 0)) || 1;
        return h('div', { class: 'rate' }, h('h3', { text: label + ', per minute' }), Object.keys(ROLL).map((k) =>
          h('div', { class: 'raterow' }, h('span', { text: ROLL[k] }), G.bar(t.rollup[k][id].value, max), figure(t.rollup[k][id]))));
      });
      out.push(section('Playing a player up or down', V.coverageLine('who is on the pitch', mp) + ' Rates are per live minute spent in that state.',
        choice('Show', st.manSide, [['both', 'Both sides together'], ['0', 'Blue'], ['1', 'Red']], (v) => { st.manSide = v; ctx.render(); }, 'manside'),
        st.manSide === 'both' ? h('p', { class: 'note', text: 'Team time: a level minute counts once for each side.' }) : null,
        h('div', { class: 'rates' }, cards),
        table('Exact states (own players first)', ['State', 'Time', 'Goals for', 'Goals against', 'Shots for', 'Shots against'],
          t.states.map((s) => [s.own + 'v' + s.opp, V.time(s.exposureMs), figure(s.goalsFor), figure(s.goalsAgainst), figure(s.shotsFor), figure(s.shotsAgainst)]), 'num')));
    }

    if (f.eligible) {
      const sit = [['trailing', 'Behind'], ['level', 'Level'], ['leading', 'Ahead'], ['unknown', 'Unknown']];
      out.push(section('What followed in the next ' + ctx.thresholds.fightWindowMs / 1000 + ' s', 'Split by the score for the side that started it. A window stops early at the next fight or the end of play.',
        table('After a fight, per minute of window, for the side that started it', ['Starter was', 'Fights', 'Starter won', 'Window time'].concat(RATES.map((r) => r[1])),
          sit.map(([k, label]) => {
            const b = f.bySituation[k];
            return [label, String(b.fights), figure(b.initiatorWins), V.time(b.windowMs)].concat(RATES.map(([id]) => figure(b[id])));
          }), 'num')));
      out.push(section('Every fight', 'Open one to see it in its match.',
        f.list.length ? paged(ctx, 'fights', f.list, 25, (part) => table('Fights (' + f.list.length + ')', ['Match and time', 'Started by', 'Winner', 'Starter was', 'Cards', 'Left the pitch'], part.map((x) => [
          button(V.shortId(x.matchId) + ' ' + V.time(x.t), () => ctx.openMatch(x.matchId, x.matchId + '/' + x.id), { class: 'link', title: x.matchId }),
          V.SIDE[x.side] + ' ' + (V.SLOT[x.slot] || ''), x.winnerSide === null ? 'unknown' : V.SIDE[x.winnerSide], x.situation,
          x.cards === null ? 'unavailable' : x.cards.map((c) => V.SIDE[c.side] + ' ' + c.color).join(', ') || 'none',
          x.departures === null ? 'unavailable' : x.departures.map((d) => V.SIDE[d.side] + ' ' + V.SLOT[d.slot]).join(', ') || 'nobody']), 'num'))
          : h('p', { text: 'No fights in these matches.' })));
    }
    return out;
  };

  // ---------- Build comparison ----------
  function stratum(x, cmp) {
    const units = x.matched.units;
    const title = [x.mode + ' mode', x.ruleset + ' ruleset', x.difficulty === null || x.difficulty === 'none' ? 'no CPU difficulty' : x.difficulty,
      x.controls, V.time(x.durationMs) + ' matches', x.scenario && x.scenario !== 'none' ? 'scenario ' + x.scenario : 'no scenario'].join(' · ');
    const lone = (ids) => (ids.length ? h('details', {}, h('summary', { text: V.plural(ids.length, 'match', 'matches') }), h('p', { class: 'ids', text: ids.join(', ') })) : '0 matches');
    const head = [h('h3', { text: title }),
      h('p', { class: 'note', text: (x.paired ? 'Paired: the same seeds and sides in both builds, ' : 'Not paired: all matches of each build, ') + V.plural(units, 'unit') + '.' }),
      h('div', { class: 'matched' }, h('span', { text: 'Matched: A ' + x.matched.a + ', B ' + x.matched.b }),
        h('span', {}, 'Unmatched in A: ', lone(x.unmatched.a)), h('span', {}, 'Unmatched in B: ', lone(x.unmatched.b)))];
    if (!x.comparable) return h('section', { class: 'stratum' }, head, h('p', { class: 'missing', text: 'Cannot be compared: one build has no matched match here.' }));
    const extents = {};
    for (const r of x.measures) if (!(r.diffUnit in extents)) extents[r.diffUnit] = V.diffExtent(x.measures, r.diffUnit);
    const rows = x.measures.map((r) => {
      const max = r.a.kind === 'share' || r.a.kind === 'timeShare' ? 1 : Math.max(r.a.value || 0, r.b.value || 0) * 1.15 || 1; // a little air past the larger dot
      return [V.MEASURE[r.id] || r.id, figure(r.a), figure(r.b), G.dots(r, max),
        h('span', { class: 'figure' }, h('b', { class: r.diff === null ? 'missing' : '', text: V.diff(r) }),
          h('span', { class: 'of', text: V.intervalLine(r) })), G.interval(r, extents[r.diffUnit])];
    });
    return h('section', { class: 'stratum' }, head,
      table('A is ' + cmp.a + ', B is ' + cmp.b, ['Measure', 'A', 'B', 'A ● and B ■', 'B minus A', '◆ difference, │ zero'], rows, 'num compare'));
  }
  // All of each build side by side, whatever the settings: a first look, with the mix said out loud.
  function wholeBuilds(ctx, a, b) {
    const filter = V.toFilter(ctx.state.source, ctx.state.chosen);
    const sides = [a, b].map((build) => {
      const found = W5.metrics.analyze(ctx.matches, Object.assign({}, filter, { builds: [build] })).sources[0];
      const ids = new Set(found ? found.matchIds : []);
      const mine = ctx.matches.filter((m) => m.source === ctx.state.source && ids.has(m.matchId));
      return { build, data: found || null, mine };
    });
    const each = (f) => sides.map((s) => (s.data ? f(s) : '0 matches'));
    const rate = (num, den) => figure(C.measure('perMinute', num, den));
    const mix = (s) => [...new Set(s.mine.map((m) => m.setup.mode))].sort().map((k) => k + ' ' + s.mine.filter((m) => m.setup.mode === k).length).join(', ');
    const live = (ids) => ids.reduce((n, m) => n + m.result.liveMs, 0);
    const rows = [
      ['Matches', ...each((s) => String(s.mine.length))],
      ['Modes', ...each(mix)],
      ctx.shared ? ['Sessions', ...each((s) => String(new Set(s.mine.map((m) => (ctx.shared.info.get(m.matchId) || {}).session)).size))] : null,
      ['Matches completed', ...each((s) => figure(s.data.completion.share))],
      ['Shots scored', ...each((s) => figure(s.data.shots.all.conversion))],
      ['Shots a minute', ...each((s) => rate(s.data.shots.list.length, live(s.mine.filter((m) => m.coverage.shots === 'complete'))))],
      ['Fights a minute', ...each((s) => rate(s.data.fights.total, live(s.mine.filter((m) => m.coverage.fights === 'complete'))))],
      ['Lead changes a match', ...each((s) => figure(s.data.flow.leadChanges))],
    ].filter(Boolean);
    return section('All matches of each build', 'Settings mixed together, so a different mix of modes or controls can make a difference by itself. The blocks below compare like with like.',
      table('Whole builds', ['Measure', 'A: ' + a, 'B: ' + b], rows, 'num'));
  }

  S.builds = function (ctx) {
    const st = ctx.state;
    const builds = V.options(ctx.matches, st.source).builds;
    if (builds.length < 2) return [section('Compare builds', null, h('p', { text: 'A comparison needs two builds from this source. It has ' + (builds[0] ? 'only ' + builds[0] : 'none') + '. Load more data from Data and definitions.' }))];
    // Recorded matches: the two builds with the most of them. The example builds keep their order.
    const size = (b) => ctx.matches.filter((m) => m.source === st.source && m.build === b).length;
    const most = builds.slice().sort((x, y) => size(y) - size(x));
    if (!builds.includes(st.a)) st.a = builds.includes('syn-a') ? 'syn-a' : most[0];
    if (!builds.includes(st.b) || st.b === st.a) st.b = st.a !== 'syn-b' && builds.includes('syn-b') ? 'syn-b' : most.find((b) => b !== st.a);
    const options = builds.map((b) => [b, b]);
    const pickers = h('div', { class: 'row' },
      choice('Build A', st.a, options, (v) => { if (v === st.b) st.b = st.a; st.a = v; ctx.render(); }, 'builda'),
      choice('Build B', st.b, options, (v) => { if (v === st.a) st.a = st.b; st.b = v; ctx.render(); }, 'buildb'));
    let cmp;
    try {
      cmp = W5.metrics.compare(ctx.matches, V.toFilter(st.source, st.chosen), { a: st.a, b: st.b });
    } catch (err) {
      return [pickers, h('p', { class: 'problem', text: 'The comparison could not be worked out: ' + err.message })];
    }
    const least = cmp.thresholds.intervalUnits;
    // People play what they like, so many sets of conditions have one build only: those go last.
    const strata = cmp.strata.slice().sort((x, y) => (y.comparable ? 1 : 0) - (x.comparable ? 1 : 0) || y.matched.units - x.matched.units);
    const people = st.source === 'human-playtest' || strata.some((x) => !x.paired);
    return [
      people ? h('p', { class: 'caution', id: 'nopairs', text: 'These builds were not played by the same people in the same matches. A difference between them is no proof that the build made it.' }) : null,
      section('Compare builds', 'The Build filter does not apply here.', pickers),
      people ? wholeBuilds(ctx, st.a, st.b) : null,
      section('Like with like', 'Each block is one set of conditions; nothing is pooled across them. An interval needs at least ' + least + ' units.',
        strata.length ? paged(ctx, 'strata', strata, 8, (part) => h('div', {}, part.map((x) => stratum(x, cmp))))
          : h('p', { text: 'No matches of either build fit the filters.' })),
    ];
  };
})(typeof globalThis !== 'undefined' ? globalThis : window);
