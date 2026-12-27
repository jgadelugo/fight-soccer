'use strict';
// Wave 5B.5 report: "Shared by players" on the page. The days, loading them through central.js, and the view
// of what was shared. Only used when the address has ?central.
(function (root) {
  const W5 = root.W5;
  const C = W5.contract;
  const V = W5.view;
  const G = W5.charts;
  const P = W5.shared;
  const S = W5.sections;
  const h = G.h;
  const U = (W5.sharedUI = {});

  const NAME = 'shared by players';
  const WAIT_MS = 30000; // central.js gives up on the server after 15 s: this is for central.js itself
  const many = (n) => n.toLocaleString('en-US');

  // The answer of central.js, or an error with words that can be shown.
  async function ask(path, signal) {
    let res;
    let j;
    try {
      res = await root.fetch('/central/' + path, { signal });
    } catch (e) {
      throw Object.assign(new Error('This page could not reach the program that serves it. Is central.js still running?'), { said: true });
    }
    try { j = await res.json(); } catch (e) { j = null; }
    if (res.ok && j) return j;
    const message = j && typeof j.message === 'string' ? j.message.slice(0, 300)
      : res.status === 404 ? 'This copy of the report cannot read shared matches. Start it with: node tools/wave5/central.js'
        : 'The request failed (' + res.status + ').';
    throw Object.assign(new Error(message), { said: true });
  }

  // box: where the controls go. onData(result): new matches to show. onState(): something else changed.
  U.open = function ({ box, onData, onState, onOrigin }) {
    const state = Object.assign({ loading: false, progress: '', error: '', data: null, shown: 0, rejected: 0 }, P.lastDays(30, P.today(new Date())));
    let turn = 0;
    let stop = null;

    const day = (id, label) => {
      const input = h('input', { type: 'date', id, onchange: (e) => { state[id === 'from' ? 'from' : 'to'] = e.target.value; line(); },
        onkeydown: (e) => { if (e.key === 'Enter') { e.preventDefault(); load(); } } });
      return [h('label', { class: 'field' }, label + ' ', input), input];
    };
    const [fromLabel, from] = day('from', 'From');
    const [toLabel, to] = day('to', 'To');
    const sharedButton = h('button', { type: 'button', id: 'origin-shared', 'aria-pressed': 'true', text: 'Shared by players', onclick: () => onOrigin('shared') });
    const localButton = h('button', { type: 'button', id: 'origin-local', 'aria-pressed': 'false', text: 'Files, this device, examples', onclick: () => onOrigin('local') });
    const quick = [7, 30, 90].map((n) => h('button', { type: 'button', class: 'quick', 'data-days': String(n), text: n + ' days',
      onclick: () => { Object.assign(state, P.lastDays(n, P.today(new Date()))); load(); } }));
    const refresh = h('button', { type: 'button', id: 'refresh', class: 'primary', text: 'Refresh', onclick: () => load() });
    const status = h('p', { id: 'shared-status', class: 'status', role: 'status' });
    const problem = h('p', { id: 'shared-problem', class: 'problem', role: 'alert', hidden: true });
    const controls = h('div', { class: 'row range' }, fromLabel, toLabel, h('span', { class: 'quicks' }, quick), refresh);
    box.replaceChildren(h('div', { class: 'origin', role: 'group', 'aria-label': 'Which matches to show' }, sharedButton, localButton), controls, status, problem);
    box.hidden = false;
    let origin = 'shared';

    function line() {
      from.value = state.from;
      to.value = state.to;
      for (const b of quick) b.setAttribute('aria-pressed', String(P.lastDays(Number(b.dataset.days), P.today(new Date())).from === state.from && state.to === P.today(new Date())));
      const d = state.data;
      let text = '';
      if (state.loading) text = 'Loading ' + state.progress + '…';
      else if (d) {
        const n = d.items.length;
        text = many(n) + ' of ' + many(Math.max(d.total, n)) + ' matches loaded, received ' + d.from + ' to ' + d.to + ' (days, UTC).';
        if (state.rejected) text += ' ' + V.plural(state.rejected, 'record') + ' refused, see Data and definitions.';
        if (d.capped) text += ' This page holds ' + many(P.CAP) + ' at most, so the later days are missing: choose fewer days.';
        if (state.from !== d.from || state.to !== d.to) text += ' Press Refresh to load the days chosen.';
        if (d.accepting === false) text += ' The server is no longer taking new matches.';
        if (d.retainDays) text += ' It keeps them ' + d.retainDays + ' days.';
      }
      status.textContent = text;
      status.classList.toggle('capped', !!(d && d.capped && !state.loading));
      problem.hidden = !state.error;
      problem.textContent = state.error ? state.error + (d ? ' Still showing what was loaded before.' : '') : '';
      controls.hidden = status.hidden = origin !== 'shared';
      if (origin !== 'shared') problem.hidden = true;
      sharedButton.setAttribute('aria-pressed', String(origin === 'shared'));
      localButton.setAttribute('aria-pressed', String(origin === 'local'));
    }

    // Only the newest request may change anything.
    async function load() {
      const bad = P.rangeProblem(state.from, state.to);
      const mine = ++turn;
      if (stop) stop.abort();
      if (bad) {
        state.loading = false;
        state.error = bad;
        line();
        return onState();
      }
      stop = new AbortController();
      const signal = stop.signal;
      state.loading = true;
      state.error = '';
      state.progress = 'matches';
      line();
      onState();
      const timed = async (path) => {
        const one = new AbortController();
        const end = () => one.abort();
        signal.addEventListener('abort', end);
        const timer = setTimeout(end, WAIT_MS);
        try {
          return await ask(path, one.signal);
        } finally {
          clearTimeout(timer);
          signal.removeEventListener('abort', end);
        }
      };
      try {
        const result = await P.load({
          get: timed, from: state.from, to: state.to, stale: () => mine !== turn,
          onProgress: (n, total) => { if (mine === turn) { state.progress = many(n) + ' of ' + many(total) + ' matches'; line(); } },
        });
        if (mine !== turn || !result) return;
        const made = P.toFiles(result.items, NAME);
        state.loading = false;
        state.data = result;
        onData(Object.assign({}, result, made));
      } catch (err) {
        if (mine !== turn) return;
        state.loading = false;
        state.error = 'Could not load: ' + (err.said ? err.message : 'something went wrong on this page.');
        if (!err.said) console.error(err);
        line();
        return onState();
      }
      line();
    }

    line();
    return {
      load,
      state,
      setOrigin(next) { origin = next; line(); },
      setRejected(n) { state.rejected = n; line(); },
    };
  };

  // ---------- The view of what was shared ----------
  const sparseMark = () => h('span', { class: 'sparse', title: 'Too few to lean on. See Data and definitions for the limits.' }, h('span', { 'aria-hidden': 'true', text: '⚠ ' }), 'small sample');
  const cell = (m) => {
    const t = V.measure(m);
    return h('span', { class: 'figure' }, h('b', { class: t.missing ? 'missing' : '', text: t.value }), h('span', { class: 'of', text: t.detail }),
      t.sparse && !t.missing ? sparseMark() : null);
  };
  const table = (caption, head, rows, cls) => h('div', { class: 'scroll', tabindex: '0', role: 'region', 'aria-label': caption },
    h('table', { class: cls || '' }, h('caption', { text: caption }), h('thead', {}, h('tr', {}, head.map((t) => h('th', { scope: 'col', text: t })))),
      h('tbody', {}, rows.map((r) => h('tr', {}, r.map((c, i) => h(i ? 'td' : 'th', i ? {} : { scope: 'row' }, c)))))));
  const PARTS = [['completed', 'Completed', 'done'], ['quit', 'Quit', 'quit'], ['interrupted', 'Interrupted', 'halted'], ['other', 'Other', 'level']];

  function completion(caption, first, rows) {
    const other = rows.some(([, r]) => r.other.num > 0);
    const parts = PARTS.filter(([k]) => k !== 'other' || other);
    return table(caption, [first, 'Matches'].concat(parts.map((p) => p[1]), 'Side by side'), rows.map(([name, r]) => [name, String(r.total)]
      .concat(parts.map(([k]) => cell(r[k])), G.split(parts.map(([k, label, cls]) => ({ name: label, n: r[k].num, cls })), r.total))), 'num completion');
  }

  S.activity = function (ctx, data) {
    const source = ctx.state.source;
    const shown = new Set(data.matchIds);
    const matches = ctx.matches.filter((m) => m.source === source && shown.has(m.matchId));
    const range = ctx.shared;
    const a = P.activity(matches, range.info, range.from, range.to);
    const tile = (label, value, detail, extra) => h('li', {}, h('span', { class: 'label', text: label }), h('b', { text: String(value) }),
      h('span', { class: 'of', text: detail }), extra || null);
    const done = V.measure(a.all.completed);
    const tiles = h('ul', { class: 'tiles sharedtiles' },
      tile('Matches', many(a.matches), 'received in these days'),
      tile('Sessions', many(a.sessions), 'visits of the page with a match'),
      tile('Matches a session', a.perSession.median === null ? '–' : String(a.perSession.median), 'median' + (a.perSession.mean === null ? '' : '; mean ' + a.perSession.mean.toFixed(1))),
      tile('Completed', done.value, done.detail + ' matches', done.sparse ? sparseMark() : null),
      tile('Days with a match', String(a.daysWith), 'of ' + V.plural(a.days.length, 'day')));
    const chart = (key, title) => {
      const box = h('div', { class: 'chart days', 'data-chart': key });
      ctx.draw(box, (w) => G.dayBars(a.days, key, w, title));
      return h('section', {}, h('h2', { text: title }), box);
    };
    const most = Math.max(1, ...a.perSession.buckets.map((b) => b[1]));
    const v = a.versus;
    return [
      h('p', { class: 'note', text: 'Days are the day the server received a match (UTC). A match played offline arrives later. A session is one visit of one page, not a person: how many people play is not known.'
        + (range.capped ? ' Only part of these days is loaded.' : '') }),
      tiles,
      h('div', { class: 'two' }, chart('matches', 'Matches received a day'), chart('sessions', 'Sessions heard from a day')),
      h('details', { open: ctx.state.daysOpen || null, ontoggle: (e) => { ctx.state.daysOpen = e.target.open; } }, h('summary', { text: 'Days as a table' }),
        table('Received, by day', ['Day received (UTC)', 'Matches', 'Sessions'], a.days.slice().reverse().filter((d) => d.matches).map((d) => [d.day, String(d.matches), String(d.sessions)]), 'num days')),
      h('section', {}, h('h2', { text: 'How matches ended' }),
        h('p', { class: 'note', text: 'Completed, left by the player (quit), or stopped by the page closing or sleeping (interrupted).' }),
        h('ul', { class: 'legend' }, PARTS.slice(0, 3).map(([, label, cls]) => h('li', {}, h('span', { class: 'swatch ' + cls }), label))),
        completion('All matches shown', 'Which', [['All', a.all]]),
        completion('By mode', 'Mode', a.byMode),
        completion('By build', 'Build', a.byBuild)),
      h('div', { class: 'two' },
        h('section', {}, h('h2', { text: 'Matches in a session' }),
          h('p', { class: 'note', text: 'Counted among the matches shown: a session cut by these days or filters looks shorter.' }),
          table('Sessions by how many matches they had', ['Matches', 'Sessions', ''], a.perSession.buckets.map(([label, n]) => [label, String(n), G.bar(n / most)]), 'num groups')),
        h('section', {}, h('h2', { text: 'People against the computer' }),
          v.total ? [h('p', { class: 'note', text: 'Matches with a person on one side and the computer on the other.' }),
            table('Who won', ['Result', 'Matches'], [['A person’s side won', String(v.people)], ['The computer’s side won', String(v.computer)], ['Drawn', String(v.drawn)], ['Not finished', String(v.unfinished)]], 'num')]
            : h('p', { class: 'missing', text: 'No match here had a person against the computer.' }))),
    ];
  };
})(typeof globalThis !== 'undefined' ? globalThis : window);
