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
      id: 'oscar', build: 'oscar', head: 'oscar', boot: 'oscar', size: 1.06, acts: { idle: 'brace' }, style: { lean: -3, crouch: 1, stance: 1.15 },
      colours: { boot: '#26231f', bootShade: '#12100e', bootLight: '#4a4540', sole: '#1b1917', soleShade: '#0d0c0b', lace: '#fbf8f2' },
      shape: { sock: 'band', muscle: true, hand: 1.5, arm: 1.16, fore: 1.1, wrist: 0.76, fit: 0.92, deltoid: 1.18, traps: 1.25, waist: 0.86, block: 1, vee: 1.35, neck: 1.5, thigh: 1.12, calf: 1, leg: 0.12, shorts: 0.58, flare: 0.9 },
    },
    chipi: {
      id: 'chipi', build: 'chipi', head: 'chipi', boot: 'chipi', size: 0.97, acts: { idle: 'ready' }, style: { lean: 6 },
      colours: { boot: '#ff7f63', bootShade: '#d9553f', bootLight: '#ffb29c', sole: '#1d1a19', soleShade: '#0e0c0c', lace: '#ffffff' },
      shape: { sock: 'band', collar: 'round', hand: 0.92, waist: 0.8, hips: 1.06, seat: 1.12, thigh: 1.22, neck: 0.86, wristband: true, flash: true, shorts: 0.58, fit: 0.9 },
    },
  };
  const plain = {};
  // Anybody else: broad or wiry by what he is good at, with the generic head and boots.
  function generic(look) {
    const st = look.stats || {};
    const pos = look.pos || '';
    const big = pos === 'def' || pos === 'gk' || (st.str || 0) >= 92 ? 1 : (st.spd || 0) >= 93 || (st.str || 100) < 70 ? -1 : 0;
    const build = 'generic' + (big > 0 ? '-broad' : big < 0 ? '-light' : '');
    // Hair and beard are part of who he is: the kept sprites go by the id.
    const hair = { hair: look.hair, beard: look.beard, stache: look.stache };
    const id = [build, look.hair || '', look.beard || '', look.stache ? 's' : ''].join('/');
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
    // Drawn from the same parts wherever somebody has the very same hair.
    if (!n && look.hair === 'mane') return CAST.oscar;
    if (!n && look.hair === 'buns') return CAST.chipi;
    if (!n && look.hair === 'mohawk') return CAST.pipoca;
    return Comic.set && Comic.set.generic ? generic(look) : null;
  }

  // Everything a drawing needs about one player in one kit. Kept, so asking every frame costs nothing.
  function palette(who, look, kit, gk) {
    return Comic.Kit.dress(Comic.Kit.palette(look, kit, gk), who.colours);
  }

  Comic.Cast = { LIST: CAST, of, generic, palette };
})();
