'use strict';
// Wave 5A report: loading, the filter row, the tabs and drawing the chosen view. Nothing is stored.
(function (root) {
  const W5 = root.W5 || {};
  const C = W5.contract;
  const V = W5.view;
  const G = W5.charts;
  const S = W5.sections;
  const $ = (id) => document.getElementById(id);

  const missing = [['contract', '../contract.js'], ['input', '../input/input.js'], ['fixtures', '../fixtures/fixtures.js'], ['metrics', '../metrics/metrics.js'],
    ['view', 'view.js'], ['shared', 'shared.js'], ['charts', 'charts.js'], ['sections', 'sections.js'], ['sharedUI', 'shared-ui.js']].filter(([k]) => !W5[k]).map(([, file]) => file);
  if (missing.length) {
    $('problem').hidden = false;
    $('problem').textContent = 'The dashboard cannot start: these scripts did not load: ' + missing.join(', ') + '.';
    $('loaded').textContent = 'Nothing loaded.';
    return;
  }
  const h = G.h;

  const TABS = [['overview', 'Overview'], ['matches', 'Matches'], ['shots', 'Shots'], ['fights', 'Fights'], ['builds', 'Compare builds'], ['data', 'Data and definitions']];
  const state = {
    files: [], source: null, chosen: V.noFilter(), tab: 'overview', limits: {},
    matchId: null, eventKey: null, eventsOpen: false, zone: null, manSide: 'both', a: null, b: null,
    who: 'both', daysOpen: false, origin: 'local',
  };
  // Only with ?central: matches players shared, held apart from the files so the two are never added up.
  const central = /[?&]central\b/.test(location.search);
  let panel = null;
  let shared = null; // { files, info, from, to, capped } once loaded
  const sourceWas = { local: null, shared: null };
  let demo = [];
  let imported = { matches: [], counts: { files: 0, read: 0, accepted: 0, duplicates: 0, conflicts: 0, rejected: 0 }, diagnostics: [] };
  let analysis = null;
  let notes = []; // what the page itself could not do
  let loads = 0;

  function problem(message) {
    $('problem').hidden = !message;
    $('problem').textContent = message || '';
  }

  const none = () => ({ matches: [], counts: { files: 0, read: 0, accepted: 0, duplicates: 0, conflicts: 0, rejected: 0 }, diagnostics: [] });
  const importList = (files) => (files.length ? W5.input.importFiles(files.map((f) => ({ name: f.name, text: f.text }))) : none());

  // Imports the whole list again. A failure keeps the last good data on screen.
  function use(files) {
    try {
      const next = importList(files);
      // Files, this device or an example: that is what is shown now.
      turnTo('local');
      state.files = files;
      imported = next;
      problem(notes.join(' '));
    } catch (err) {
      problem('Those files could not be read, so nothing changed: ' + err.message);
    }
    settle();
  }

  function turnTo(origin) {
    if (state.origin !== origin) {
      sourceWas[state.origin] = state.source;
      state.source = sourceWas[origin];
      state.who = 'both';
      state.matchId = null;
      state.a = state.b = null;
    }
    state.origin = origin;
    if (origin === 'local' && state.tab === 'activity') state.tab = 'overview';
    if (panel) panel.setOrigin(origin);
  }

  function showShared() {
    imported = shared ? importList(shared.files) : none();
    // People's matches first: the test server's synthetic ones are only there when nothing else is.
    if (!state.source && imported.matches.some((m) => m.source === 'human-playtest')) state.source = 'human-playtest';
    if (panel) panel.setRejected(imported.counts.rejected + imported.counts.conflicts);
    problem('');
    settle();
  }

  function settle() {
    state.source = V.pickSource(imported.matches, state.source);
    // A chosen value that no longer exists would hide everything.
    const options = V.options(imported.matches, state.source);
    for (const k of Object.keys(state.chosen)) if (!options[k].includes(state.chosen[k])) state.chosen[k] = '';
    state.limits = {};
    state.zone = null;
    state.eventKey = null;
    loads++;
    render();
  }

  function filtersRow() {
    const options = V.options(imported.matches, state.source);
    $('filters').replaceChildren(...V.FILTERS.map(([k, label]) => {
      const sel = h('select', { id: 'f-' + k, 'data-focus': 'f-' + k, onchange: (e) => { state.chosen[k] = e.target.value; state.limits = {}; state.zone = null; render(); } },
        h('option', { value: '', text: 'Any' }), options[k].map((v) => h('option', { value: v, text: v })));
      sel.value = state.chosen[k];
      return h('label', { class: 'field' + (state.chosen[k] ? ' set' : '') }, h('span', { text: label }), sel);
    }), h('button', { type: 'button', 'data-focus': 'reset', onclick: reset, text: 'Reset filters' }));
  }
  function reset() {
    state.chosen = V.noFilter();
    state.who = 'both';
    state.zone = null;
    render();
  }

  function setTab(id) {
    state.tab = id;
    render();
  }
  function tabs() {
    const list = state.origin === 'shared' ? [['activity', 'What was shared']].concat(TABS) : TABS;
    $('tabs').replaceChildren(...list.map(([id, label], i) => h('button', {
      type: 'button', role: 'tab', id: 'tab-' + id, 'data-focus': 'tab-' + id, 'aria-selected': String(id === state.tab), 'aria-controls': 'view',
      tabindex: id === state.tab ? '0' : '-1', text: label, onclick: () => setTab(id),
      onkeydown: (e) => {
        const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
        const to = step ? (i + step + list.length) % list.length : e.key === 'Home' ? 0 : e.key === 'End' ? list.length - 1 : null;
        if (to === null) return;
        e.preventDefault();
        setTab(list[to][0]);
        $('tab-' + list[to][0]).focus();
      },
    })));
    $('view').setAttribute('aria-labelledby', 'tab-' + state.tab);
  }

  // ---------- Data and definitions ----------
  async function addUserFiles(list) {
    const more = [];
    notes = [];
    for (const file of list) {
      // 20,000,000 characters are at most four bytes each: anything bigger is refused unread.
      if (file.size > C.LIMITS.fileChars * 4) { notes.push('“' + file.name + '” is far too large and was not read.'); continue; }
      try {
        more.push({ name: file.name, text: await file.text() });
      } catch (err) {
        notes.push('“' + file.name + '” could not be opened.');
      }
    }
    state.tab = 'data';
    use(V.addFiles(state.files, more));
  }

  // What js/playlog.js recorded in this browser, at this address. It goes through the importer like any file.
  const DEVICE = 'recorded on this device';
  const store = root.FS && root.FS.PlayStore;
  async function useDevice() {
    notes = [];
    const s = store.open();
    const r = await s.exportFile();
    s.close();
    if (r.ok && r.matches) {
      // Only his own matches: invented ones next to them would only confuse.
      state.source = 'human-playtest';
      state.chosen = V.noFilter();
      use([{ name: DEVICE, text: r.text }]);
      return true;
    }
    notes.push(r.ok ? 'No matches are recorded on this device at this address.' : 'The recordings on this device could not be read (' + r.reason + ').');
    return false;
  }

  function dataView() {
    const c = imported.counts;
    const fixtures = W5.fixtures.list();
    const pickFixture = h('select', { id: 'fixture', 'data-focus': 'fixture' }, fixtures.map((f) => h('option', { value: f.id, text: f.id + ': ' + f.title })));
    pickFixture.value = state.fixture || (fixtures[0] && fixtures[0].id);
    const about = h('p', { class: 'note' });
    const describe = () => {
      state.fixture = pickFixture.value;
      const f = fixtures.find((x) => x.id === pickFixture.value);
      about.textContent = f ? f.about : '';
    };
    pickFixture.addEventListener('change', describe);
    describe();
    const input = h('input', { type: 'file', id: 'files', 'data-focus': 'files', accept: '.json,application/json', multiple: true,
      onchange: (e) => { addUserFiles([...e.target.files]); } });
    const thresholds = analysis.thresholds;
    const limit = state.limits.diags || 100;
    const diags = imported.diagnostics;
    return [
      h('div', { class: 'two' },
        h('section', {}, h('h2', { text: 'Load data' }),
          h('p', { class: 'note', text: 'Files are read by this page only and kept in memory. Nothing is sent or saved; reloading the page forgets them.' }),
          state.origin === 'shared' ? h('p', { class: 'note', text: 'Shared matches are loaded with the days above. Loading a file, this device’s matches or an example shows those instead, never both added together.' }) : null,
          h('p', {}, h('label', { class: 'field' }, 'Your JSON files (or drop them anywhere) ', input)),
          store ? h('p', {}, h('button', { type: 'button', 'data-focus': 'device', text: 'Matches recorded on this device', onclick: async () => { if (!(await useDevice())) problem(notes.join(' ')); } })) : null,
          h('div', { class: 'row' }, h('label', { class: 'field' }, 'Synthetic example ', pickFixture),
            h('button', { type: 'button', 'data-focus': 'addfix', text: 'Add example', onclick: () => { notes = []; use(V.addFiles(state.files, W5.fixtures.get(pickFixture.value))); } })),
          about,
          h('h3', { text: 'Loaded files (' + state.files.length + ')' }),
          h('ul', { class: 'files' }, state.files.map((f, i) => h('li', {}, h('span', { text: f.name }),
            h('button', { type: 'button', 'data-focus': 'rm-' + i, 'aria-label': 'Remove ' + f.name, text: 'Remove', onclick: () => { notes = []; use(V.removeFile(state.files, i)); } })))),
          h('button', { type: 'button', 'data-focus': 'demo', text: 'Back to the demo data', onclick: () => { notes = []; state.chosen = V.noFilter(); use(demo); } })),
        h('section', {}, h('h2', { text: 'Definitions and limits' }),
          h('dl', {},
            h('dt', { text: 'Late goal' }), h('dd', { text: 'In the last ' + thresholds.lateMs / 1000 + ' s of regulation.' }),
            h('dt', { text: 'After a fight' }), h('dd', { text: 'The ' + thresholds.fightWindowMs / 1000 + ' s of live time that follow, or less if another fight or the end comes first.' }),
            h('dt', { text: 'Checkpoints' }), h('dd', { text: thresholds.checkpoints.map((f) => Math.round(f * 100) + '%').join(', ') + ' of regulation.' }),
            h('dt', { text: 'Interval' }), h('dd', { text: '95%, only with ' + thresholds.intervalUnits + ' units or more.' }),
            h('dt', { text: 'Small sample: shares' }), h('dd', { text: 'Fewer than ' + thresholds.sparse.share + ' cases.' }),
            h('dt', { text: 'Small sample: time and per minute' }), h('dd', { text: V.sparseTime(thresholds.sparse) }),
            h('dt', { text: 'Small sample: per match' }), h('dd', { text: 'Fewer than ' + thresholds.sparse.perMatch + ' matches.' }),
            h('dt', { text: 'Unavailable' }), h('dd', { text: 'Not recorded, or nothing to divide by. It is never shown as zero.' })))),
      h('section', {}, h('h2', { text: 'Last import' }),
        h('ul', { class: 'counts' }, [['files', 'Files'], ['read', 'Records read'], ['accepted', 'Accepted'], ['duplicates', 'Duplicates'], ['conflicts', 'Conflicts'], ['rejected', 'Rejected']]
          .map(([k, label]) => h('li', {}, h('b', { text: String(c[k]) }), ' ' + label))),
        diags.length ? h('div', { class: 'scroll', tabindex: '0', role: 'region', 'aria-label': 'Import messages' }, h('table', {},
          h('caption', { text: 'Messages (' + diags.length + ')' }),
          h('thead', {}, h('tr', {}, ['Level', 'Code', 'File', 'Record', 'Match', 'Where', 'Message'].map((t) => h('th', { scope: 'col', text: t })))),
          h('tbody', {}, diags.slice(0, limit).map((d) => h('tr', {},
            [(d.severity === 'error' ? '✖ ' : d.severity === 'warning' ? '⚠ ' : 'ℹ ') + d.severity, d.code, d.file, d.index === null ? '–' : String(d.index), d.matchId || '–', d.path || '–', d.message]
              .map((t) => h('td', { text: t === null || t === undefined ? '–' : String(t) })))))))
          : h('p', { text: 'No problems found.' }),
        diags.length > limit ? h('button', { type: 'button', 'data-focus': 'more-diags', text: 'Show more messages (' + (diags.length - limit) + ')', onclick: () => { state.limits.diags = limit + 400; render(); } }) : null),
    ];
  }

  // Nothing to show of what players shared, and why.
  function sharedEmpty() {
    const s = panel.state;
    const [title, text] = s.loading ? ['Loading…', 'Asking for the matches.']
      : !shared ? ['Nothing loaded yet', s.error ? 'The reason is above. Press Refresh to try again.' : 'Press Refresh.']
        : ['No matches in these days', 'Nothing was received from ' + shared.from + ' to ' + shared.to + '. That is not the same as nobody playing: matches arrive when a device next sends them.'];
    return h('div', { class: 'empty' }, h('h2', { text: title }), h('p', { text }));
  }

  // ---------- Drawing ----------
  function render() {
    const focused = document.activeElement && (document.activeElement.getAttribute('data-focus') || document.activeElement.getAttribute('data-key'));
    const scrolled = window.scrollY;
    $('tip').hidden = true;
    const view = $('view');
    const draws = [];
    const afters = [];
    let body;
    let data = null;
    analysis = null;

    $('source').replaceChildren(...V.sourcesIn(imported.matches).map((s) => h('option', { value: s, text: V.SOURCE[s] })));
    $('source').value = state.source || '';
    $('source').disabled = !state.source;
    const from = state.origin === 'shared' ? 'Shared by players. ' : '';
    $('banner').textContent = from + (state.source ? V.BANNER[state.source] : 'No data loaded.');
    $('banner').className = 'banner ' + (state.source || '');
    filtersRow();
    tabs();
    const bad = imported.counts.rejected + imported.counts.conflicts + imported.diagnostics.filter((d) => d.severity === 'error' && d.index === null).length;

    try {
      const filter = V.toFilter(state.source, state.chosen);
      analysis = W5.metrics.analyze(imported.matches, filter);
      data = analysis.sources.find((s) => s.source === state.source) || null;
      const what = state.origin === 'shared' ? 'Shared by players' : V.plural(state.files.length, 'file') + ' loaded';
      $('loaded').textContent = what + ' · showing ' + analysis.matchCount + ' of '
        + V.plural(imported.matches.filter((m) => m.source === state.source).length, 'match', 'matches')
        + (bad ? ' · ⚠ ' + V.plural(bad, 'import problem') + ', see Data and definitions' : '');
      const ctx = {
        state, view, render, thresholds: analysis.thresholds, matches: imported.matches, byId: new Map(imported.matches.map((m) => [m.matchId, m])),
        draw: (el, fn) => draws.push([el, fn]), after: (fn) => afters.push(fn),
        shared: state.origin === 'shared' ? shared : null,
        openMatch: (matchId, key) => { state.matchId = matchId; state.eventKey = key; setTab('matches'); $('tab-matches').focus(); window.scrollTo(0, 0); },
      };
      if (state.tab === 'data') body = dataView();
      else if (!data && state.origin === 'shared' && !imported.matches.length) body = [sharedEmpty()];
      else if (!data) {
        body = [h('div', { class: 'empty' }, h('h2', { text: imported.matches.length ? 'No matches fit these filters' : 'No matches loaded' }),
          h('p', { text: imported.matches.length ? 'There is nothing to show, which is not the same as zero.' : 'Load a file under Data and definitions.' }),
          imported.matches.length ? h('button', { type: 'button', onclick: reset, text: 'Reset filters' }) : h('button', { type: 'button', onclick: () => setTab('data'), text: 'Load data' }))];
      } else {
        body = S[state.tab](ctx, data);
      }
    } catch (err) {
      body = [h('div', { class: 'empty' }, h('h2', { text: 'This view could not be drawn' }), h('p', { text: err.message }),
        h('button', { type: 'button', onclick: () => { state.chosen = V.noFilter(); state.tab = 'data'; render(); }, text: 'Go to the data' }))];
      console.error(err);
    }
    $('export').disabled = !analysis;

    view.replaceChildren(...body.flat(Infinity).filter(Boolean));
    // Drawings need their real width, so they come once the page holds their boxes.
    for (const [el, fn] of draws) {
      try {
        el.append(fn(el.clientWidth));
      } catch (err) {
        el.append(h('p', { class: 'problem', text: 'This drawing failed: ' + err.message }));
        console.error(err);
      }
    }
    for (const fn of afters) fn();
    if (focused) {
      const again = [...document.querySelectorAll('[data-focus], [data-key].mark')].find((el) => (el.getAttribute('data-focus') || el.getAttribute('data-key')) === focused);
      if (again) again.focus({ preventScroll: true });
    }
    window.scrollTo(0, scrolled);
  }

  // ---------- Start ----------
  $('source').addEventListener('change', (e) => {
    state.source = e.target.value;
    state.chosen = V.noFilter();
    state.limits = {};
    state.zone = null;
    render();
  });
  $('filters').addEventListener('submit', (e) => e.preventDefault());
  $('export').addEventListener('click', () => {
    if (!analysis) return;
    const url = URL.createObjectURL(new Blob([JSON.stringify(analysis, null, 2)], { type: 'application/json' }));
    const a = h('a', { href: url, download: 'fight-soccer-analysis-' + (state.source || 'empty') + '.json' });
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  });

  // Files dropped anywhere are added. Without this the browser would leave the page to open them.
  const dragsFiles = (e) => e.dataTransfer && [...e.dataTransfer.types].includes('Files');
  window.addEventListener('dragover', (e) => { if (dragsFiles(e)) { e.preventDefault(); $('drop').hidden = false; } });
  window.addEventListener('dragleave', (e) => { if (!e.relatedTarget) $('drop').hidden = true; });
  window.addEventListener('drop', (e) => {
    if (!dragsFiles(e)) return;
    e.preventDefault();
    $('drop').hidden = true;
    addUserFiles([...e.dataTransfer.files]);
  });

  let width = window.innerWidth;
  let timer = null;
  window.addEventListener('resize', () => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      if (window.innerWidth === width) return;
      width = window.innerWidth;
      render();
    }, 150);
  });
  window.addEventListener('scroll', () => { $('tip').hidden = true; }, { passive: true });

  (async function start() {
    const files = [];
    try {
      const res = await fetch('../example.json');
      if (!res.ok) throw new Error('status ' + res.status);
      files.push({ name: 'example.json', text: await res.text() });
    } catch (err) {
      notes.push('The example match (example.json) could not be fetched: ' + err.message + '.');
    }
    try {
      files.push(...W5.fixtures.get('demo'));
    } catch (err) {
      notes.push('The demo data could not be built: ' + err.message + '.');
    }
    demo = files;
    // With ?central the shared matches come first. The demo stays ready behind the other button.
    if (central) {
      state.files = files;
      state.tab = 'activity';
      state.origin = 'shared';
      panel = W5.sharedUI.open({
        box: $('shared'),
        onData: (result) => {
          shared = result;
          if (state.origin === 'shared') showShared();
        },
        onState: () => { if (state.origin === 'shared') render(); },
        onOrigin: (origin) => {
          if (origin === state.origin) return;
          if (origin === 'local') return use(state.files);
          turnTo('shared');
          state.tab = 'activity';
          showShared();
        },
      });
      panel.load();
      return;
    }
    // Opened from the game's panel: his own matches first.
    if (store && /[?&]device\b/.test(location.search) && (await useDevice())) return;
    if (!loads) use(files);
  })();
})(typeof globalThis !== 'undefined' ? globalThis : window);
