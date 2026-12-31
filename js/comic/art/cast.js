'use strict';
// Comic players, prototype: who is who. A look out of the roster gives a record that says which
// skeleton, head and boots to use. The team never enters into it. Owner: body.
//   colours: slots of the palette that are his own (boots). size: the whole figure.
//   shape: how the trunk and limbs differ from the usual, see SHAPE in body.js.
//   mood: a clip of his in which his face does as the clip says.
//   acts: an action that he plays with a clip of his own. style: how he bends the others, see clips.js.
(function () {
  const FS = (window.FS = window.FS || {});
  const Comic = (FS.Comic = FS.Comic || {});

  const CAST = {
    pipoca: {
      id: 'pipoca', build: 'pipoca', head: 'pipoca', boot: 'pipoca', size: 1, acts: {},
      colours: { boot: '#2e2e32', bootShade: '#1a1a1d', bootLight: '#55555c', sole: '#62d463', soleShade: '#2f9440', lace: '#b5b5b8' },
      shape: { sock: 'rib' },
    },
    oscar: {
      id: 'oscar', build: 'oscar', head: 'oscar', boot: 'oscar', size: 0.9, acts: { idle: 'brace' }, style: { lean: -3, crouch: 1, stance: 1.15 },
      colours: { boot: '#26231f', bootShade: '#12100e', bootLight: '#4a4540', sole: '#1b1917', soleShade: '#0d0c0b', lace: '#fbf8f2' },
      shape: { sock: 'band', muscle: true, hand: 1.3, arm: 1.16, fore: 1.1, wrist: 0.76, fit: 0.92, deltoid: 1.18, traps: 1.25, waist: 0.86, block: 1, vee: 1.35, neck: 1.5, thigh: 1.12, calf: 1, leg: 0.12, shorts: 0.58, flare: 0.9 },
    },
    chipi: {
      id: 'chipi', build: 'chipi', head: 'chipi', boot: 'chipi', size: 1.03, acts: { idle: 'ready' }, style: { lean: 6 },
      colours: { boot: '#ff7f63', bootShade: '#d9553f', bootLight: '#ffb29c', sole: '#1d1a19', soleShade: '#0e0c0c', lace: '#ffffff' },
      shape: { sock: 'band', collar: 'round', hand: 0.92, waist: 0.8, hips: 1.06, seat: 1.12, thigh: 1.22, neck: 0.86, wristband: true, flash: true, shorts: 0.58, fit: 0.9 },
    },
  };
  Object.assign(CAST, {
    magic: {
      id: 'magic', build: 'magic', head: 'magic', boot: 'oscar', size: 0.98, acts: { idle: 'flourish' }, style: { lean: -3 },
      colours: { boot: '#2a2433', bootShade: '#15111b', bootLight: '#564a68', sole: '#15111b', soleShade: '#0b090f', lace: '#4a4058', bootStripe: '#4a4058', hat: '#1f1a29', hatLight: '#f6f0ff', band: '#a85fc0', bandShade: '#7d3f96' },
      shape: { sock: 'band' },
    },
    migue: {
      id: 'migue', build: 'migue', head: 'migue', boot: 'pipoca', size: 0.98, acts: { idle: 'storm' }, style: { stance: 1.05 },
      colours: { boot: '#ffd21f', bootShade: '#d69a00', bootLight: '#fff0a0', sole: '#1d1a19', soleShade: '#0e0c0c', lace: '#1d1a19' },
      shape: { sock: 'rib', thigh: 1.16, calf: 1.08, neck: 1.1 },
    },
    caroloca: {
      id: 'caroloca', build: 'caroloca', head: 'caroloca', boot: 'chipi', size: 0.98, acts: { idle: 'hop' }, style: { lean: 5 },
      colours: { boot: '#27c4b4', bootShade: '#138a80', bootLight: '#9af0e6', sole: '#1d1a19', soleShade: '#0e0c0c', lace: '#ffffff', gold: '#ffd23a' },
      shape: { sock: 'band', collar: 'round', hand: 0.9, waist: 0.8, hips: 1.04, seat: 1.08, thigh: 1.14, neck: 0.84, shorts: 0.52, fit: 0.9 },
    },
  });
  Object.assign(CAST, {
    rainha: {
      id: 'rainha', build: 'rainha', head: 'rainha', boot: 'chipi', size: 0.98, acts: { idle: 'samba' }, style: { lean: -2 },
      colours: { boot: '#e8358f', bootShade: '#a51a63', bootLight: '#ff9ccb', sole: '#f2c81e', soleShade: '#a87d00', lace: '#ffffff', gold: '#ffd23a', goldShade: '#cf8f0c', gem: '#e8358f', paint: '#c23a86', lip: '#c4304f' },
      shape: { sock: 'band', collar: 'round', hand: 0.9, waist: 0.8, hips: 1.1, seat: 1.14, thigh: 1.18, neck: 0.86, shorts: 0.52, fit: 0.9 },
    },
    josedelu: {
      id: 'josedelu', build: 'josedelu', head: 'josedelu', boot: 'oscar', size: 0.98, acts: { idle: 'call' }, style: {},
      colours: { boot: '#f3f0ea', bootShade: '#b9b2a8', bootLight: '#ffffff', sole: '#d5281e', soleShade: '#8d150f', lace: '#d5281e', bootStripe: '#d5281e', beard: '#6b4226', beardShade: '#452613' },
      shape: { sock: 'rib', thigh: 1.1, neck: 1.1 },
    },
    juancho: {
      id: 'juancho', build: 'juancho', head: 'juancho', boot: 'pipoca', size: 0.94, acts: { idle: 'loom' }, style: { lean: 3, stance: 1.05 },
      colours: { boot: '#26212f', bootShade: '#120f18', bootLight: '#4e4560', sole: '#9a6bff', soleShade: '#5c35b5', lace: '#9a6bff', beard: '#2f231c', beardShade: '#16100d' },
      shape: { sock: 'band', muscle: true, hand: 1.24, arm: 1.08, fore: 1.06, deltoid: 1.1, traps: 1.15, neck: 1.35, thigh: 1.08 },
    },
  });
  Object.assign(CAST, {
    bicho: {
      id: 'bicho', build: 'bicho', head: 'bicho', boot: 'oscar', size: 0.96, acts: { idle: 'flex' }, style: { lean: -2, stance: 1.05 },
      colours: { boot: '#e0342b', bootShade: '#98180f', bootLight: '#ff8b7d', sole: '#ffd23a', soleShade: '#b98200', lace: '#ffd23a', bootStripe: '#ffd23a' },
      shape: { sock: 'rib', muscle: true, arm: 1.08, fore: 1.04, deltoid: 1.12, traps: 1.1, waist: 0.88, thigh: 1.16, calf: 1.08, neck: 1.2 },
    },
    dinho: {
      id: 'dinho', build: 'dinho', head: 'dinho', boot: 'oscar', size: 0.98, acts: { idle: 'groove' }, style: { lean: -2 },
      colours: { boot: '#fbf8f0', bootShade: '#c4bba6', bootLight: '#ffffff', sole: '#d9a21b', soleShade: '#8f6500', lace: '#d9a21b', bootStripe: '#d9a21b', gold: '#ffd23a' },
      shape: { sock: 'band' },
    },
    pulga: {
      id: 'pulga', build: 'pulga', head: 'pulga', boot: 'pipoca', size: 0.98, acts: { idle: 'scuff' }, style: { lean: 3, stance: 0.95 },
      colours: { boot: '#2f7be8', bootShade: '#184a9c', bootLight: '#9cc6ff', sole: '#ff8a2a', soleShade: '#b5540b', lace: '#ffffff', beard: '#b0652f', beardShade: '#7d421b' },
      shape: { sock: 'rib', thigh: 1.1, calf: 1.06 },
    },
  });
  Object.assign(CAST, {
    rei: {
      id: 'rei', build: 'rei', head: 'rei', boot: 'oscar', size: 0.96, acts: { idle: 'court' }, style: { lean: -3 },
      colours: { boot: '#e9ae24', bootShade: '#a87208', bootLight: '#ffe08a', sole: '#7a35c9', soleShade: '#4a1a85', lace: '#ffffff', bootStripe: '#7a35c9' },
      shape: { sock: 'band', muscle: true, thigh: 1.12, calf: 1.08, neck: 1.1 },
    },
    diez: {
      id: 'diez', build: 'diez', head: 'diez', boot: 'oscar', size: 0.98, acts: { idle: 'heart' }, style: { lean: 2 },
      colours: { boot: '#ff8a1a', bootShade: '#c25400', bootLight: '#ffc488', sole: '#1d1a19', soleShade: '#0e0c0c', lace: '#ffffff', bootStripe: '#1d1a19' },
      shape: { sock: 'rib', thigh: 1.2, calf: 1.14, neck: 1.3, traps: 1.08 },
    },
    zizou: {
      id: 'zizou', build: 'zizou', head: 'zizou', boot: 'pipoca', size: 0.95, acts: { idle: 'calm' }, style: { lean: -3 },
      colours: { boot: '#c9d6e2', bootShade: '#8093a6', bootLight: '#f4f9ff', sole: '#23406e', soleShade: '#122441', lace: '#23406e' },
      shape: { sock: 'band', neck: 1.12, thigh: 1.06 },
    },
  });
  Object.assign(CAST, {
    kyky: {
      id: 'kyky', build: 'kyky', head: 'kyky', boot: 'oscar', size: 0.95, acts: { idle: 'wait' }, style: { lean: 3 },
      colours: { boot: '#c6f432', bootShade: '#83ab0c', bootLight: '#ecffa6', sole: '#1d1a19', soleShade: '#0e0c0c', lace: '#1d1a19', bootStripe: '#1d1a19' },
      shape: { sock: 'band', thigh: 1.14, calf: 1.08 },
    },
    becks: {
      id: 'becks', build: 'becks', head: 'becks', boot: 'oscar', size: 0.97, acts: { idle: 'point' }, style: { lean: -2 },
      colours: { boot: '#12a06c', bootShade: '#086243', bootLight: '#7ee0b8', sole: '#fbf8f2', soleShade: '#b9b2a8', lace: '#ffffff', bootStripe: '#ffffff' },
      shape: { sock: 'band' },
    },
    capitano: {
      id: 'capitano', build: 'capitano', head: 'capitano', boot: 'oscar', size: 0.95, acts: { idle: 'line' }, style: { crouch: 1, stance: 1.05 },
      colours: { boot: '#22409a', bootShade: '#12245e', bootLight: '#7f9bea', sole: '#fbf8f2', soleShade: '#b9b2a8', lace: '#ffffff', bootStripe: '#ffffff', armband: '#ffd23a' },
      shape: { sock: 'rib', neck: 1.1, thigh: 1.06 },
    },
    bala: {
      id: 'bala', build: 'bala', head: 'bala', boot: 'oscar', size: 0.97, acts: { idle: 'fuse' }, style: { lean: 3 },
      colours: { boot: '#565b66', bootShade: '#2f333b', bootLight: '#a7aebb', sole: '#ff4b1f', soleShade: '#a82405', lace: '#ff4b1f', bootStripe: '#ff4b1f', gold: '#ffd23a' },
      shape: { sock: 'rib', muscle: true, thigh: 1.3, calf: 1.2, neck: 1.4, traps: 1.12, deltoid: 1.06 },
    },
    tarzan: {
      id: 'tarzan', build: 'tarzan', head: 'tarzan', boot: 'pipoca', size: 0.92, mood: 'roar', acts: { idle: 'roar' }, style: { lean: 2, stance: 1.08 },
      colours: { boot: '#8a5327', bootShade: '#573012', bootLight: '#c98d56', sole: '#4fb53c', soleShade: '#2a7420', lace: '#f2e3c2', paint: '#2f9a45' },
      shape: { sock: 'band', muscle: true, hand: 1.22, arm: 1.12, fore: 1.1, deltoid: 1.14, traps: 1.2, waist: 0.88, neck: 1.42, thigh: 1.1 },
    },
    arana: {
      id: 'arana', build: 'arana', head: 'arana', boot: 'pipoca', size: 0.95, acts: { idle: 'web' }, style: { stance: 1.05 },
      colours: { boot: '#23232c', bootShade: '#101016', bootLight: '#565666', sole: '#f3f0ea', soleShade: '#aaa49b', lace: '#f3f0ea', hat: '#23232c', hatShade: '#13131a', hatLight: '#5b5b6e', web: '#f3f0ea', glove: '#34343f', gloveShade: '#1a1a22' },
      shape: { sock: 'band', hand: 1.12 },
    },
    loco: {
      id: 'loco', build: 'loco', head: 'loco', boot: 'chipi', size: 1, mood: 'heel', acts: { idle: 'heel' }, style: { lean: 2 },
      colours: { boot: '#ffcf1f', bootShade: '#c78e00', bootLight: '#fff0a0', sole: '#e8358f', soleShade: '#9c1558', lace: '#e8358f', glove: '#b8f03c', gloveShade: '#7cb010' },
      shape: { sock: 'rib' },
    },
    dibu: {
      id: 'dibu', build: 'dibu', head: 'dibu', boot: 'oscar', size: 0.95, mood: 'tease', acts: { idle: 'tease' }, style: { stance: 1.05 },
      colours: { boot: '#6cc6ff', bootShade: '#2c82bd', bootLight: '#c9ecff', sole: '#fbf8f2', soleShade: '#b9b2a8', lace: '#ffffff', bootStripe: '#ffffff', beard: '#5a3a22', beardShade: '#38210f', glove: '#6cc6ff', gloveShade: '#2c82bd' },
      shape: { sock: 'rib', hand: 1.1, neck: 1.2, thigh: 1.06 },
    },
  });
  const NAMES = { magic: 'magic juan', migue: 'migueldinho', caroloca: 'caroloca', rainha: 'a rainha', josedelu: 'josedelu', juancho: 'juancho', bicho: 'el bicho', dinho: 'dinho', pulga: 'la pulga', rei: 'o rei', diez: 'el diez', zizou: 'zizou', kyky: 'kyky', becks: 'becks', capitano: 'il capitano', bala: 'hombre bala', tarzan: 'tarzán', arana: 'black spider', loco: 'el loco', dibu: 'dibu' };
  // Whose hair alone would give a face that is not theirs (art/plain.js has the faces).
  // By a name somebody typed: the table knows its own words only, not "constructor".
  const FACE = Object.assign(Object.create(null), { nonna: 'veteran', titi: 'sunny' });
  const own = (o, k) => (typeof k === 'string' && Object.prototype.hasOwnProperty.call(o, k) ? o[k] : undefined);
  const text = (v) => (typeof v === 'string' ? v : '');
  // Who somebody is comes from the id. A name says it only for the players of a crew, who have no id:
  // a Legend (js/legends.js) can be called Chipi, and still looks the way he was designed.
  const themselves = (look) => !!(look.legend || look.id);
  const plain = new Map();
  // Anybody else: broad or wiry by what he is good at, with the generic head and boots.
  function generic(look) {
    const st = look.stats || {};
    const pos = look.pos || '';
    const big = pos === 'def' || pos === 'gk' || (st.str || 0) >= 92 ? 1 : (st.spd || 0) >= 93 || (st.str || 100) < 70 ? -1 : 0;
    const build = 'generic' + (big > 0 ? '-broad' : big < 0 ? '-light' : '');
    // Hair and beard are part of who he is: the kept sprites go by the id.
    // Words only: whatever is in here goes to the worker with every job.
    const face = text(look.face) || (themselves(look) ? '' : own(FACE, text(look.n).trim().toLowerCase()));
    const hair = { hair: text(look.hair), beard: text(look.beard), stache: !!look.stache, face };
    const id = [build, hair.hair, hair.beard, hair.stache ? 's' : '', face || ''].join('/');
    let who = plain.get(id);
    if (!who) {
      const B = Comic.Rig.BUILDS;
      const base = Comic.Rig.REF;
      if (!B[build]) {
        const k = big > 0 ? { girth: 1.18, chest: 1.16, shN: [-9, 2.6], shF: [7.6, 5.1] } : big < 0 ? { girth: 0.93, chest: 0.94, thigh: 17.6, shin: 18 } : { girth: 1.05, chest: 1.03 };
        B[build] = Object.freeze(Object.assign({}, base, k, { id: build }));
      }
      if (plain.size > 400) plain.clear(); // somebody is trying out colours
      who = { id, build, generic: true, look: hair, head: 'generic', boot: 'generic', size: 1, acts: {}, colours: null, shape: { sock: 'rib', hand: big > 0 ? 1.12 : 1, neck: big > 0 ? 1.15 : 1 } };
      plain.set(id, who);
    }
    return who;
  }

  function of(look) {
    if (!look) return null;
    if (!look.legend && own(CAST, look.id)) return CAST[look.id];
    const n = String(look.n || look.name || '').toLowerCase();
    if (themselves(look)) return Comic.set && Comic.set.generic ? generic(look) : null;
    if (n === 'oscar alba') return CAST.oscar;
    if (n === 'chipi') return CAST.chipi;
    if (n === 'pipoca') return CAST.pipoca;
    for (const id in NAMES) if (n === NAMES[id]) return CAST[id];
    // Somebody's own Legend may have no name yet: with everybody drawn he has a face of his own.
    if (!n && Comic.set && Comic.set.generic) return generic(look);
    // Drawn from the same parts wherever somebody has the very same hair.
    if (!n && look.hair === 'mane') return CAST.oscar;
    if (!n && look.hair === 'buns') return CAST.chipi;
    if (!n && look.hair === 'mohawk') return CAST.pipoca;
    if (!n && look.hair === 'tophat') return CAST.magic;
    return Comic.set && Comic.set.generic ? generic(look) : null;
  }

  // Everything a drawing needs about one player in one kit. Kept, so asking every frame costs nothing.
  // What he wears and the practice switch for big heads come in with it: they change every frame of his.
  function palette(who, look, kit, gk, big) {
    const more = Object.assign({}, who.colours, Comic.Wear && Comic.Wear.slots(look), big ? { big: true } : null);
    return Comic.Kit.dress(Comic.Kit.palette(look, kit, gk), Object.keys(more).length ? more : null);
  }

  Comic.Cast = { LIST: CAST, of, generic, palette };
})();
