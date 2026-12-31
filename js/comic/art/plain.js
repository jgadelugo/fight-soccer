'use strict';
// Comic players, prototype: the heads of everybody who has no drawing of his own. Seven faces cut by
// hand, with hair on top. Same origin (under the ear), units and three-quarter view as heads.js.
(function () {
  const FS = (window.FS = window.FS || {});
  const Comic = (FS.Comic = FS.Comic || {});
  const { DRAWN, paint, colour, shape } = Comic.Heads;

  const r = (v) => Math.round(v * 100) / 100;
  const oval = (x, y, a, b) => `M${r(x - a)} ${r(y)}a${a} ${b} 0 1 0 ${r(2 * a)} 0a${a} ${b} 0 1 0 ${r(-2 * a)} 0z`;

  // One face each. out: the silhouette, d is how far the chin drops to shout. top, back, front: what
  // the hair has to cover. eye: x, y, half width, half height. brow: thick, how far the inner end
  // comes down. tip: the end of the nose. mouth: front corner x, y, width. jaw: the one shade.
  // lines: thin ink, close up only; bold: what still has to read at match size.
  const FACES = {
    // Long and narrow, a big nose, a long chin.
    lanky: {
      top: -15, back: -4.6, front: 11,
      out: (d) => `M-.6 1.6C-3 .2 -4.8 -3 -4.6 -7C-4.6 -12 -1.4 -15 3.2 -15C8 -15 10.6 -12 10.8 -7.6L11.4 -4.4L10.6 -3C12 -1.6 14.6 .6 16.2 2.4C16.6 3.8 15 4.4 13.4 4L10.6 3.8L10.8 ${r(5.6 + d * 0.3)}L10 ${r(6.4 + d * 0.4)}L10.8 ${r(7.8 + d)}C11 ${r(10.6 + d)} 9.6 ${r(11.8 + d)} 7.4 ${r(11.6 + d)}L4.2 ${r(9.4 + d * 0.8)}L1.2 4.4z`,
      eye: [7.8, -2, 2.1, 1.5], brow: [1.5, 1.2], tip: [15.4, 2.8], mouth: [10.4, 6.4, 4],
      jaw: 'M-9 -1L.2 1.4L2.4 5.6L5 8.6L8.4 10L11.6 9.4L14 22L-9 22z',
      nose: 'M10.6 -2.6L13.4 2L11.6 3.6L15 3.8L14 5L10 4.4z',
      lines: ['M3.4 1.2L5.6 4.6L5.4 6.4L4.6 4.8z', 'M11.6 3.4C12.6 2.4 14 2.6 14.4 3.6C13.4 3.2 12.6 3.2 11.6 3.4z'],
      react: { eye: 'open', mouth: 'shout' },
    },
    // A square, heavy head: flat on top, a jaw as wide as the skull, a short thick nose.
    boxer: {
      top: -12.4, back: -6.6, front: 12.8,
      out: (d) => `M-1.4 2C-4.6 1 -6.8 -2.4 -6.6 -6.4C-6.6 -10.6 -4.6 -12.4 -1 -12.6L8.4 -12.8C11.6 -12.4 12.8 -10.4 12.8 -7.4L13.8 -4.4L12 -2.8L13.6 -.6C14.6 .2 14.8 2 13.4 2.6L11.8 2.8L12.6 ${r(4.6 + d * 0.3)}L11.8 ${r(5.4 + d * 0.4)}L12.8 ${r(6.4 + d)}L12.2 ${r(9.2 + d)}L9.8 ${r(10 + d)}L3.6 ${r(9.6 + d)}L-.4 ${r(7 + d * 0.5)}L-1.2 3.4z`,
      eye: [8.6, -2, 1.9, 1.2], brow: [2.2, 1], tip: [13.6, 1.2], mouth: [11.8, 5.6, 5],
      jaw: 'M-10 0L-.6 1.6L1.4 5.6L5 7.6L13 7.4L16 22L-10 22z',
      nose: 'M11.2 -2.4L13 .4L11.6 1.8L14 2.2L12.6 3.4L10.4 2.6z',
      lines: ['M5.8 1.4L7 3.4L6.4 3.6z', 'M9.8 8.6L10 9.8L9.4 9.8z', 'M1.4 4.2L4.6 7.2L3.4 6.8z'],
      react: { eye: 'open', mouth: 'shout' },
    },
    // Round and young: full cheek, small chin, a nose that turns up.
    kid: {
      top: -14, back: -6.2, front: 12,
      out: (d) => `M-1 1.6C-4.4 .6 -6.4 -2.8 -6.2 -6.6C-6 -11.4 -2.4 -14.2 2.8 -14.2C8.4 -14.2 12 -11 12 -6.6L12 -3.4L11 -2C11.6 -.8 12.2 -.2 13.2 0C13.4 1.2 12.4 2 11.2 2L11.6 ${r(3.4 + d * 0.3)}C13 ${r(5 + d)} 11.4 ${r(7.6 + d)} 8.4 ${r(7.8 + d)}C5.4 ${r(8 + d)} 2 ${r(6.4 + d * 0.6)} .2 3.4z`,
      eye: [7.8, -1.6, 2.3, 2], brow: [1.1, .5], tip: [12.6, .8], mouth: [10.8, 4.4, 4],
      jaw: 'M-10 -1L-.4 1.6C1.4 4.8 4.6 6.6 8 6.6L12 5.6L14 22L-10 22z',
      nose: 'M10.6 -1.6L12.2 .6L11 1L12.6 1.6L10.8 2.4z',
      lines: ['M11 .9C11.6 .2 12.4 .2 12.8 .7L11.8 .8z', 'M4.6 1.8L5.4 1.4L5 2.2zM6.2 2.3L7 1.9L6.6 2.7z'],
      react: { eye: 'laugh', mouth: 'shout' },
    },
    // Older: a brow like a shelf, a nose broken once, a cleft chin.
    veteran: {
      top: -13, back: -5.8, front: 13,
      out: (d) => `M-1 1.8C-4 .6 -6 -2.4 -5.8 -6.4C-5.8 -11 -2.4 -13.4 2.6 -13.2C7 -13.2 10.4 -11.4 11.4 -8.4C13.2 -7 14 -5.4 14.2 -4L11.8 -3L12 -1.4C14 -1.4 14.6 -.2 13.6 .8L15 2.4C15 3.6 13.6 4 12 3.6L12 ${r(5 + d * 0.3)}L11.2 ${r(5.8 + d * 0.4)}L12.4 ${r(7 + d)}C13 ${r(8.6 + d)} 11.6 ${r(9.6 + d)} 10.4 ${r(9 + d)}C10 ${r(10 + d)} 8.4 ${r(10.2 + d)} 6.8 ${r(9.6 + d)}L1.6 ${r(6.4 + d * 0.6)}L-.4 3z`,
      eye: [8.6, -1.8, 1.8, 1.15], brow: [2.4, 1.3], tip: [14.2, 2.4], mouth: [11.4, 6, 4.4],
      jaw: 'M-10 -1L-.2 1.6L2.2 5.4L6 7.8L9.6 6.8L13.4 7.4L16 22L-10 22z',
      nose: 'M11 -2.4L13 -.8L12 .4L14 2.2L12.6 2.2L14 3.6L11 3.4z',
      lines: ['M7 -9.6C9 -10.2 10.4 -9.6 11.4 -8.6C10 -9.2 8.6 -9.4 7 -9.6z', 'M7.6 -7.8L10.8 -7.2L7.6 -7.4z', 'M9.8 2.6C8.4 3.6 7.8 5 7.8 6.4C7.4 4.8 8 3.4 9.8 2.6z', 'M10.3 8.2L10.6 9.2L10 9.2z'],
      bold: ['M11.8 -1.3L14 .6L12.2 .2z'],
      react: { eye: 'squint', mouth: 'shout' },
    },
    // Sharp and thin: high cheekbone, a straight pointed nose, a chin that juts.
    sharp: {
      top: -14.2, back: -5.4, front: 11.6,
      out: (d) => `M-.8 1.6C-3.6 .2 -5.6 -3 -5.4 -6.8C-5.2 -11.6 -1.6 -14.4 3.6 -14.2C8.4 -14 11.2 -11.2 11.6 -7.4L12.4 -4L11 -2.4L15 1.8L11.2 2.6L11.6 ${r(4 + d * 0.3)}L10.8 ${r(4.8 + d * 0.4)}L11.4 ${r(6 + d)}L13 ${r(9.6 + d)}L8 ${r(9 + d)}L1 ${r(5 + d * 0.6)}z`,
      eye: [8.2, -2, 2.2, 1.25], brow: [1.5, 2], tip: [14.4, 1.7], mouth: [10.6, 4.8, 4.4],
      jaw: 'M-10 -1L0 1.4L1.6 4L7.6 7.4L10.4 6.8L14.6 9L16 22L-10 22z',
      cheek: 'M2.8 .4L9.4 2.4L6.6 6.2L7.4 2.8z',
      nose: 'M10.8 -2.4L12.8 1.2L11.4 2L15 1.8L11.2 3.2z',
      lines: ['M5.6 3.6L7 2.2L6.4 5z'],
      react: { eye: 'open', mouth: 'grin' },
    },
    // A woman, thin: a high smooth forehead, a small pointed nose and chin, lashes and lips.
    fierce: {
      top: -14, back: -5.6, front: 11.4, woman: true,
      out: (d) => `M-.8 1.4C-3.8 .4 -5.8 -2.8 -5.6 -6.8C-5.4 -11.4 -2 -14.2 2.8 -14.2C7.8 -14.2 11.4 -11.4 11.4 -6.8L11.2 -3.2C11.2 -1.8 12 -.6 13.2 .8L11.2 1.8L11.8 ${r(3.2 + d * 0.3)}L11 ${r(4 + d * 0.4)}L11.4 ${r(5.2 + d)}C11.4 ${r(7.2 + d)} 10.2 ${r(8.4 + d)} 8.8 ${r(8.4 + d)}C6 ${r(7.8 + d)} 2.2 ${r(5.6 + d * 0.5)} .2 2.8z`,
      eye: [7.7, -1.8, 2.3, 1.75], brow: [.95, 1.5], tip: [12.6, .9], mouth: [10.9, 4, 3.6],
      jaw: 'M-10 -1L-.4 1.6C2 4.4 5 6.4 8.4 6.8L12 6L14 22L-10 22z',
      nose: 'M11 -.6L12.4 .8L11.2 1.6z',
      lines: ['M10.6 1.1L11.8 .9L11.2 1.6z'],
      react: { eye: 'wink', mouth: 'grin' },
    },
    // A woman, round: heart-shaped, big eye, button nose.
    sunny: {
      top: -14.4, back: -6.4, front: 12, woman: true,
      out: (d) => `M-1.2 1.6C-4.6 .6 -6.6 -3 -6.4 -7C-6.2 -11.8 -2.4 -14.6 2.8 -14.6C8.4 -14.6 12 -11.4 12 -6.4L11.4 -3C11.4 -1.8 11.4 -1 12 -.4C13.4 .2 13 1.8 11.2 1.8L11.4 ${r(3 + d * 0.3)}C12.2 ${r(4.8 + d)} 10.4 ${r(7.2 + d)} 8.2 ${r(7.4 + d)}C4.8 ${r(7.4 + d)} 1.4 ${r(5.4 + d * 0.5)} -.2 3z`,
      eye: [7.4, -1.4, 2.5, 2.2], brow: [.9, .5], tip: [12.4, .9], mouth: [10.6, 3.9, 3.8],
      jaw: 'M-10 -1L-.6 1.8C1.4 4.6 4.4 6.2 8 6.2L11.4 5.2L13 22L-10 22z',
      nose: 'M11 .4L12.4 .8L11.2 1.4z',
      lines: ['M3.8 1.4C4.8 1 5.8 1.2 6.4 1.8C5.4 1.6 4.6 1.5 3.8 1.4z'],
      react: { eye: 'laugh', mouth: 'shout' },
    },
  };

  // ------------------------------------------------------------ eyes, mouths, the ear
  function eyes(F, mode, lod, far) {
    const [x, y, a, b] = F.eye;
    const out = [];
    const [thick, down] = F.brow;
    const t = thick + (lod ? 0 : 0.35);
    // The brow: a wedge that comes down towards the nose. Raised when laughing.
    const lift = mode === 'laugh' ? 0.9 : mode === 'open' ? 0.5 : 0;
    const d = mode === 'laugh' ? 0 : down;
    const y0 = y - b - 1.5 - lift;
    const y1 = y - b - 0.2 + d * 0.55 - lift;
    const brow = F.woman
      ? `M${r(x - a - 1)} ${r(y0 + 0.4)}Q${r(x - 0.4)} ${r(y0 - 1.1)} ${r(x + a + 0.6)} ${r(y1)}Q${r(x)} ${r(y0 + t - 0.9)} ${r(x - a - 1)} ${r(y0 + 0.4)}z`
      : `M${r(x - a - 1.4)} ${r(y0 - 0.3)}L${r(x - a)} ${r(y0 - t * 0.8)}L${r(x + a + 0.9)} ${r(y1 - t * 0.5)}L${r(x + a + 0.6)} ${r(y1 + t * 0.35)}L${r(x - 0.4)} ${r(y0 + t * 0.55)}z`;
    if (mode === 'laugh' || mode === 'wink') {
      const w = 0.8 + (lod ? 0 : 0.4);
      const bend = mode === 'wink' ? 1.6 : -2;
      out.push(['ink', `M${r(x - a)} ${r(y + 0.5)}Q${r(x)} ${r(y + bend)} ${r(x + a)} ${r(y + 0.3)}Q${r(x)} ${r(y + bend + w * 1.7)} ${r(x - a)} ${r(y + 0.5)}z`]);
      if (F.woman) out.push(['ink', `M${r(x - a + 0.3)} ${r(y + 0.2)}L${r(x - a - 1.3)} ${r(y - 0.4)}L${r(x - a + 0.6)} ${r(y + 1)}z`]);
    } else {
      const k = mode === 'open' ? 1.2 : mode === 'squint' ? 0.7 : 1;
      const h = b * k;
      const white = `M${r(x - a)} ${r(y + 0.1)}C${r(x - a * 0.6)} ${r(y - h * 1.3)} ${r(x + a * 0.6)} ${r(y - h * 1.1)} ${r(x + a)} ${r(y + 0.1)}C${r(x + a * 0.6)} ${r(y + h * 1.2)} ${r(x - a * 0.5)} ${r(y + h * 1.2)} ${r(x - a)} ${r(y + 0.1)}z`;
      out.push(['white', white, lod ? 0.45 : 0.55]);
      const pr = r(Math.min(h, 1.5) * (lod ? 0.72 : 0.85));
      out.push(['ink', oval(x + a * 0.36, y + 0.1, pr, r(Math.min(h * 0.95, pr * 1.25)))]);
      if (lod) out.push(['white', oval(x + a * 0.36 + 0.35, y - 0.35, 0.28, 0.28)]);
      // The lid: a heavier line along the top, with lashes on a woman.
      out.push(['ink', `M${r(x - a - 0.2)} ${r(y + 0.2)}C${r(x - a * 0.6)} ${r(y - h * 1.6)} ${r(x + a * 0.6)} ${r(y - h * 1.4)} ${r(x + a + 0.2)} ${r(y)}C${r(x + a * 0.5)} ${r(y - h * 0.8)} ${r(x - a * 0.5)} ${r(y - h * 0.9)} ${r(x - a - 0.2)} ${r(y + 0.2)}z`]);
      if (F.woman) out.push(['ink', `M${r(x - a + 0.8)} ${r(y - h * 0.8)}L${r(x - a - 1.6)} ${r(y - h - 0.2)}L${r(x - a - 0.1)} ${r(y - 0.2)}L${r(x - a - 1.3)} ${r(y + 0.5)}L${r(x - a + 0.3)} ${r(y + 0.6)}z`]);
    }
    out.push(['ink', brow]);
    // The other eye, just showing past the bridge of the nose.
    if (far && mode !== 'laugh' && mode !== 'wink') {
      const fx = Math.min(F.front, x + a + 1.5);
      out.push(['white', `M${r(fx - 0.2)} ${r(y - 0.5)}L${r(fx + 0.8)} ${r(y - 0.9)}L${r(fx + 0.6)} ${r(y + 0.7)}z`, 0.35]);
      out.push(['ink', `M${r(fx - 0.6)} ${r(y1 - 0.5)}L${r(fx + 1.2)} ${r(y1 - 1.3)}L${r(fx + 1.1)} ${r(y1 - 0.3)}L${r(fx - 0.3)} ${r(y1 + 0.5)}z`]);
    }
    return out;
  }

  function mouth(F, mode, face, lod) {
    const [x, y, w] = F.mouth;
    const b = x - w;
    const out = [];
    if (face === 'set') {
      const t = lod ? 0 : 0.35;
      if (F.woman) {
        // Closed lips, a little pursed.
        out.push(['skinShade', `M${r(x - w * 0.6)} ${r(y + 0.3)}Q${r(x - 0.8)} ${r(y - 0.7)} ${r(x + 0.4)} ${r(y - 0.3)}Q${r(x)} ${r(y + 1.8)} ${r(x - w * 0.6)} ${r(y + 0.3)}z`, lod ? 0.25 : 0]);
        out.push(['ink', `M${r(x - w * 0.8)} ${r(y + 0.1)}Q${r(x - w * 0.4)} ${r(y + 0.4 + t)} ${r(x + 0.4)} ${r(y - 0.3)}Q${r(x - w * 0.4)} ${r(y + 1 + t)} ${r(x - w * 0.8)} ${r(y + 0.1)}z`]);
        return out;
      }
      out.push(['ink', `M${r(b)} ${r(y + 0.9)}Q${r(b + w * 0.45)} ${r(y - 0.9 - t)} ${r(x + 0.3)} ${r(y - 0.1)}Q${r(b + w * 0.5)} ${r(y + 0.1 + t)} ${r(b)} ${r(y + 0.9)}z`]);
      if (lod) out.push(['ink', `M${r(x - w * 0.55)} ${r(y + 1.5)}L${r(x - 0.7)} ${r(y + 1.2)}L${r(x - w * 0.4)} ${r(y + 1.9)}z`]);
      return out;
    }
    if (mode === 'grin') {
      const g = `M${r(b - 0.2)} ${r(y - 1)}Q${r(b + w * 0.5)} ${r(y - 0.1)} ${r(x + 0.5)} ${r(y - 0.9)}Q${r(x + 0.1)} ${r(y + 2.3)} ${r(x - w * 0.5)} ${r(y + 2.2)}Q${r(b + 0.4)} ${r(y + 1.6)} ${r(b - 0.2)} ${r(y - 1)}z`;
      out.push(['tooth', g, lod ? 0.55 : 0.7]);
      if (lod) out.push(['ink', `M${r(b + 0.5)} ${r(y + 0.2)}Q${r(b + w * 0.55)} ${r(y + 1.1)} ${r(x)} ${r(y + 0.2)}Q${r(b + w * 0.55)} ${r(y + 1.5)} ${r(b + 0.5)} ${r(y + 0.2)}z`]);
      return out;
    }
    const o = `M${r(b)} ${r(y - 0.9)}Q${r(b + w * 0.55)} ${r(y - 0.5)} ${r(x + 0.4)} ${r(y - 1.3)}Q${r(x + 0.6)} ${r(y + 1.6)} ${r(x - w * 0.3)} ${r(y + 3)}Q${r(b + 0.3)} ${r(y + 2.6)} ${r(b)} ${r(y - 0.9)}z`;
    out.push(['mouth', o, lod ? 0.6 : 0.8]);
    out.push(['tongue', `M${r(x - w * 0.65)} ${r(y + 2)}Q${r(x - w * 0.35)} ${r(y + 0.6)} ${r(x - 0.4)} ${r(y + 1.4)}Q${r(x - w * 0.25)} ${r(y + 3.2)} ${r(x - w * 0.65)} ${r(y + 2)}z`]);
    out.push(['tooth', `M${r(b + 0.3)} ${r(y - 0.6)}Q${r(b + w * 0.55)} ${r(y - 0.3)} ${r(x + 0.2)} ${r(y - 1)}L${r(x)} ${r(y)}Q${r(b + w * 0.55)} ${r(y + 0.7)} ${r(b + 0.7)} ${r(y + 0.4)}z`]);
    return out;
  }

  // The same ear on everybody: hair and hats count on it being there.
  const EAR = [['skin', 'M.4 .7C-1.6 .8 -3.1 -1.4 -2.9 -3.4C-2.6 -5.6 -.6 -6.2 .9 -5C2.2 -3.8 2.2 -2 1.6 -1C1.6 .2 1.2 .7 .4 .7z', 0.75]];
  const EAR_IN = [['skinShade', 'M.3 -.6C-1.4 -1.2 -2 -3.2 -1 -4.4C.2 -5.2 1.4 -4.2 1.4 -2.8C.6 -4 -.8 -3.8 -.8 -2.8C.2 -2.6 .6 -1.6 .3 -.6z'], ['ink', 'M1.1 -4C.2 -4.9 -1.6 -4.4 -1.7 -2.8C-1.7 -1.8 -1 -1 -.4 -.7C-1 -1.6 -1.2 -2.6 -.8 -3.4C-.2 -4.3 .6 -4.3 1.1 -4z']];
  const EARRING = [['gold', 'M0 .2C-1.7 1 -1.4 3.4 .4 3.4C2.2 3.4 2.5 1.2 1.2 .3C1.7 1.6 1.2 2.4 .4 2.4C-.5 2.4 -.8 1.2 0 .2z', 0.3]];

  // ------------------------------------------------------------ hair
  // Cut for a skull with its back at -5.6, front at 12 and top at -13.6; each face stretches it.
  // under: behind the head. over: on it. sides: how the back of the head is covered.
  // [slot, curve, outline]: a third value draws the curve's own ink around it.
  const SIDE = 'M-20 -30L8 -30L4.6 -9L3.2 -6.4L3.8 -1.6L2.4 -1.2L1.6 -5.2C.4 -6.6 -2.4 -6.2 -3 -3.4L-2.6 -.6L-20 2z';
  const SIDE_RING = 'M-20 -7L-7 -7.6L-5.2 -9L-3.8 -7.6L-1.8 -9.2L-.6 -7.6L1.8 -8.8L2.4 -7.2L4.6 -8L3.2 -6.4L3.8 -1.6L2.4 -1.2L1.6 -5.2C.4 -6.6 -2.4 -6.2 -3 -3.4L-2.6 -.6L-20 2z';
  // A cut with volume: a lifted front, a hard edge at the temple.
  const CROP = 'M-6 -5C-7.8 -10.6 -5 -15 1.4 -15.6C5 -17.2 10.6 -16.6 13.8 -13C12.6 -12.8 12.4 -12 12.8 -10.4L12 -7.6L10.2 -9.8C8 -10.4 6 -10 4.4 -9L3.4 -6L2 -7.4C0 -8 -2.4 -7.4 -3.4 -4.4z';
  const CROP_ON = [['hair', CROP, 0.85], ['hairShade', 'M-6 -5C-7 -8.6 -5.6 -11.4 -3.4 -12.6C-2 -10.4 2 -10.8 4.4 -9L3.4 -6L2 -7.4C0 -8 -2.4 -7.4 -3.4 -4.4z'], ['hairLight', 'M.4 -14C3.6 -15.8 8.4 -15.8 11 -13.8C7.6 -14.6 4 -14.6 .4 -14z']];
  // Hair pulled back tight: it shows the whole forehead.
  const SLEEK = 'M-6 -4C-8 -11.6 -3 -15.4 3 -15.4C8.8 -15.6 12.8 -12.4 12.6 -7.6C10.4 -10.6 7 -11.6 4.8 -10.4C3.6 -9 3 -7.6 2.6 -6.4C.4 -7.6 -2 -7 -3 -4z';
  const SLEEK_ON = [['hair', SLEEK, 0.85], ['hairShade', 'M-6 -4C-7 -8 -6 -11 -3.6 -12.8C-3 -10 0 -9.4 2.6 -6.4C.4 -7.6 -2 -7 -3 -4z'], ['hairShade', 'M-1.8 -12.4C1 -13.8 5 -13.6 8.6 -11.6C5 -12.6 1.6 -12.8 -1.8 -12.4z'], ['hairLight', 'M-1 -13.8C2.4 -15 6.6 -14.8 9.6 -13C6 -13.8 2.6 -14 -1 -13.8z']];
  // The loose lock in front of a woman's ear.
  const LOCK = ['hair', 'M.6 -10.6C4.6 -10.4 5.4 -6.8 4.2 -4C3.4 -2 3.6 -.2 5 1C2.8 1 2 -1.2 2.6 -3.4C3.3 -6 3 -7.6 .2 -8.6z', 0.35];
  const FLUFF = 'M-8 1C-12.5 1 -14 -3 -12 -5.6C-15.6 -8 -14.4 -13.4 -10.6 -14C-11 -18.6 -5.6 -21 -2.4 -18.8C-.4 -22.8 6 -22.6 7.4 -19C11.6 -20.4 15.6 -16.6 14 -13C17 -11 16.4 -6 13 -5.4C10.6 -8.6 5 -10.4 0 -8.4C-3 -7 -3.4 -2 -8 1z';
  const curl = (x, y, a) => ['hair', oval(x, y, a, a), 0.7];
  const gleam = (x, y, a) => ['hairLight', `M${r(x - a)} ${r(y)}Q${r(x - a * 0.5)} ${r(y - a * 1.1)} ${r(x + a * 0.6)} ${r(y - a * 0.7)}Q${r(x - a * 0.4)} ${r(y - a * 0.4)} ${r(x - a)} ${r(y)}z`];
  // A rope of hair from (x, y) down to (x2, y2), with a round end.
  const rope = (x, y, x2, y2) => ['hair', `M${r(x - 1.6)} ${y}Q${r(x2 - 3)} ${r((y + y2) / 2)} ${r(x2 - 1.5)} ${y2}Q${r(x2)} ${r(y2 + 2)} ${r(x2 + 1.5)} ${y2}Q${r(x2 + 0.2)} ${r((y + y2) / 2)} ${r(x + 1.8)} ${y}z`, 0.7];

  const HAIR = {
    short: { sides: SIDE, over: CROP_ON },
    ring: { sides: SIDE_RING, over: [['hair', 'M-4.8 -2C-7 -2.6 -7.4 -4.2 -6.4 -4.8C-7.8 -5.6 -7.6 -7 -6.4 -7.4C-7.2 -8.8 -6 -10 -4.4 -9.4C-3.6 -7 -4 -4 -4.8 -2z', 0.6], ['hairShade', 'M-4.8 -2C-7 -2.6 -7.4 -4.2 -6.4 -4.8C-5.8 -4.4 -5 -4.6 -4.4 -5.2C-4.2 -4 -4.4 -3 -4.8 -2z']] },
    bald: { over: [], shine: [['skinLight', 'M.6 -10.8C3 -12.4 7 -12.2 9 -10.4C6.4 -11.2 3.4 -11.4 .6 -10.8z']] },
    afro: {
      sides: SIDE,
      under: [['hair', FLUFF, 0.85], ['hairShade', 'M-8 1C-12.5 1 -14 -3 -12 -5.6C-9 -4 -8 -9 -4 -11C1 -13.4 9 -12 13 -5.4C10.6 -8.6 5 -10.4 0 -8.4C-3 -7 -3.4 -2 -8 1z'], gleam(-7, -15, 2.6), gleam(3.4, -18.4, 3)],
      over: [['hair', 'M-6 -6C-7 -12 -2 -15.4 3.4 -15.4C9 -15.6 13.6 -12 13.2 -7C11.8 -9 10.4 -9 9.6 -7.6C8.6 -9.6 6.6 -9.6 5.6 -8C4.4 -9.6 2.4 -9.2 1.6 -7.6C-.4 -9 -3 -8 -3.4 -5z', 0.6], gleam(1.6, -12.4, 2)],
    },
    curls: {
      sides: SIDE,
      under: [curl(-6.4, -10, 4), curl(-7.6, -4.4, 3.4), curl(-6, .6, 2.8), curl(-2.6, -14, 4.2)],
      over: [curl(-4, -10.6, 3.2), curl(.4, -13.8, 3.6), curl(5.6, -14, 3.6), curl(10, -11.6, 3.1), curl(12, -8.6, 1.9), curl(2.6, -10.6, 2.4), curl(7.2, -10.8, 2.4), gleam(-.4, -15, 2), gleam(5, -15.4, 2)],
    },
    band: {
      sides: SIDE,
      over: [['hair', 'M-6.2 -6C-8 -12 -5 -15.6 -2 -16L-1 -18L1.8 -16.2L4 -18.6L6.2 -16.2L9.4 -17.6L10 -15C12.6 -13.6 13.4 -11 12.8 -8C10 -11 4 -11 -3 -8z', 0.85], gleam(1.6, -13.6, 2.2), ['trim', 'M-6.6 -8C-1 -12 7 -12.6 12.8 -10.6L13 -7.6C7 -9.6 -1 -8.8 -5.8 -5z', 0.7]],
    },
    long: {
      sides: SIDE, hangs: [-2, -11],
      under: [['hair', 'M-2 -15C-11 -15 -13.6 -6 -12 1C-11 6 -12.6 9 -15.4 10.4C-10.6 12.6 -7 11.2 -5.4 9C-5 11 -3.4 11.6 -2 11.4C-3.6 8 -1.6 4 -.6 0C0 -4 1 -8 0 -10z', 0.85], ['hairShade', 'M-6 -8C-8.6 -2 -7 5 -12 10.6C-8.4 11.4 -6 9.8 -5.4 9C-5 11 -3.4 11.6 -2 11.4C-3.6 8 -1.6 4 -.6 0C0 -4 1 -8 0 -10z'], gleam(-8, -6, 2.4)],
      over: [['hair', 'M-6.6 -3C-8.8 -10.6 -4.6 -15.8 2.4 -16C9 -16.6 13.8 -12.4 13.4 -6.4C11.4 -9.6 9.4 -10.6 7.4 -10.6C5.4 -8.4 3.6 -7.4 3 -4.6C2.6 -2.6 3.2 -.6 4.8 .8C1.8 1 .6 -1.6 1 -4C1 -6.6 -1.4 -7 -3 -5C-4 -3 -4.6 0 -6 2z', 0.85], ['hairShade', 'M-6.6 -3C-7.8 -7 -7 -10 -5 -12C-4.6 -9 -1 -9 1.6 -9C.4 -7.6 -1.6 -6.8 -3 -5C-4 -3 -4.6 0 -6 2z'], gleam(3, -12.6, 3)],
    },
    dreads: {
      sides: SIDE, hangs: [-2, -11],
      under: [rope(-3.4, -12, -15, 3), rope(-2.6, -10, -11.6, 8.4), rope(-2, -8, -7, 10.6), rope(-1, -7, -2.8, 8)],
      over: [['hair', 'M-6 -5C-8 -11.6 -3.4 -15.6 2.6 -15.6C8.8 -16 13 -12.6 12.8 -7.6C10.4 -10 7 -10.6 4.4 -9.6L3.4 -6.4C.4 -8 -2.6 -7 -3.4 -4z', 0.8], rope(2.4, -14.4, -7.4, -6), rope(6.4, -14.6, -2.6, -10), rope(9.6, -12.6, 2.6, -10.6), ['hairShade', 'M-6 -5C-7 -8.4 -6 -10.6 -4 -12C-2.6 -9.4 1 -9 3.4 -6.4C.4 -8 -2.6 -7 -3.4 -4z']],
    },
    tail: {
      sides: SIDE, lock: true, hangs: [-5, -10],
      under: [['hair', 'M-4 -13.4C-12 -18 -18.6 -10.6 -16.2 -1C-15.4 3 -17.4 5.6 -19.4 6.6C-13 8.6 -9 3.4 -9.4 -2C-9.6 -6 -7 -7.4 -4 -7z', 0.85], ['hairShade', 'M-6 -9C-11 -10 -12.6 -5.6 -12.2 -1C-12 3 -15 6 -19.4 6.6C-13 8.6 -9 3.4 -9.4 -2C-9.6 -6 -7 -7.4 -4 -7z'], gleam(-10.6, -10, 2.6)],
      over: SLEEK_ON.concat([['trim', 'M-6.8 -12.8L-4.6 -12L-5.8 -9L-7.8 -9.8z', 0.55]]),
    },
    bun: {
      sides: SIDE, lock: true,
      under: [curl(-5.6, -13.8, 5.4), ['hairShade', 'M-11 -13C-9 -10.4 -5 -10.6 -2.4 -12.4C-3.4 -9 -8.8 -8.6 -11 -13z'], gleam(-7, -16.4, 2.6)],
      over: SLEEK_ON,
    },
    buns: {
      sides: SIDE, lock: true,
      under: [curl(-6.6, -13.6, 5.2), curl(8.4, -16.6, 4.8), gleam(-7.4, -15.6, 2.6), gleam(7.8, -18.4, 2.4)],
      over: SLEEK_ON,
    },
    quiff: {
      sides: SIDE,
      over: [['hair', 'M-6 -5C-8 -11.6 -4 -15.4 1.6 -15.4C2.6 -21.6 11 -22.6 18 -18.4C15.4 -18 14.6 -16.6 15.4 -15C15.6 -11.6 14 -8.8 11.6 -7.6C11.4 -10 9 -10.6 4.4 -9L3.4 -6L2 -7.4C0 -8 -2.4 -7.4 -3.4 -4.4z', 0.85], ['hairShade', 'M2.6 -13C7 -12.6 12 -13.4 15.4 -15C15.6 -11.6 14 -8.8 11.6 -7.6C11.4 -10 9 -10.6 4.4 -9z'], gleam(7.6, -18, 3.6), ['hairShade', 'M-6 -5C-7 -8.6 -5.6 -11.4 -3.4 -12.6C-2 -10.4 2 -10.8 4.4 -9L3.4 -6L2 -7.4C0 -8 -2.4 -7.4 -3.4 -4.4z']],
    },
    mohawk: { crest: true, sides: SIDE, shaved: true, over: [] },
    // The afro's ball of hair, and ringlets all the way down his neck.
    mane: { sides: SIDE },
    // Tied higher than the tail, half as long, and with no ribbon in the colours of the team.
    pony: {
      sides: SIDE, lock: true, hangs: [-4, -12],
      under: [['hair', 'M-2.4 -14.8C-7 -21 -15.8 -18.6 -16.2 -11.4C-16.4 -7.8 -17.6 -6 -19.6 -5.2C-14.8 -2.8 -10.8 -5.8 -10.2 -9.6C-9.8 -12 -7.4 -12.2 -4 -9.8z', 0.85], ['hairShade', 'M-5 -13.6C-10 -15 -12.8 -12.4 -13 -9C-13.2 -6.6 -15.6 -5.2 -19.6 -5.2C-14.8 -2.8 -10.8 -5.8 -10.2 -9.6C-9.8 -12 -7.4 -12.2 -4 -9.8z'], gleam(-9, -16.4, 2.4)],
      over: SLEEK_ON,
    },
    // In the colour he chose for his hair, as in the old figure: a dome, its band, and the peak in front.
    cap: {
      sides: SIDE,
      over: [
        ['hair', 'M-6.6 -5.8C-8.6 -12.4 -4.4 -17.2 3 -17.2C9.6 -17.2 13.8 -13.8 13.6 -8.6C7.6 -10.8 .6 -10 -6.6 -5.8z', 0.85],
        ['hairShade', 'M-6.6 -5.8C-7.2 -7.4 -7.2 -8.8 -7 -10C.4 -13.4 8 -13.6 13.4 -11.4C13.6 -10.4 13.6 -9.4 13.6 -8.6C7.6 -10.8 .6 -10 -6.6 -5.8z'],
        ['ink', 'M2.2 -17.2C4.6 -15.8 6.2 -14.2 7 -12.6L6.2 -12.6C5.4 -14 3.8 -15.6 1.6 -16.8z'],
        gleam(-1, -14.8, 2.6),
        ['hair', 'M8 -11.2C13.6 -12.4 19 -11.4 22.6 -8.6C23.4 -7.6 22.6 -6.6 21.4 -6.8C17 -7.8 12.6 -8 8.2 -7.6z', 0.85],
        ['hairShade', 'M8.2 -7.6L8.2 -8.8C13 -9.4 18 -9 22.8 -7.6C22.6 -6.8 22 -6.7 21.4 -6.8C17 -7.8 12.6 -8 8.2 -7.6z'],
      ],
    },
  };
  HAIR.mane.under = [curl(-13.4, -4, 4.4), curl(-12, 2.2, 4.2), curl(-8.6, 6.6, 3.8), curl(-4.4, 5.2, 3.2)].concat(HAIR.afro.under, [gleam(-12.4, 1, 2.2), gleam(-9, 5.6, 2)]);
  HAIR.mane.over = HAIR.afro.over.concat([curl(12.6, -12.2, 2.6), gleam(12.4, -13.4, 1.4)]);
  // The magician's hat is the renderer's in the old figure: on anybody else it is short hair.
  const SAME = { tophat: 'short' };

  // ------------------------------------------------------------ who gets which face
  // From the look alone, so a player is the same face everywhere. A beard or a moustache picks a
  // grown man; a bun or a tail picks a woman; else the haircut decides.
  const BY_HAIR = {
    bald: 'boxer', short: 'lanky', cap: 'lanky', tophat: 'lanky', quiff: 'sharp', mohawk: 'sharp', dreads: 'sharp',
    long: 'kid', afro: 'kid', curls: 'kid', mane: 'boxer', ring: 'veteran', band: 'veteran',
    bun: 'fierce', buns: 'fierce', pony: 'sunny', tail: 'sunny',
  };
  const BEARDED = { short: 'boxer', long: 'veteran', curls: 'veteran', bald: 'veteran' };
  // Hair and faces are asked for by words out of a design: only what a table has itself counts.
  const own = (o, k) => (typeof k === 'string' && Object.prototype.hasOwnProperty.call(o, k) ? o[k] : undefined);
  function faceFor(look) {
    const l = look || {};
    if (own(FACES, l.face)) return l.face; // somebody who says which face is theirs
    return ((l.beard || l.stache) && own(BEARDED, l.hair)) || own(BY_HAIR, l.hair) || 'lanky';
  }

  // ------------------------------------------------------------ one head
  const built = {};
  function parts(name, face, lod) {
    const id = name + face + lod;
    if (built[id]) return built[id];
    const F = FACES[name];
    const react = face === 'react';
    const [x, y, w] = F.mouth;
    const drop = react && F.react.mouth === 'shout' ? 1.3 : 0;
    const skull = F.out(drop);
    const shade = [['skinShade', F.jaw], ['skinShade', F.nose]];
    if (F.cheek) shade.push(['skinShade', F.cheek]);
    // Under the brow, where the eye sits back.
    const [ex, ey, ea, eb] = F.eye;
    shade.push(['skinShade', `M${r(ex - ea - 0.6)} ${r(ey - eb - 1)}L${r(ex + ea + 1.6)} ${r(ey - eb)}L${r(ex + ea + 1)} ${r(ey + 0.6)}Q${r(ex)} ${r(ey - eb - 0.2)} ${r(ex - ea - 0.6)} ${r(ey - eb - 1)}z`]);
    const ink = [];
    if (lod) for (const d of F.lines) ink.push(['ink', d]);
    if (F.bold) for (const d of F.bold) ink.push(['ink', d]);
    const features = ink.concat(mouth(F, F.react.mouth, face, lod), eyes(F, react ? F.react.eye : 'set', lod, !F.woman));
    // Beard: from the sideburn along the jaw, with room left for the mouth.
    const beard = `M1.4 -2L2.6 ${r(y - 2.4)}L${r(x - w - 1)} ${r(y - 0.6)}L${r(x - w * 0.6)} ${r(y + 3.6 + drop)}L${r(x - 0.4)} ${r(y + 2.2 + drop)}L${r(x + 6)} ${r(y + 1.4 + drop)}L${r(x + 6)} 26L-1.6 26L-1.6 1z`;
    // The underside of it, a value darker, so that it has a chin of its own.
    const beardLow = `M-1.6 ${r(y - 1)}L1.6 2.4L${r(x - w * 0.8)} ${r(y + 4 + drop)}L${r(x - 1.6)} ${r(y + 3.6 + drop)}L${r(x - 0.6)} ${r(y + 4.8 + drop)}L${r(x + 6)} ${r(y + 3 + drop)}L${r(x + 6)} 26L-1.6 26z`;
    const stache = `M${r(x - w * 0.95)} ${r(y + 0.6)}Q${r(x - w * 0.6)} ${r(y - 2.6)} ${r(x + 1)} ${r(y - 2)}L${r(x + 1.2)} ${r(y - 0.7)}Q${r(x - w * 0.5)} ${r(y - 1)} ${r(x - w * 0.95)} ${r(y + 0.6)}z`;
    return (built[id] = { F, skull, shade, features, beard, beardLow, stache });
  }

  function outlined(ctx, list, pal, lod, swap) {
    ctx.lineJoin = 'round';
    ctx.strokeStyle = colour(pal, 'ink');
    for (const q of list) {
      if (!q[2]) continue;
      ctx.lineWidth = (q[2] + (lod ? 0 : 0.4)) * 2;
      ctx.stroke(shape(q[1]));
    }
    paint(ctx, list, pal, 0, swap);
  }

  function generic(ctx, pal, o) {
    const look = o.look || {};
    const face = o.face === 'react' ? 'react' : 'set';
    const lod = o.lod ? 1 : 0;
    const hairName = own(HAIR, look.hair) ? look.hair : own(SAME, look.hair) || 'short';
    const style = HAIR[hairName];
    const P = parts(faceFor(look), face, lod);
    const F = P.F;
    const sx = (F.front - F.back) / 17.6;
    const sy = (F.top + 4) / -9.6;
    // Hair and crest follow the size of the skull, about the hairline.
    const place = (list, sway, ink, crest) => {
      if (!list || !list.length) return;
      ctx.save();
      ctx.translate(F.back + 5.6 * sx, -4);
      ctx.scale(sx, sy);
      ctx.translate(0, 4);
      // What stands up lags behind the run; what hangs swings out behind, about its root.
      if (sway && o.hair && style.hangs) {
        const [hx, hy] = style.hangs;
        ctx.translate(hx, hy);
        ctx.rotate(o.hair * 1.5);
        ctx.translate(-hx, -hy);
      } else if (sway && o.hair) ctx.rotate(-o.hair * 0.4);
      if (crest) paint(ctx, list, pal, ink);
      else outlined(ctx, list, pal, lod);
      ctx.restore();
    };
    ctx.save();
    // A shout throws the head back a little.
    if (face === 'react') {
      ctx.translate(1, 3);
      ctx.rotate(-0.09);
      ctx.translate(-1, -3);
    }
    if (o.layer === 'over') { // only what is on the head: a cap goes over a mask (art/wear.js)
      place(style.over);
      ctx.restore();
      return true;
    }
    if (o.layer !== 'front') place(style.under, true); // behind the trunk, as Oscar's mane
    if (o.layer === 'back') {
      ctx.restore();
      return true;
    }
    if (style.crest) place(DRAWN.pipoca.set.crest, false, DRAWN.pipoca && Comic.Heads.HEADS.pipoca.ink.set[lod], true);
    outlined(ctx, [['skin', P.skull, 0.95]], pal, lod);
    ctx.save();
    ctx.clip(shape(P.skull));
    paint(ctx, P.shade, pal, 0);
    if (/^#[0-9a-f]{6}$/i.test(look.beard || '')) {
      ctx.fillStyle = look.beard;
      ctx.fill(shape(P.beard));
      ctx.save();
      ctx.clip(shape(P.beard));
      ctx.fillStyle = Comic.Heads.dim(look.beard, 0.76);
      ctx.fill(shape(P.beardLow));
      ctx.restore();
    }
    if (style.sides) {
      ctx.fillStyle = colour(pal, style.shaved ? 'shave' : 'hair');
      ctx.fill(shape(style.sides));
    }
    ctx.restore();
    paint(ctx, P.features, pal, 0);
    if (look.beard || look.stache) {
      ctx.fillStyle = look.beard || colour(pal, 'hair');
      ctx.strokeStyle = colour(pal, 'ink');
      ctx.lineWidth = lod ? 0.6 : 0.9;
      ctx.stroke(shape(P.stache));
      ctx.fill(shape(P.stache));
    }
    outlined(ctx, EAR, pal, lod);
    if (lod) paint(ctx, EAR_IN, pal, 0);
    if (style.shine) paint(ctx, style.shine, pal, 0);
    place(style.over);
    if (F.woman) {
      if (style.lock) place([LOCK]);
      outlined(ctx, EARRING, pal, lod);
    }
    ctx.restore();
    return true;
  }

  Comic.Heads.LIST.generic = { faces: ['set', 'react'], top: 32, box: { x: -28, y: -33, w: 50, h: 48 }, hair: Object.keys(HAIR) };
  Comic.Plain = { HAIR, FACES, faceFor, draw: generic };
})();
