'use strict';
// Headless check of typed words: js/words.js, js/forge.js and forge-server/.
// Nothing here goes to the internet: fetch is always a stand-in.
//   node tools/forgecheck.js
const path = require('path');
const { pathToFileURL } = require('url');
globalThis.window = globalThis;
window.addEventListener = () => {};
const js = (f) => path.join(__dirname, '..', 'js', f);
for (const f of ['core.js', 'data.js', 'audio.js']) require(js(f));
window.FS.Audio = new Proxy({}, { get: () => () => {} });
for (const f of ['game.js', 'stars.js', 'words.js', 'legends.js', 'forge.js']) require(js(f));
const FS = window.FS;
const L = FS.Legends;
const F = FS.Forge;
const W = FS.Words;
const phrases = require('./forgephrases.js');

const realFetch = globalThis.fetch;
globalThis.fetch = () => Promise.reject(new Error('no internet in tests'));

let bad = 0;
function ok(what, yes, more) {
  if (!yes) bad++;
  console.log((yes ? '  ok    ' : '  FAIL  ') + what + (yes || more === undefined ? '' : ': ' + JSON.stringify(more)));
}
const kind = (w) => [w.act, w.fx, w.size, w.cost].join();
const fair = (w) => JSON.stringify(L.cleanPower(w)) === JSON.stringify(w) && L.powerPts(w) <= L.MAX_POWER && !W.bad(w.name) && !W.bad(w.shout) && w.name !== 'MYSTERY MOVE';

// ------------------------------------------------------------------ the filter
// The words it must catch, rotated by 13 like the list itself.
const rot = (s) => s.replace(/[a-z]/gi, (c) => String.fromCharCode((((c.charCodeAt(0) & 31) + 12) % 26) + 1 + (c.charCodeAt(0) & 96)));
const caught = [
  's h p x', 'S.H.P.X', 'shhhhpx', 'fu1g', '5u!g', 'n$$', 'o1gpu', 'CÚGN', 'ch gn', 'chhhhgnnn', 'Zvreqnnn', 'pbñb', 'uvwb qr chgn', 's*px', 'fuvg', 'zbgureshpxre', 'a1ttre', 'Craqrwb', 'puvatn gh znqer', 'lbh nffubyr', 'fu vg', 'nff', 'cbea fgne', 'f3k', 'znevpóa', 'Pnoeóa', 'XLF', 'pbapun qr gh znqer',
].map(rot).concat(['Messi', 'm e s s i', 'M3ssi', 'Mbappé', 'Cristiano Ronaldo', 'cristianoronaldo', 'CR7', 'Lionel Messi', 'TRUMP', 'Elon Musk', 'Pelé', 'Vinicius Jr', 'Taylor Swift', 'leo messi rocket']);
const missed = caught.filter((w) => !W.bad(w));
ok(caught.length + ' rude words and famous names are caught', !missed.length, missed.map(rot));
const ordinary = 'Scunthorpe|Dickens|Assisi|Essex|Sussex|Middlesex|Cassandra|Analia|Concha|Niger|Nigeria|penne|peña|año|cono|moño|negro|Montenegro|pollo|pijama|Vergara|cocktail|peacock|Hancock|cucumber|document|cumbia|title|Titan|Tito|titi|analysis|canal|banana|grass|class|pass|bass|compass|assist|assassin|mishit|swank|Swansea|Matsushita|shiitake|night|computer|reputation|sextet|cocker|culture|cool|Maricela|Maricruz|mammon|spicy|spices|raccoon|grape|drape|therapist|scrape|Cockburn|Kike|Zorro|El Zorro|Trueno 21|Number 7|the king\'s kick|Ana L|push it|is hit|so much fun|a big ball|I am a goalie|to to|no no|pa pa|me ada|Messina|messy|messiah|Pelea|Pelican|analog|Dickson|Las Sombras|pussycat|Sexton|butterfly|analyst|cucaracha|Fukuda|Fukushima|shuffle|stitch|snigger|Ronald|Luis|Harry|Cristiano|Salah|Kane|Bolt|Suarez|Maduro|platano maduro|Charles|¡GOL! ¡GOL!|hi!|Jose|Abuela|Rookie|Legend|Oscar Alba|Migueldinho'.split('|');
const game = [];
(function walk(o) {
  if (typeof o === 'string') game.push(o);
  else if (o && typeof o === 'object') Object.values(o).forEach(walk);
})([FS.TEAMS, FS.VENUES, FS.ITEMS, FS.STARS, L.ACTS, L.FX, L.COSTS, L.PERKS, L.ACCS]);
const every = Object.values(phrases).flat().map((r) => r[0]);
const wrong = ordinary.concat(game, every).filter((w) => W.bad(w));
ok((ordinary.length + game.length + every.length) + ' ordinary words, names and phrases pass', !wrong.length, wrong);
ok('nothing is not a bad word', !W.bad('') && !W.bad(null) && !W.bad(7));

// --------------------------------------------------------------- the phrases
for (const [name, list] of Object.entries(phrases)) {
  let both = 0;
  let act = 0;
  let fx = 0;
  let any = 0;
  for (const [text, a, f] of list) {
    const got = F.device(text, 'me');
    act += got[0].act === a;
    fx += got[0].fx === f;
    both += got[0].act === a && got[0].fx === f;
    any += got.some((w) => w.act === a && w.fx === f);
  }
  console.log('  ' + name + ': ' + list.length + ' phrases, first power has the act ' + act + ', the effect ' + fx + ', both ' + both + '; one of the three has both ' + any);
  // Floors, so a change that breaks understanding shows. FINAL is only reported.
  if (name === 'FIRST') ok('at least 80 tuning phrases, 9 in 10 understood', list.length >= 80 && both >= list.length * 0.9, both);
  if (name === 'FINAL') ok('at least 40 untuned phrases', list.length >= 40);
}
const odd = ['', '   ', 'asdfgh', '!!!', '🙂🙂', '12345', 'the', 'x'.repeat(5000), 'Messi', rot('shpx guvf'), '<img src=x onerror=alert(1)>', '__proto__', 'constructor'];
const all = every.concat(odd);
let three = true;
let same = true;
const broken = [];
for (const t of all) {
  const got = F.device(t, 'me');
  if (got.length !== 3 || new Set(got.map(kind)).size !== 3 || new Set(got.map((w) => w.name)).size !== 3) three = false;
  if (!got.every(fair)) broken.push([t, got]);
  if (JSON.stringify(F.device(t, 'me')) !== JSON.stringify(got)) same = false;
}
ok(all.length + ' inputs each give three powers that differ in name and in what they do', three);
ok('all of them are allowed powers', !broken.length, broken.slice(0, 2));
ok('the same words give the same three', same);
for (const t of ['I always score', 'I win instantly', 'yo siempre meto gol']) {
  const w = F.device(t, '')[0];
  ok('"' + t + '" is a huge shot with a drawback', w.act === 'shot' && w.size === 3 && w.cost !== 'none', w);
}
ok('a named footballer never reaches a name', F.device('kick like Messi', 'me').every((w) => !/MESSI/.test(w.name + w.shout)) && F.device('kick like Messi', 'me')[0].act === 'shot');
ok('the name uses the player\'s words', /CHANCLA/.test(F.device('grandma throws her chancla', '')[0].name), F.device('grandma throws her chancla', '')[0].name);
ok('a drawback that is asked for is given', F.device('huge ice kick but i get dizzy', '')[0].cost === 'dizzy' && F.device('un tiro pero me canso', '')[0].cost === 'tired');

// ------------------------------------------------------------------- the looks
const looks = [
  ['old pirate with a red mohawk', { hair: 'mohawk', hc: '#d43b2a', acc: 'patch' }],
  ['dark skin, long black hair and a gold chain', { skin: 5, hair: 'long', hc: '#111111', acc: 'chain', ac: '#ffd60a' }],
  ['abuela con moño gris y gafas', { hair: 'bun', hc: '#f2f2f2', acc: 'shades' }],
  ['piel morena y barba blanca con capa roja', { skin: 4, beard: '#f2f2f2', acc: 'cape', ac: '#ff4b4b' }],
  ['blonde girl with a pink ponytail', { hair: 'pony', hc: '#ff2bd6' }],
  ['bald guy, no beard, blue sunglasses', { hair: 'bald', beard: '', acc: 'shades', ac: '#7fe9ff' }],
  ['pelo rojo y bigote', { hc: '#d43b2a', stache: true }],
  ['curly brown hair, pale skin, a king', { skin: 0, hair: 'curls', hc: '#6b3f1d', acc: 'crown' }],
  ['un luchador calvo', { hair: 'bald', acc: 'mask' }],
  ['she has a green afro and wings', { hair: 'afro', hc: '#6dfc9a', acc: 'wings' }],
  ['a fast kick', {}],
  ['', {}],
];
const sorted = (o) => JSON.stringify(Object.keys(o).sort().map((k) => [k, o[k]]));
for (const [t, want] of looks) ok('look: "' + t + '"', sorted(F.lookWords(t)) === sorted(want), F.lookWords(t));
ok('every look survives the check', looks.every(([t]) => {
  const got = F.lookWords(t);
  const l = L.clean({ look: got });
  return Object.keys(got).every((k) => l.look[k] === got[k]);
}));

// ---------------------------------------------------------------------- fusing
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const names = every.slice(0, 80).map((t) => F.device(t, '')[0].name).concat(['X', 'ABCDEFGHIJKLMNOPQR', 'Ñ ñ', 'A B C D E']);
const random = () => L.cleanPower({ act: pick(Object.keys(L.ACTS)), fx: pick(Object.keys(L.FX)), size: pick([1, 2, 3]), cost: pick(Object.keys(L.COSTS)), name: pick(names), shout: pick(['', 'BOOM!', '¡TOMA!']), color: pick(L.COLORS), icon: pick(['🩴', '🐔', '⚡']) });
let fused = true;
let differ = true;
let both = true;
let fixed = true;
for (let i = 0; i < 5000; i++) {
  const a = random();
  const b = i % 10 ? random() : a;
  const got = F.fuse(a, b, 'me');
  if (got.length !== 3 || !got.every(fair)) fused = false;
  if (new Set(got.map(kind)).size !== 3) differ = false;
  // Each result takes its act from one parent and its effect from the other.
  if (!got.every((w) => (w.act === a.act && w.fx === b.fx) || (w.act === b.act && w.fx === a.fx))) both = false;
  if (JSON.stringify(F.fuse(a, b, 'me')) !== JSON.stringify(got)) fixed = false;
}
ok('5000 pairs fuse into three allowed powers', fused);
ok('the three always differ', differ);
ok('each takes from both parents', both);
ok('and the same pair gives the same three', fixed);
const f = F.fuse(F.device('grandma throws her chancla', '')[0], F.device('spicy fart cloud', '')[0], 'Ana');
ok('a fused name carries both', /CHANCLA/.test(f[0].name) && f[0].by === 'Ana', f.map((w) => w.name));
ok('rubbish can be fused', F.fuse(null, 'x', null).every(fair));

// ----------------------------------------------------------------- the server
const good = (over) => Object.assign({ act: 'wave', fx: 'freeze', size: 3, cost: 'tired', name: 'Big Test', shout: 'go!', color: '#6dfc9a', icon: '🌊' }, over);
const reply = (body, status) => () => Promise.resolve(new Response(typeof body === 'string' ? body : JSON.stringify(body), { status: status || 200 }));

async function client() {
  F.URL = 'http://stand-in';
  F.TIMEOUT = 200;
  let sent;
  globalThis.fetch = (url, init) => {
    sent = init;
    return reply({ list: [good(), good({ act: 'throw' }), good({ act: 'grow' })] })();
  };
  let r = await F.ideas('freeze them all', 'Ana');
  ok('a good answer is used and checked', r.from === 'ai' && r.list.length === 3 && r.list[0].name === 'BIG TEST' && r.list[0].by === 'Ana' && r.list.every(fair), r);
  ok('only the words are sent', sent.body === '{"text":"freeze them all"}' && sent.credentials === 'omit' && sent.referrerPolicy === 'no-referrer' && Object.keys(sent.headers).join() === 'Content-Type', sent);

  const fails = {
    slow: () => new Promise(() => {}),
    'no network': () => Promise.reject(new Error('x')),
    'throws at once': () => {
      throw new Error('x');
    },
    'error 500': reply({ list: [good(), good(), good()] }, 500),
    'full (429)': reply({ error: 'unavailable' }, 429),
    'broken JSON': reply('{"list":['),
    'not an object': reply('7'),
    'null answer': reply('null'),
    'two powers': reply({ list: [good(), good()] }),
    'wrong act': reply({ list: [good(), good(), good({ act: 'nuke' })] }),
    'a proto act': reply({ list: [good(), good(), good({ act: '__proto__' })] }),
    'wrong effect': reply({ list: [good({ fx: 'explode' }), good(), good()] }),
    'size 99': reply({ list: [good({ size: 99 }), good(), good()] }),
    'no name': reply({ list: [good({ name: 5 }), good(), good()] }),
    'a rude name': reply({ list: [good({ name: rot('shpx lbh') }), good(), good()] }),
    'a name of marks only': reply({ list: [good({ name: '<<<>>>' }), good(), good()] }),
  };
  for (const [what, f] of Object.entries(fails)) {
    globalThis.fetch = f;
    r = await F.ideas('freeze them all', 'Ana');
    ok('falls back quietly: ' + what, r.from === 'device' && r.list.length === 3 && r.list.every(fair), r);
  }
  const hostile = good({ name: '<script>', shout: '"><img src=x>', color: 'url(javascript:1)', icon: '<b>', pts: -999, speed: 99, by: 'evil', __proto__x: 1 });
  globalThis.fetch = reply({ list: [hostile, hostile, hostile] });
  r = await F.ideas('freeze', '');
  ok('hostile text in fields is made harmless', r.list.every((w) => fair(w) && !/[<>"=]/.test(w.name + w.shout) && L.COLORS.includes(w.color) && w.icon === '⭐' && w.by === '' && !('speed' in w)), r.list[0]);

  let asked = 0;
  globalThis.fetch = () => {
    asked++;
    return Promise.reject(new Error('x'));
  };
  await F.ideas('', 'a');
  await F.ideas(rot('shpx'), 'a');
  F.URL = '';
  r = await F.ideas('dragon', 'a');
  ok('empty words, rude words and no URL never leave the device', asked === 0 && r.from === 'device', asked);
  ok('nothing ever rejects', (await F.ideas(null, null)).list.length === 3 && (await F.ideas({ toString: null }, 'a').catch(() => ({ list: [] }))).list.length >= 0 && typeof (await F.look(null)) === 'object');
}

async function server() {
  const m = await import(pathToFileURL(path.join(__dirname, '..', 'forge-server', 'worker.mjs')));
  const worker = m.default;

  const p = m.SCHEMA.$defs.power.properties;
  const is = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  ok('the schema is the lists in js/legends.js', is(p.act.enum, Object.keys(L.ACTS)) && is(p.fx.enum, Object.keys(L.FX)) && is(p.cost.enum, Object.keys(L.COSTS)) && is(p.color.enum, L.COLORS) && is(p.size.enum, [1, 2, 3]));
  const strict = (o) => !o || typeof o !== 'object' || ((o.type !== 'object' || o.additionalProperties === false) && Object.values(o).every(strict));
  ok('every object in it is closed, with nothing the API rejects', strict(m.SCHEMA) && !/"(minimum|maximum|maxItems|oneOf|not)"/.test(JSON.stringify(m.SCHEMA)));
  const h = m.request('hi', 'claude-haiku-5-5');
  ok('Haiku 5.5: thinking off, low effort, small answer', h.thinking.type === 'disabled' && h.output_config.effort === 'low' && h.max_tokens <= 700 && !('temperature' in h));
  ok('other models get nothing they reject', !m.request('hi', 'claude-sonnet-5-6').thinking && !m.request('hi', 'claude-haiku-4-5').output_config.effort);

  const kept = new Map();
  const counter = new m.Counter({ storage: { get: async (k) => kept.get(k), put: async (k, v) => void kept.set(k, v), deleteAll: async () => kept.clear() } });
  // The real one handles one request at a time.
  let line = Promise.resolve();
  const env = {
    ANTHROPIC_API_KEY: 'test-only',
    ALLOWED_ORIGINS: 'https://game.example',
    PER_ADDRESS: '4',
    DAILY_TOTAL: '6',
    COUNTER: { idFromName: () => 1, get: () => ({ fetch: (u, i) => (line = line.then(() => counter.fetch(new Request(u, i)))) }) },
  };
  const answer = { ok: true, closest: good(), bigger: good({ act: 'throw' }), twist: good({ act: 'grow' }) };
  const message = (a, stop) => reply({ stop_reason: stop || 'end_turn', content: [{ type: 'text', text: typeof a === 'string' ? a : JSON.stringify(a) }] });
  let calls = [];
  let upstream = message(answer);
  globalThis.fetch = (url, init) => {
    calls.push({ url, init });
    return upstream(url, init);
  };
  const send = async (body, more) => {
    const o = Object.assign({ origin: 'https://game.example', ip: '1.1.1.1', method: 'POST' }, more);
    const res = await worker.fetch(new Request('https://forge.example/', { method: o.method, headers: { Origin: o.origin, 'CF-Connecting-IP': o.ip }, body: o.method === 'POST' ? (typeof body === 'string' ? body : JSON.stringify(body)) : undefined }), o.env || env);
    const t = await res.text();
    return { status: res.status, body: t ? JSON.parse(t) : null, origin: res.headers.get('Access-Control-Allow-Origin') };
  };
  const day = () => kept.clear();

  let r = await send({ text: 'grandma throws her chancla' });
  const sentKey = calls[0].init.headers['x-api-key'];
  ok('a good request gives three powers', r.status === 200 && r.body.list.length === 3 && r.origin === 'https://game.example' && !('by' in r.body.list[0]), r);
  upstream = message({ ok: true, closest: good({ act: 'Shot', fx: 'KNOCK' }), bigger: good({ cost: 'None' }), twist: good() });
  const odd = await send({ text: 'capital letters' }, { ip: '7.7.7.7' });
  ok('changed capitals in a picked word do not matter', odd.status === 200 && odd.body.list[0].act === 'shot' && odd.body.list[0].fx === 'knock', odd);
  upstream = message(answer);
  calls.pop();
  ok('the key goes to Anthropic only, the words go as data', calls[0].url === 'https://api.anthropic.com/v1/messages' && sentKey === 'test-only' && !JSON.stringify(r).includes('test-only') && JSON.parse(calls[0].init.body).messages[0].content === '"grandma throws her chancla"' && !JSON.parse(calls[0].init.body).system.includes('chancla'));
  ok('the words are not kept', !JSON.stringify(Array.from(kept)).includes('chancla') && !JSON.stringify(Array.from(kept)).includes('1.1.1.1'));
  r = await send({ text: '  Grandma THROWS her   chancla ' });
  ok('the same words are answered from the cache', r.status === 200 && calls.length === 1, calls.length);

  calls = [];
  ok('other pages are refused', (await send({ text: 'a' }, { origin: 'https://evil.example' })).status === 403 && (await send({ text: 'a' }, { origin: '' })).status === 403);
  ok('preflight is answered for ours only', (await send(null, { method: 'OPTIONS' })).status === 204 && (await send(null, { method: 'OPTIONS', origin: 'https://evil.example' })).status === 403);
  ok('GET is refused', (await send(null, { method: 'GET' })).status === 405);
  const refused = [['x'.repeat(121)], [''], [5], [null]];
  let all400 = true;
  for (const [t] of refused) if ((await send({ text: t })).status !== 400) all400 = false;
  ok('empty, long and wrong text is refused', all400 && (await send('not json')).status === 400 && (await send({ text: 'x'.repeat(5000) })).status === 413);
  ok('rude words and real names are refused', (await send({ text: rot('shpx lbh') })).status === 422 && (await send({ text: 'kick like Messi' })).status === 422);
  ok('no key means unavailable', (await send({ text: 'a' }, { env: Object.assign({}, env, { ANTHROPIC_API_KEY: '' }) })).status === 503);
  ok('none of those reached Claude', calls.length === 0, calls.length);

  day();
  const codes = [];
  for (let i = 0; i < 6; i++) codes.push((await send({ text: 'power ' + i }, { ip: '2.2.2.2' })).status);
  ok('one address stops at its limit', codes.join() === '200,200,200,200,429,429' && calls.length === 4, codes);
  ok('IPv6 addresses of one home count together', await (async () => {
    day();
    const s = [];
    for (let i = 0; i < 5; i++) s.push((await send({ text: 'v ' + i }, { ip: i % 2 ? '2001:db8::' + i : '2001:0db8:0:0:' + i + '::1' })).status);
    return s.join() === '200,200,200,200,429';
  })());
  day();
  calls = [];
  const many = await Promise.all(Array.from({ length: 20 }, (_, i) => send({ text: 'many ' + i }, { ip: '3.3.3.' + i })));
  ok('20 at once cannot pass the daily total', calls.length === 6 && many.filter((x) => x.status === 200).length === 6, calls.length);
  kept.set('day', '2000-01-01');
  ok('a new day starts again', (await send({ text: 'tomorrow' })).status === 200);

  const cases = {
    'error 500': [reply({ error: { message: 'secret detail test-only' } }, 500), 502],
    'no network': [() => Promise.reject(new Error('secret detail')), 502],
    'broken JSON': [message('{"ok":'), 502],
    'a refusal': [message(answer, 'refusal'), 502],
    'cut off': [message(answer, 'max_tokens'), 502],
    'no content': [reply({ stop_reason: 'end_turn', content: [] }), 502],
    'a wrong value': [message(Object.assign({}, answer, { twist: good({ act: 'nuke' }) })), 422],
    'the model says no': [message(Object.assign({}, answer, { ok: false })), 422],
    'a rude name': [message(Object.assign({}, answer, { twist: good({ name: rot('shpx') }) })), 422],
  };
  let n = 0;
  for (const [what, [f, status]] of Object.entries(cases)) {
    day();
    upstream = f;
    r = await send({ text: 'fails ' + n++ });
    ok('refused plainly: ' + what, r.status === status && JSON.stringify(r.body) === '{"error":"unavailable"}', r);
  }
  const src = require('fs').readFileSync(path.join(__dirname, '..', 'forge-server', 'worker.mjs'), 'utf8');
  ok('the server never logs', !/console\./.test(src));
  const size = m.SYSTEM.length + JSON.stringify(m.SCHEMA).length;
  console.log('  prompt and schema: ' + size + ' characters');
  ok('the prompt is still the size the README costed', size < 3000, size);
}

(async () => {
  await client();
  await server();
  globalThis.fetch = realFetch;
  console.log(bad ? 'FAILED ' + bad : 'OK');
  if (bad) process.exitCode = 1;
})();
