'use strict';
// Comic players, prototype: colours. A person (look) and a team (kit) are read apart and come out
// as one palette, a hex colour for every slot a drawing may ask for. Owner: body.
(function () {
  const FS = (window.FS = window.FS || {});
  const Comic = (FS.Comic = FS.Comic || {});
  const INK = '#14100e';

  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const rgb = (h) => {
    const n = parseInt(h.slice(1), 16);
    return [n >> 16, (n >> 8) & 255, n & 255];
  };
  const hex = (c) => '#' + c.map((v) => Math.round(clamp(v, 0, 255)).toString(16).padStart(2, '0')).join('');
  const mix = (a, b, t) => {
    const p = rgb(a);
    const q = rgb(b);
    return hex(p.map((v, i) => v + (q[i] - v) * t));
  };
  function hsv(h) {
    const [r, g, b] = rgb(h).map((v) => v / 255);
    const v = Math.max(r, g, b);
    const d = v - Math.min(r, g, b);
    let u = 0;
    if (d) u = v === r ? ((g - b) / d + 6) % 6 : v === g ? (b - r) / d + 2 : (r - g) / d + 4;
    return [u * 60, v ? d / v : 0, v];
  }
  function fromHsv(h, s, v) {
    h = ((h % 360) + 360) % 360;
    const f = (n) => {
      const k = (n + h / 60) % 6;
      return (v - v * s * Math.max(0, Math.min(k, 4 - k, 1))) * 255;
    };
    return hex([f(5), f(3), f(1)]);
  }

  // The inked shade of a colour, as the sheets have it: yellow goes to ochre, blue to a deeper blue,
  // white to a warm grey. by: 1 is the usual step.
  function shade(c, by) {
    const k = by === undefined ? 1 : by;
    let [h, s, v] = hsv(c);
    if (s < 0.12 && v > 0.6) return mix(c, '#a39a93', 0.62 * k);
    if (h >= 18 && h <= 75) h -= 7 * k; // yellow to ochre, skin to a redder brown
    else if (h > 170 && h < 215) h += 7 * k; // sky blue to blue
    const drop = h >= 170 && h < 215 ? 0.19 : h >= 215 && h < 275 ? 0.38 : 0.31;
    return fromHsv(h, clamp(s + (0.1 + (1 - s) * 0.18) * k, 0, 1), v * (1 - drop * k));
  }
  function light(c, by) {
    return mix(c, '#fff6e6', by === undefined ? 0.42 : by);
  }
  // Black cloth would swallow its own folds: lift it a little, the ink stays darkest.
  function cloth(c) {
    const v = hsv(c)[2];
    return v < 0.3 ? mix(c, '#8c93b8', 0.17) : c;
  }

  // The roster's skin, as warm as the approved sheets print it.
  function warm(c) {
    const [h, s, v] = hsv(c);
    return fromHsv(h - 1, Math.min(1, s + 0.21 * (1.3 - s) * Math.min(1, v / 0.8)), Math.min(1, v * 1.13));
  }

  // Whoever tries out colours in the workshop makes a palette of each: not for ever.
  const kept = new Map();
  function keep(key, p) {
    if (kept.size > 600) kept.clear();
    kept.set(key, p);
    return p;
  }
  function palette(look, kit, gk) {
    look = look || {};
    const skin = warm((FS.SKIN || ['#f7d7b5', '#eabf94', '#cf9762', '#a9713f', '#7d4e2c', '#5c3620'])[Number.isInteger(look.skin) ? look.skin : 2] || '#cf9762');
    const hc = /^#[0-9a-f]{6}$/i.test(look.hc || '') ? look.hc : '#1a1208';
    const key = [skin, hc, look.beard || '', kit.c1, kit.c2, kit.shorts, kit.socks, kit.stripes ? 's' : '', gk ? 'g' : '', look.bootc || ''].join('');
    if (kept.has(key)) return kept.get(key);
    // Brown hair is drawn a step lighter than the roster has it, or its curls drown in the ink.
    const dark = hsv(hc)[2] < 0.35;
    // Bright yellow hair is painted gold, as on the approved sheets; the roster's own yellow stays as it is.
    const gold = hsv(hc)[0] > 42 && hsv(hc)[0] < 68 && hsv(hc)[1] > 0.4;
    const hair = dark ? mix(hc, '#7a4a2e', 0.42) : gold ? mix(hc, '#ffc400', 0.72) : hc;
    const shirt = cloth(kit.c1);
    const shorts = cloth(kit.shorts);
    const socks = cloth(kit.socks);
    // A striped shirt has its stripes in the second colour, so its trim is the colour of the shorts.
    const trim = cloth(kit.stripes ? kit.shorts : kit.c2 === kit.c1 ? '#ffffff' : kit.c2);
    const p = {
      ink: INK,
      skin, skinShade: shade(skin, 0.72), skinLight: light(skin, 0.42),
      hair, hairShade: dark ? mix(hair, INK, 0.6) : gold ? fromHsv(44, 0.91, Math.min(1, hsv(hair)[2] * 0.885)) : shade(hair), hairLight: dark ? mix(hair, '#e0a882', 0.42) : light(hair, 0.45),
      shave: '#4a332c',
      shirt, shirtShade: shade(shirt), stripe: kit.c2, stripeShade: shade(kit.c2, 0.85),
      trim, trimShade: shade(trim),
      shorts, shortsShade: shade(shorts, 0.85), socks, sockShade: shade(socks, 0.8), sockLine: mix(socks, INK, 0.62),
      white: '#fffdf8', mouth: '#1c0a0a', tongue: '#d9706a', tooth: '#fffdf8', stubble: mix(skin, INK, 0.72),
      boot: '#2c2c30', bootShade: '#17171a', bootLight: '#54545c', sole: '#5fd35f', soleShade: '#2f8f3c', lace: '#b9b9bd',
      gold: '#f2c81e', glove: '#ffffff', gloveShade: shade('#ffffff'),
      stripes: !!kit.stripes,
      gk: !!gk,
    };
    p.key = key;
    return keep(key, p);
  }

  // The same clothes and skin one value darker, for the limbs on the far side. by: how much; at match
  // size it takes more to tell a far leg from a near one.
  function far(pal, by) {
    const k = by === undefined ? 0.24 : by;
    if (!pal.farther) Object.defineProperty(pal, 'farther', { value: {} });
    if (pal.farther[k]) return pal.farther[k];
    const o = { key: pal.key + 'f' + k, stripes: pal.stripes, gk: pal.gk };
    for (const s in pal) if (typeof pal[s] === 'string' && pal[s][0] === '#' && s !== 'key') o[s] = s === 'ink' ? pal[s] : mix(pal[s], shade(pal[s]), k);
    return (pal.farther[k] = o);
  }

  // The same palette with some slots changed: a player's own boots.
  function dress(pal, colours) {
    if (!colours) return pal;
    const tag = Object.keys(colours).map((k) => k + colours[k]).join('');
    const key = pal.key + '|' + tag;
    return kept.get(key) || keep(key, Object.assign({}, pal, colours, { key }));
  }

  Comic.Kit = { INK, palette, far, dress, shade, light, mix };
})();
