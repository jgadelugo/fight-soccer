'use strict';
// Comic players, prototype: who is who. A look out of the roster gives a record that says which
// skeleton, head and boots to use. The team never enters into it. Owner: body.
//   colours: slots of the palette that are his own (boots). size: the whole figure.
//   shape: how the trunk and limbs differ from the usual, see SHAPE in body.js.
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
  const NAMES = { magic: 'magic juan', migue: 'migueldinho', caroloca: 'caroloca', rainha: 'a rainha', josedelu: 'josedelu', juancho: 'juancho', bicho: 'el bicho', dinho: 'dinho', pulga: 'la pulga', rei: 'o rei', diez: 'el diez', zizou: 'zizou' };
  // Whose hair alone would give a face that is not theirs (art/plain.js has the faces).
  const FACE = { nonna: 'veteran', titi: 'sunny' };
  const plain = {};
  // Anybody else: broad or wiry by what he is good at, with the generic head and boots.
  function generic(look) {
    const st = look.stats || {};
    const pos = look.pos || '';
    const big = pos === 'def' || pos === 'gk' || (st.str || 0) >= 92 ? 1 : (st.spd || 0) >= 93 || (st.str || 100) < 70 ? -1 : 0;
    const build = 'generic' + (big > 0 ? '-broad' : big < 0 ? '-light' : '');
    // Hair and beard are part of who he is: the kept sprites go by the id.
    const face = look.face || FACE[(look.n || '').trim().toLowerCase()];
    const hair = { hair: look.hair, beard: look.beard, stache: look.stache, face };
    const id = [build, look.hair || '', look.beard || '', look.stache ? 's' : '', face || ''].join('/');
    if (!plain[id]) {
      const B = Comic.Rig.BUILDS;
      const base = Comic.Rig.REF;
      if (!B[build]) {
        const k = big > 0 ? { girth: 1.18, chest: 1.16, shN: [-9, 2.6], shF: [7.6, 5.1] } : big < 0 ? { girth: 0.93, chest: 0.94, thigh: 17.6, shin: 18 } : { girth: 1.05, chest: 1.03 };
        B[build] = Object.freeze(Object.assign({}, base, k, { id: build }));
      }
      plain[id] = { id, build, generic: true, look: hair, head: 'generic', boot: 'generic', size: 1, acts: {}, colours: null, shape: { sock: 'rib', hand: big > 0 ? 1.12 : 1, neck: big > 0 ? 1.15 : 1 } };
    }
    return plain[id];
  }

  function of(look) {
    if (!look) return null;
    const n = String(look.n || look.name || '').toLowerCase();
    if (look.id === 'oscar' || n === 'oscar alba') return CAST.oscar;
    if (look.id === 'chipi' || n === 'chipi') return CAST.chipi;
    if (n === 'pipoca') return CAST.pipoca;
    for (const id in NAMES) if (look.id === id || n === NAMES[id]) return CAST[id];
    // Drawn from the same parts wherever somebody has the very same hair.
    if (!n && look.hair === 'mane') return CAST.oscar;
    if (!n && look.hair === 'buns') return CAST.chipi;
    if (!n && look.hair === 'mohawk') return CAST.pipoca;
    if (!n && look.hair === 'tophat') return CAST.magic;
    return Comic.set && Comic.set.generic ? generic(look) : null;
  }

  // Everything a drawing needs about one player in one kit. Kept, so asking every frame costs nothing.
  function palette(who, look, kit, gk) {
    return Comic.Kit.dress(Comic.Kit.palette(look, kit, gk), who.colours);
  }

  Comic.Cast = { LIST: CAST, of, generic, palette };
})();
