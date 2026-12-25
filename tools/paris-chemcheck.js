'use strict';
// Paris with and without team chemistry in the game: FS.ParisChem reads what the
// chemistry of docs/legends/chemistry.md says when it is there, and the ordinary
// match reports when it is not or when it says something odd.
//   node tools/paris-chemcheck.js
const { load, ok, same, section, done } = require('./paris-load.js');
const FS = load().FS;
const Chem = FS.ParisChem;
const fx = require('./paris-fixture.js')(FS);
const g = (key, assist, o) => Object.assign({ team: 0, key, assist, own: false }, o);

let pairs = Chem.fold({}, { goals: [g('captain', 'chipi'), g('chipi', 'captain'), g('tarzan', null), g('captain', 'chipi', { team: 1 }), g('captain', 'loco', { own: true }), g('loco', 'tarzan'), null, { team: 0 }] });
same(pairs, { 'captain|chipi': 2, 'loco|tarzan': 1 }, 'goals made for each other, either way round');
const were = JSON.stringify(pairs);
Chem.fold(pairs, { goals: [g('captain', 'chipi')] });
same(JSON.stringify(pairs), were, 'what it is given is left alone');
for (const odd of [null, undefined, {}, { goals: 'no' }, { goals: [1, 'x', { team: 0, key: 'A B', assist: 'c' }] }]) same(Chem.fold(pairs, odd), pairs, 'an odd report');
let many = {};
for (let i = 0; i < 40; i++) many = Chem.fold(many, { goals: [g('captain', 'a' + i), g('captain', 'chipi')] });
ok(Object.keys(many).length === 12 && many['captain|chipi'] === 40, 'twelve pairs, the strongest first');
same(Chem.read(JSON.parse(JSON.stringify(many))), many, 'read back');
for (const bad of [null, [], { x: 1 }, { 'b|a': 1 }, { 'a|a': 1 }, { 'a|b': 0 }, { 'a|b': 1.5 }, { 'a|b': 1e9 }, { 'a|b|c': 1 }, Object.fromEntries(Array.from({ length: 13 }, (_, i) => ['a|b' + i, 1]))]) same(Chem.read(bad), null, 'not to be trusted: ' + JSON.stringify(bad));
section('without chemistry: who makes goals for whom');

const c = fx.ctx();
same(Chem.best(c, {}), null, 'nobody yet');
same(Chem.best(c, pairs), { a: 'captain', b: 'chipi', n: 2, name: '', from: 'report' }, 'the best of those who play');
same(Chem.best(c, { 'captain|becks': 9, 'loco|tarzan': 1 }), { a: 'loco', b: 'tarzan', n: 1, name: '', from: 'report' }, 'the bench does not count');
const duos = [{ id: 'friends', a: 'captain', b: 'loco', tier: 3 }, { id: 'wall', a: 'loco', b: 'tarzan', tier: 1 }, { id: 'engines', a: 'captain', b: 'chipi', tier: 2 }];
const withChem = Object.assign({}, c, { chem: { v: 1, you: { duos, pairs: [] }, rival: { duos: [], pairs: [] } } });
same(Chem.best(withChem, pairs), { a: 'captain', b: 'chipi', n: 2, name: 'TWIN ENGINES', from: 'chem' }, 'the strongest duo that plays');
for (const chem of [null, 7, {}, { you: null }, { you: { duos: 'x' } }, { you: { duos: [null, { id: 'new', a: 'captain', b: 'chipi' }, { id: 'wall', a: 'nobody', b: 'loco' }] } }]) same(Chem.best(Object.assign({}, c, { chem }), pairs).from, 'report', 'odd chemistry: by the reports');
ok(Chem.best({}, pairs) === null && Chem.best(null, null) === null, 'nothing at all');
same([Chem.fired(null), Chem.fired({}), Chem.fired({ chem: { log: [{ team: 0, id: 'wall' }, { team: 1, id: 'wall' }, { team: 0, id: 'friends' }, { team: 0, id: 'magic' }, null] } })], [0, 0, 2], 'duos that fired');
same([Chem.last(null), Chem.last({ chem: { log: [{ team: 0, id: 'wall', key: 'loco|tarzan' }, { team: 1, id: 'wall', key: 'a|b' }] } }), Chem.last({ chem: { log: [{ team: 0, id: 'wall', key: 7 }] } })], [[], ['loco', 'tarzan'], []], 'who did it last');
same([Chem.shown(null), Chem.shown({}), Chem.shown({ chem: { duos: [] } }), Chem.shown({ chem: { duos: [{ id: 'wall' }] } })], [false, false, false, true], 'badges to make room for');
section('with chemistry: the duos a crew really has');
done('chemistry or not: all good');
