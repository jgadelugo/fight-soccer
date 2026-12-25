'use strict';
// Fight Soccer — Rookie careers: every special move there is, by an id that never
// changes. Data only. What each does in a match is js/moves.js, who may use it is
// js/careermoves.js. docs/legends/powers-interface.md
(function () {
  const FS = window.FS;
  // star: [the original, level 3, level 7, the legendary one], each [word, name, icon].
  const ROWS = {
    arana: [['arms', 'EIGHT ARMS', '🕷️'], ['web', 'SPIDER WEB', '🕸️'], ['thread', 'CORNER THREAD', '🧵'], ['dome', 'WEB DOME', '🛖']],
    loco: [['scorpion', 'SCORPION!', '🦂'], ['nap', 'CAT NAP', '😴'], ['pinball', 'PINBALL', '🪩'], ['circus', 'FLYING CIRCUS', '🎪']],
    dibu: [['mind', 'MIND GAMES', '🧠'], ['fake', 'FAKE DIVE', '🎭'], ['stare', 'STARE DOWN', '👀'], ['mirror', 'MIRROR DANCE', '🪞']],
    capitano: [['wall', 'THE WALL', '🧱'], ['lockdown', 'LOCKDOWN', '🔒'], ['sweep', 'CLEAN SWEEP', '🧹'], ['rampart', 'LAST RAMPART', '🏰']],
    bala: [['banana', 'BANANA ROCKET', '🍌'], ['ricochet', 'RICOCHET ROCKET', '🚀'], ['fuse', 'FUSE BALL', '💣'], ['corkscrew', 'CORKSCREW', '🌀']],
    tarzan: [['roar', 'JUNGLE ROAR', '🦍'], ['leap', 'GORILLA LEAP', '🌴'], ['call', 'JUNGLE CALL', '📣'], ['king', 'KING OF THE JUNGLE', '👑']],
    oscar: [['zilla', 'OSCARZILLA', '🦖'], ['drawbridge', 'DRAWBRIDGE', '🌉'], ['freight', 'FREIGHT TRAIN', '🚂'], ['inferno', 'INFERNOZILLA', '🌋']],
    juancho: [['spook', 'NIGHTMARE', '👻'], ['haunted', 'HAUNTED BALL', '🔮'], ['boo', 'BOO!', '🎃'], ['midnight', 'MIDNIGHT', '🌑']],
    caroloca: [['warp', 'ENERGY RUSH', '⚡'], ['rewind', 'REWIND', '⏪'], ['rush', 'RUSH HOUR', '🚕'], ['tunnel', 'TIME TUNNEL', '⏳']],
    rei: [['rei', 'THE KING\'S KICK', '👑'], ['royal', 'ROYAL VOLLEY', '🏅'], ['crown', 'CROWN FLICK', '🤴'], ['solar', 'SOLAR BICYCLE', '☀️']],
    diez: [['hand', 'HAND OF GOD', '✋'], ['switch', 'SNEAKY SWITCH', '👠'], ['lawyer', 'STREET LAWYER', '⚖️'], ['divine', 'DIVINE LOB', '🕊️']],
    pulga: [['slalom', 'SLALOM', '⛷️'], ['nutmeg', 'NUTMEG TUNNEL', '🥜'], ['dime', 'STOP ON A DIME', '🪙'], ['firefly', 'FIREFLY SLALOM', '✨']],
    bicho: [['header', 'SKY HEADER', '🦅'], ['meteor', 'METEOR HEADER', '☄️'], ['hang', 'HANG TIME', '🎈'], ['orbital', 'ORBITAL HEADER', '🛰️']],
    dinho: [['nolook', 'NO-LOOK', '🙈'], ['invisible', 'INVISIBLE PASS', '🫥'], ['samba', 'BACKWARDS SAMBA', '🪘'], ['carnival', 'CARNIVAL OF EYES', '🎉']],
    zizou: [['headbutt', 'HEADBUTT', '🐏'], ['counter', 'COUNTERATTACK', '🥋'], ['turn', 'SHOULDER TURN', '💫'], ['bull', 'BULL RING', '🐂']],
    kyky: [['jet', 'JET MODE', '✈️'], ['after', 'AFTERIMAGE', '👥'], ['sling', 'SLINGSHOT', '🏹'], ['sonic', 'SOUND BARRIER', '💥']],
    rainha: [['samba', 'SAMBA STORM', '💃'], ['circle', 'SAMBA CIRCLE', '⭕'], ['offbeat', 'OFFBEAT', '🥁'], ['parade', 'PARADE', '🎊']],
    becks: [['bend', 'BEND IT', '🪃'], ['corner', 'AROUND THE CORNER', '↪️'], ['backspin', 'BACKSPIN', '🔄'], ['satellite', 'SATELLITE KICK', '📡']],
    josedelu: [['onetime', 'ONE-TIMER', '🎯'], ['double', 'DOUBLE VOLLEY', '✌️'], ['crash', 'CRASH THE POST', '🏃'], ['thunder', 'THUNDERCLAP', '🌩️']],
    magic: [['magic', 'HOCUS POCUS', '🪄'], ['vanish', 'VANISHING BALL', '🎩'], ['card', 'PICK A CARD', '🃏'], ['finale', 'GRAND FINALE', '🎆']],
    chipi: [['triple', 'TRIPLE CHIPI', '👯'], ['false', 'FALSE DELIVERY', '📦'], ['escape', 'MIRROR ESCAPE', '🪩'], ['verse', 'CHIPIVERSE', '🌌']],
    migue: [['trueno', 'TRUENO 21', '🌩️'], ['chain', 'CHAIN LIGHTNING', '⛓️'], ['wire', 'GROUND WIRE', '🔌'], ['thunderhead', 'THUNDERHEAD 21', '⛈️']],
  };
  // A Legend of your own, as captain. from: whose move it is a small copy of. free:
  // it is there for every captain; the others once that star is in the album.
  const CAPTAIN = [
    ['basic', 1, null, 'OWN SPECIAL', '★'],
    ['cross', 3, 'becks.corner', 'BENDING CROSS', '↪️', true], ['lane', 3, 'capitano.lockdown', 'GUARD DOG', '🐕', true],
    ['bank', 3, 'bala.ricochet', 'WALL SHOT', '🧱'], ['leap', 3, 'tarzan.leap', 'BIG JUMP', '🦘'],
    ['turn', 7, 'zizou.turn', 'ROLL AWAY', '💫', true], ['charge', 7, 'oscar.freight', 'BULLDOZER', '🚜', true],
    ['dink', 7, 'rainha.offbeat', 'CHEEKY DINK', '🥄'], ['spring', 7, 'kyky.sling', 'SPRINGBOARD', '🏹'],
    ['full', 10, null, 'FULL POWER', '🌟'],
  ];
  const SLOTS = [1, 3, 7, 10];
  const by = {};
  const add = (o) => (by[o.id] = o);
  const M = (FS.MoveList = { SLOTS, STARS: Object.keys(ROWS), EVO_LEVEL: 5 });
  // Entries are { id, star, slot, name, icon, parent }, and js/movetext.js adds the words.
  for (const s of M.STARS) ROWS[s].forEach((r, i) => add({ id: s + '.' + r[0], star: s, slot: SLOTS[i], name: r[1], icon: r[2], parent: i === 3 ? s + '.' + ROWS[s][0][0] : null }));
  for (const [w, slot, from, name, icon, free] of CAPTAIN) add({ id: 'c.' + w, star: 'captain', slot, name, icon, from, free: !!free || !from, parent: slot === 10 ? 'c.basic' : null });
  const has = (k) => typeof k === 'string' && Object.prototype.hasOwnProperty.call(by, k);
  M.get = (id) => (has(id) ? by[id] : null);
  // key: a star's id or 'captain'. In the order of the levels.
  M.of = (key) => Object.keys(by).map((k) => by[k]).filter((q) => q.star === key);
  M.first = (key) => (M.of(key)[0] || {}).id || null;
  M.evo = (star) => star + '.evo';
  // The 110 of the album, five a star: first, level 3, evolution, level 7, legendary.
  M.ENTRIES = M.STARS.reduce((a, s) => {
    const q = M.of(s).map((o) => o.id);
    return a.concat([q[0], q[1], M.evo(s), q[2], q[3]]);
  }, []);
  // Might this player at this level play with it? Whether he has earned it is js/careermoves.js.
  M.fits = (key, id, level) => has(id) && by[id].star === key && level >= by[id].slot;
})();
