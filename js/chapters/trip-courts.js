'use strict';
// Fight Soccer — World Tour, Colombia and Mexico: seven courts, painted once with code,
// and the little that moves behind play. docs/legends/colombia-mexico.md
// Same geometry as js/venues.js: the far line at y 318, the crowd standing at crowdY.
// The brushes are Venezuela's (js/chapters/venezuela-courts.js).
(function () {
  const FS = window.FS;
  const C = (FS.TripCourts = {});
  const { grad, glow, poly, ell, line, box, ridge, heightAt, pitchPath, quad, arc, markings, speckle, vignette, clump, flowers, city, range, clouds, palm, cabin, bulbsOn, still, puff } = FS.VenezuelaCourts.kit;
  const TAU = Math.PI * 2;
  const lerp = FS.lerp;

  C.VENUES = {
    bog: { key: 'bog', name: 'BOGOTÁ', sub: 'La altura', blurb: 'A brick court 2,600 metres up, where the ball flies', surface: 'Thin air: the ball will not slow down', friction: 0.7, bounce: 0.63, grip: 11.8, dust: '#cdd3da', crowdY: 250, wallTop: 250, seed: 12, song: 'bue' },
    med: { key: 'med', name: 'MEDELLÍN', sub: 'La ladera', blurb: 'A hillside of painted houses, escalators and flowers', surface: 'Painted concrete: quick and true', friction: 0.9, bounce: 0.58, grip: 11.8, dust: '#ecd9c0', crowdY: 250, wallTop: 250, seed: 7, song: 'rio' },
    ctg: { key: 'ctg', name: 'CARTAGENA', sub: 'La muralla', blurb: 'On the old sea wall, with the sun going into the water', surface: 'Warm stone: lively bounce', friction: 0.95, bounce: 0.6, grip: 11.4, dust: '#f0cfa0', crowdY: 306, wallTop: 292, seed: 21, song: 'rio' },
    gdl: { key: 'gdl', name: 'GUADALAJARA', sub: 'La plaza', blurb: 'A plaza full of paper flags, and a mariachi who never stops', surface: 'Plaza stone: quick and true', friction: 0.92, bounce: 0.57, grip: 11.6, dust: '#f0d2ac', crowdY: 250, wallTop: 250, seed: 31, song: 'rio' },
    pue: { key: 'pue', name: 'PUEBLA', sub: 'El volcán', blurb: 'Blue tiles, a yellow church, and a volcano having a smoke', surface: 'Glazed tiles: slippery turns', friction: 0.8, bounce: 0.58, grip: 9.5, dust: '#dfe6f2', crowdY: 250, wallTop: 250, seed: 5, song: 'bue' },
    xoc: { key: 'xoc', name: 'XOCHIMILCO', sub: 'La chinampa', blurb: 'A garden island, with painted boats for grandstands', surface: 'Garden grass: soft, a little slow', friction: 1.12, bounce: 0.52, grip: 11, dust: '#b9c98e', crowdY: 306, wallTop: 292, seed: 17, song: 'rio' },
    are: { key: 'are', name: 'MEXICO CITY', sub: 'La arena', blurb: 'The wrestling arena at night. Bring your own mask', surface: 'Sprung canvas: everything bounces', friction: 0.95, bounce: 0.64, grip: 12, dust: '#c9cff0', crowdY: 250, wallTop: 250, seed: 44, song: 'par' },
  };

  // ---------------------------------------------------------------- shared
  // The ground, and a painted court on it. o: out (two tones round it), rim, court (two
  // tones), area, disc, lines, pave (color), art(g): anything else, clipped to the court.
  function ground(g, R, o) {
    const W = FS.PITCH.w;
    const H = FS.PITCH.h;
    box(g, 0, 318, 1280, 402, grad(g, 0, 318, 0, 720, [[0, o.out[0]], [1, o.out[1]]]));
    if (o.pave) {
      g.strokeStyle = o.pave;
      g.lineWidth = 1.4;
      g.beginPath();
      for (let y = 318, d = 12; y < 720; y += d, d *= 1.13) {
        g.moveTo(0, y);
        g.lineTo(1280, y);
      }
      for (let x = -12; x <= 12; x++) {
        g.moveTo(640 + x * 66, 318);
        g.lineTo(640 + x * 150, 720);
      }
      g.stroke();
    }
    speckle(g, R, 700, 0, 320, 1280, 400, ['rgba(255,240,215,0.1)', 'rgba(20,10,20,0.15)'], 3);
    if (o.rim) quad(g, -22, -10, W + 22, H + 12, o.rim);
    pitchPath(g);
    g.fillStyle = grad(g, 0, 318, 0, 650, [[0, o.court[0]], [1, o.court[1]]]);
    g.fill();
    g.save();
    pitchPath(g);
    g.clip();
    if (o.art) o.art(g);
    quad(g, 0, H / 2 - 155, 150, H / 2 + 155, o.area);
    quad(g, W - 150, H / 2 - 155, W, H / 2 + 155, o.area);
    g.beginPath();
    arc(g, W / 2, H / 2, 72, 0, TAU);
    g.fillStyle = o.disc;
    g.fill();
    speckle(g, R, 1100, 80, 318, 1120, 334, ['rgba(255,245,225,0.1)', 'rgba(20,10,20,0.13)'], 2.4);
    g.restore();
    markings(g, o.lines || '#fff6e4', 3.5);
  }
  // A shape lying on the court, in pitch units.
  function flat(g, pts, fill) {
    poly(g, pts.map((p) => FS.project(p[0], p[1], 0)).map((p) => [p.x, p.y]), fill);
  }
  const wheel = (cx, cy, r, n, a0, inner) => {
    const out = [];
    for (let i = 0; i < n * 2; i++) {
      const a = a0 + (i * Math.PI) / n;
      const k = i % 2 ? inner : r;
      out.push([cx + Math.cos(a) * k, cy + Math.sin(a) * k]);
    }
    return out;
  };
  // Words painted on a wall, or lit up.
  function sign(g, s, x, y, size, fill, edge, rot) {
    g.save();
    g.translate(x, y);
    g.rotate(rot || 0);
    g.font = 'italic bold ' + size + 'px "Trebuchet MS", "Segoe UI", Arial, sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.lineJoin = 'round';
    g.strokeStyle = edge;
    g.lineWidth = size * 0.2;
    g.strokeText(s, 0, 0);
    g.fillStyle = fill;
    g.fillText(s, 0, 0);
    g.restore();
  }
  // The wall the crowd stands on, from y 250 down to the far line.
  function wall(g, top, bottom, ledge) {
    box(g, 0, 250, 1280, 68, grad(g, 0, 250, 0, 318, [[0, top], [1, bottom]]));
    box(g, 0, 248, 1280, 7, ledge);
    box(g, 0, 255, 1280, 3, 'rgba(20,8,20,0.35)');
  }
  // Cut paper flags on a string. a, b: its ends
  const PAPEL = ['#ff4f9a', '#ffd23f', '#22b8c9', '#7ac943', '#ff7a2f', '#9a5bd8'];
  function papel(g, a, b, sag, n, s, dim) {
    const at = bulbsOn({ a, b, sag }, n);
    line(g, at, 'rgba(50,24,40,0.75)', 1.4);
    for (let i = 0; i < n; i++) {
      const [x, y] = at[i];
      const w = (at[i + 1][0] - x) * 0.84;
      const h = 21 * s;
      const c = PAPEL[i % PAPEL.length];
      poly(g, [[x, y], [x + w, y + 1], [x + w, y + h], [x + w * 0.83, y + h - 5], [x + w * 0.67, y + h], [x + w * 0.5, y + h - 5], [x + w * 0.33, y + h], [x + w * 0.17, y + h - 5], [x, y + h]], c);
      // what was cut out
      g.fillStyle = 'rgba(40,14,40,0.32)';
      ell(g, x + w / 2, y + h * 0.42, w * 0.16, h * 0.18, 'rgba(40,14,40,0.32)');
      for (const d of [0.2, 0.8]) ell(g, x + w * d, y + h * 0.42, w * 0.07, h * 0.1, 'rgba(40,14,40,0.32)');
      if (dim) poly(g, [[x, y], [x + w, y], [x + w, y + h], [x, y + h]], dim);
    }
  }
  function pot(g, R, x, y, s, clay, cols) {
    ell(g, x, y + 2, 22 * s, 5 * s, 'rgba(20,10,20,0.35)');
    poly(g, [[x - 17 * s, y - 24 * s], [x + 17 * s, y - 24 * s], [x + 12 * s, y], [x - 12 * s, y]], clay);
    box(g, x - 19 * s, y - 28 * s, 38 * s, 6 * s, clay);
    box(g, x - 19 * s, y - 28 * s, 38 * s, 2 * s, 'rgba(255,235,210,0.4)');
    clump(g, R, x, y - 40 * s, 23 * s, 17 * s, '#1f4a34', '#2f7a48', '#7fb050', 26);
    for (let i = 0; i < 16; i++) {
      const a = R() * TAU;
      const d = Math.sqrt(R());
      ell(g, x + Math.cos(a) * 21 * s * d, y - 43 * s + Math.sin(a) * 15 * s * d, 4 * s, 3.4 * s, cols[i % cols.length]);
    }
  }
  function lamp(g, x, foot, h, lit) {
    ell(g, x, foot, 17, 5, 'rgba(20,10,20,0.4)');
    box(g, x - 3, foot - h, 6, h, '#26202e');
    box(g, x - 3, foot - h, 2, h, '#6a5f74');
    if (lit) glow(g, x, foot - h - 9, 78, '255,206,128', 0.6);
    poly(g, [[x - 8, foot - h], [x - 11, foot - h - 19], [x + 11, foot - h - 19], [x + 8, foot - h]], lit ? '#fff0c0' : '#dfe9ee');
    poly(g, [[x - 13, foot - h - 19], [x, foot - h - 28], [x + 13, foot - h - 19]], '#26202e');
  }
  // A dome with a lantern on top. x, y: the middle of its base
  function dome(g, x, y, w, h, c, dark, lit) {
    g.fillStyle = c;
    g.beginPath();
    g.moveTo(x - w / 2, y);
    g.bezierCurveTo(x - w / 2, y - h * 1.15, x + w / 2, y - h * 1.15, x + w / 2, y);
    g.fill();
    g.fillStyle = dark;
    g.beginPath();
    g.moveTo(x + w * 0.14, y);
    g.bezierCurveTo(x + w * 0.2, y - h * 0.7, x + w * 0.1, y - h * 0.85, x, y - h * 0.86);
    g.bezierCurveTo(x + w * 0.42, y - h * 0.8, x + w / 2, y - h * 0.4, x + w / 2, y);
    g.fill();
    for (const k of [-0.24, 0]) line(g, [[x + w * k, y], [x + w * k * 0.4, y - h * 0.82]], lit, 1.5);
    box(g, x - w * 0.07, y - h * 0.86 - 11, w * 0.14, 12, c);
    poly(g, [[x - w * 0.09, y - h * 0.86 - 10], [x, y - h * 0.86 - 20], [x + w * 0.09, y - h * 0.86 - 10]], dark);
    line(g, [[x, y - h * 0.86 - 20], [x, y - h * 0.86 - 29]], dark, 1.8);
  }

  // ---------------------------------------------------------------- Bogotá, under Monserrate
  const FUNI = [[452, 226], [246, 66]]; // the cable car up to the church
  function bogota(g, R) {
    box(g, 0, 0, 1280, 330, grad(g, 0, 0, 0, 240, [[0, '#5f8fbe'], [0.5, '#a3c3da'], [1, '#e6e9e4']]));
    glow(g, 1010, 60, 260, '255,250,226', 0.7);
    clouds(g, R, 640, 58, 660, 34, 46, 0.5);
    clouds(g, R, -40, 36, 340, 26, 22, 0.42);
    // the eastern hills: tall, dark green and very close
    const back = ridge(R, [[0, 118], [150, 96], [300, 132], [640, 104], [820, 76], [980, 104], [1130, 84], [1280, 112]], 16);
    poly(g, back.concat([[1280, 270], [0, 270]]), '#5c7f80');
    const crest = ridge(R, [[0, 150], [80, 120], [150, 84], [200, 64], [246, 56], [300, 74], [380, 108], [500, 126], [620, 142], [760, 132], [880, 118], [980, 96], [1040, 88], [1110, 112], [1190, 140], [1280, 128]], 11);
    const body = crest.concat([[1280, 270], [0, 270]]);
    poly(g, body, grad(g, 0, 50, 0, 240, [[0, '#2f5748'], [1, '#4d7a55']]));
    g.save();
    poly(g, body);
    g.clip();
    for (let i = 0; i < 1500; i++) {
      const x = R() * 1280;
      const y = heightAt(crest, x) + 4 + R() * R() * 170;
      ell(g, x, y, 3 + R() * 6, 2 + R() * 3.4, R() < 0.55 ? 'rgba(16,44,36,0.34)' : 'rgba(150,186,110,0.2)');
    }
    for (let i = 0; i < 16; i++) {
      const x = 30 + i * 82 + R() * 30;
      const y = heightAt(crest, x);
      line(g, [[x, y + 6], [x + 14 + R() * 26, y + 74], [x + 30 + R() * 40, y + 160]], 'rgba(12,36,32,0.24)', 9 + R() * 12);
    }
    g.restore();
    line(g, crest, 'rgba(236,244,214,0.4)', 1.4);
    // mist caught halfway up
    clouds(g, R, 40, 172, 420, 16, 24, 0.3);
    clouds(g, R, 830, 164, 460, 16, 26, 0.32);
    // the white church on the top, and the cable up to it
    g.save();
    g.translate(-224, 4);
    box(g, 440, 43, 60, 17, '#f4f1e8');
    box(g, 440, 43, 60, 3, '#ffffff');
    box(g, 484, 43, 16, 17, 'rgba(90,110,130,0.3)');
    box(g, 452, 22, 13, 24, '#fbf8f0');
    poly(g, [[450, 23], [458.5, 12], [467, 23]], '#b9563f');
    line(g, [[458.5, 12], [458.5, 5]], '#5b4a44', 1.6);
    for (const x of [445, 472, 481, 490]) box(g, x, 50, 4, 7, '#53626e');
    g.restore();
    line(g, FUNI, 'rgba(30,34,40,0.7)', 1.4);
    // the statue on the other hill
    g.save();
    g.translate(110, 2);
    box(g, 926, 70, 7, 17, '#f4f1e8');
    line(g, [[918, 74], [941, 74]], '#f4f1e8', 3);
    ell(g, 929.5, 67, 3, 3.4, '#f4f1e8');
    g.restore();
    // the city: brick, brick and more brick
    city(g, R, false, { base: 236, lo: 12, hi: 40, w: 20, walls: ['#b98a72', '#c9a089', '#a47561'], lit: 0.1, tall: [[560, 60], [592, 84], [796, 70], [1090, 62], [1116, 46]] });
    city(g, R, false, { base: 262, lo: 22, hi: 46, w: 42, walls: ['#a9523a', '#b8603f', '#96452f', '#c07a56'], lit: 0.12, roofs: true });
    // a eucalyptus at each end
    for (const [x, s] of [[34, 1], [1250, 0.9]]) {
      line(g, [[x, 320], [x + 4, 210], [x - 3, 120]], '#8d8577', 12 * s);
      line(g, [[x - 2, 320], [x + 2, 210], [x - 5, 120]], '#d3cbb8', 4 * s);
      for (const q of [[-20, 84, 44, 30], [18, 104, 40, 26], [-4, 58, 38, 28], [-30, 138, 32, 20], [26, 156, 28, 18]]) clump(g, R, x + q[0], q[1], q[2], q[3], '#2d5347', '#4b7a62', '#a5bf90', 40);
    }
    wall(g, '#a9573c', '#7f3b2c', '#d8c4ac');
    for (let y = 262, k = 0; y < 318; y += 8, k++) {
      line(g, [[0, y], [1280, y]], 'rgba(255,220,190,0.2)', 1);
      for (let x = (k % 2) * 11; x < 1280; x += 22) line(g, [[x, y], [x, y + 8]], 'rgba(255,220,190,0.17)', 1);
    }
    // the mural: gold suns and frogs, and how high up you are
    for (const x of [210, 420, 860, 1070]) {
      ell(g, x, 287, 23, 23, '#1f4f5c');
      poly(g, wheel(x, 287, 20, 12, 0, 13), '#f2b92e');
      ell(g, x, 287, 9, 9, '#1f4f5c');
      ell(g, x, 287, 5, 5, '#ffe08a');
    }
    box(g, 486, 264, 308, 47, '#1f4f5c');
    sign(g, '2.600 METROS', 640, 288, 34, '#ffe08a', '#12303a');
    ground(g, R, {
      out: ['#a9aeb0', '#6f7880'], pave: 'rgba(40,50,60,0.2)', rim: '#8a3f2c', court: ['#2f7f86', '#24666f'], area: '#d9743a', disc: 'rgba(242,185,46,0.55)',
      art(q) {
        flat(q, wheel(FS.PITCH.w / 2, FS.PITCH.h / 2, 215, 16, 0, 150), 'rgba(255,214,120,0.13)');
      },
    });
    // a coffee cart, because it is cold up here
    ell(g, 36, 466, 36, 8, 'rgba(20,20,30,0.35)');
    box(g, 6, 420, 60, 36, '#c23b34');
    box(g, 6, 420, 60, 5, '#f2dcc0');
    for (const x of [18, 54]) {
      ell(g, x, 460, 8, 8, '#26222a');
      ell(g, x, 460, 3, 3, '#cfc6ba');
    }
    box(g, 14, 400, 12, 20, '#b9c4cc');
    box(g, 32, 396, 14, 24, '#d6dee4');
    line(g, [[8, 420], [8, 372]], '#3a333c', 3);
    line(g, [[64, 420], [64, 372]], '#3a333c', 3);
    for (let i = 0; i < 6; i++) poly(g, [[-2 + i * 12, 376], [10 + i * 12, 376], [10 + i * 12, 386], [4 + i * 12, 391], [-2 + i * 12, 386]], i % 2 ? '#fff4e0' : '#c23b34');
    box(g, -2, 368, 72, 9, '#9a2c28');
    pot(g, R, 1242, 470, 1, '#a9573c', ['#f7f3ff', '#ffd23f', '#e0569a']);
    pot(g, R, 1246, 610, 1.15, '#a9573c', ['#ff8a5c', '#ffd23f']);
    vignette(g, 0.32);
  }

  // ---------------------------------------------------------------- Medellín, the hillside
  const WIRE = [[-10, 122], [300, 78], [700, 104], [1010, 46], [1290, 20]];
  const STAIRS = [[1010, 238], [1094, 186], [1022, 140], [1106, 92]];
  const HOUSE = ['#f0573f', '#ffb52e', '#2aa6b8', '#f7e0b0', '#7ac04a', '#e4588f', '#5b6fd0', '#ff8a4a', '#fff3da'];
  function medellin(g, R) {
    box(g, 0, 0, 1280, 330, grad(g, 0, 0, 0, 230, [[0, '#2d8fd0'], [0.55, '#83c8e8'], [1, '#ffe9c4']]));
    glow(g, 640, 60, 330, '255,244,206', 0.65);
    clouds(g, R, 380, 48, 420, 24, 30, 0.6);
    // the other side of the valley, far off
    const far = ridge(R, [[0, 130], [260, 150], [440, 128], [620, 156], [800, 130], [1000, 150], [1280, 120]], 14);
    poly(g, far.concat([[1280, 270], [0, 270]]), '#7fae9f');
    const mid = ridge(R, [[0, 150], [320, 176], [520, 160], [700, 182], [900, 164], [1280, 168]], 12);
    poly(g, mid.concat([[1280, 270], [0, 270]]), '#5f9a78');
    city(g, R, false, { base: 240, lo: 16, hi: 56, w: 20, walls: ['#c9876a', '#dfa884', '#b97058', '#ead2b4'], lit: 0.08, tall: [[560, 66], [592, 90], [640, 74], [706, 58]] });
    // the two hillsides, houses all the way up
    const slope = (x0, x1, y0, y1) => {
      const up = ridge(R, [[x0, y0], [lerp(x0, x1, 0.35), lerp(y0, y1, 0.2)], [lerp(x0, x1, 0.7), lerp(y0, y1, 0.62)], [x1, y1]], 10);
      const sorted = up.slice().sort((a, b) => a[0] - b[0]);
      poly(g, up.concat([[x1, 270], [x0, 270]]), '#3f7f4e');
      for (let row = 0; row < 11; row++) {
        for (let i = 0; i < 15; i++) {
          const x = lerp(x0, x1, (i + R() * 0.8) / 15);
          const y = heightAt(sorted, x) + 16 + row * 17 + R() * 6;
          if (y > 256) continue;
          const w = 25 + R() * 13;
          const h = 17 + R() * 11;
          const c = HOUSE[Math.floor(R() * HOUSE.length)];
          box(g, x, y - h, w, h, c);
          box(g, x + w * 0.74, y - h, w * 0.26, h, 'rgba(60,20,60,0.24)');
          poly(g, [[x - 2, y - h], [x + w + 2, y - h], [x + w - 1, y - h - 5], [x + 2, y - h - 5]], R() < 0.6 ? '#a8452f' : '#d9d4cc');
          for (let k = 0; k < 2; k++) box(g, x + 5 + k * w * 0.45, y - h + 6, 5, 6, R() < 0.2 ? '#ffe9a0' : 'rgba(40,30,60,0.6)');
          if (R() < 0.2) ell(g, x - 3, y - 5, 8, 8, R() < 0.5 ? '#2f7a48' : '#4f9a4c');
        }
      }
    };
    slope(-20, 420, 62, 236);
    slope(1300, 850, 40, 236);
    // the orange-roofed escalators
    for (let i = 1; i < STAIRS.length; i++) {
      const [a, b] = [STAIRS[i - 1], STAIRS[i]];
      line(g, [a, b], '#4a4854', 13);
      line(g, [a, b], '#c9ccd2', 7);
      line(g, [[a[0], a[1] - 17], [b[0], b[1] - 17]], '#c9510f', 11);
      line(g, [[a[0], a[1] - 19], [b[0], b[1] - 19]], '#ff8a2a', 7);
      for (let k = 0; k <= 5; k++) {
        const x = lerp(a[0], b[0], k / 5);
        const y = lerp(a[1], b[1], k / 5);
        line(g, [[x, y - 2], [x, y - 14]], '#4a4854', 1.6);
      }
    }
    // the cable, and its posts
    for (const x of [300, 1010]) {
      const y = heightAt(WIRE, x);
      line(g, [[x, 250], [x, y - 4]], '#8f98a4', 7);
      line(g, [[x - 2, 250], [x - 2, y - 4]], '#dbe1e6', 2.4);
      box(g, x - 19, y - 6, 38, 5, '#6b7480');
    }
    line(g, WIRE, '#4b5460', 2);
    wall(g, '#ffce7a', '#ee9a5a', '#fff0d4');
    // the mural, end to end: big leaves, petals and a toucan
    for (let i = 0; i < 27; i++) {
      const x = 20 + i * 49 + R() * 12;
      const c = ['#1f8f7a', '#2ab07a', '#17708a', '#7ac04a'][i % 4];
      poly(g, [[x - 14, 318], [x - 20, 288], [x, 263 + R() * 8], [x + 18, 290], [x + 12, 318]], c);
      line(g, [[x, 318], [x, 272]], 'rgba(255,255,230,0.5)', 1.8);
    }
    for (const [x, c] of [[88, '#ff4f7a'], [262, '#ffffff'], [404, '#8b4fd0'], [850, '#ff4f7a'], [1010, '#ffffff'], [1196, '#8b4fd0']]) {
      for (let k = 0; k < 7; k++) ell(g, x + Math.cos((k * TAU) / 7) * 12, 287 + Math.sin((k * TAU) / 7) * 12, 10, 6.5, c, (k * TAU) / 7);
      ell(g, x, 287, 6.5, 6.5, '#ffd23f');
    }
    box(g, 494, 262, 292, 50, '#17465e');
    sign(g, 'LA LADERA', 640, 288, 40, '#ffd23f', '#e0356f', -0.015);
    ground(g, R, {
      out: ['#c9a48a', '#8c6a70'], pave: 'rgba(80,40,50,0.2)', rim: '#ffb52e', court: ['#2f69c4', '#2553a4'], area: '#e4457f', disc: '#ffc02e',
      art(q) {
        const H = FS.PITCH.h;
        const W = FS.PITCH.w;
        // one big flower, painted by the whole street
        for (let k = 0; k < 10; k++) {
          const a = (k * TAU) / 10;
          const c = Math.cos(a);
          const s = Math.sin(a);
          flat(q, [[W / 2 + c * 60, H / 2 + s * 60], [W / 2 + c * 190 - s * 48, H / 2 + s * 190 + c * 48], [W / 2 + c * 270, H / 2 + s * 270], [W / 2 + c * 190 + s * 48, H / 2 + s * 190 - c * 48]], k % 2 ? 'rgba(64,196,190,0.42)' : 'rgba(120,150,240,0.4)');
        }
      },
    });
    const petals = ['#ff4f7a', '#ffd23f', '#ffffff', '#c46be0', '#ff8a3a'];
    for (const [x, y, s] of [[34, 420, 0.9], [30, 520, 1.05], [28, 640, 1.25], [1246, 420, 0.9], [1250, 520, 1.05], [1252, 640, 1.25]]) pot(g, R, x, y, s, '#c4603c', petals);
    vignette(g, 0.28);
  }

  // ---------------------------------------------------------------- Cartagena, the old wall
  const SEA = 196;
  const LAMPS = [96, 1184];
  function cartagena(g, R) {
    box(g, 0, 0, 1280, 330, grad(g, 0, 0, 0, SEA, [[0, '#3a2a6e'], [0.35, '#a0467e'], [0.7, '#f4785a'], [1, '#ffd07a']]));
    glow(g, 700, 176, 420, '255,214,120', 0.85);
    ell(g, 700, 172, 40, 40, '#fff2c0');
    for (const c of [[420, 60, 180, 7], [900, 44, 210, 8], [640, 104, 150, 6], [1010, 118, 120, 5], [330, 128, 130, 5]]) {
      ell(g, c[0], c[1], c[2], c[3], 'rgba(120,48,110,0.5)');
      ell(g, c[0] + 10, c[1] + c[3] * 0.6, c[2] * 0.8, c[3] * 0.45, 'rgba(255,196,130,0.8)');
    }
    // the sea, with the sun lying on it
    box(g, 0, SEA, 1280, 110, grad(g, 0, SEA, 0, 300, [[0, '#f09a6a'], [0.25, '#a8607c'], [1, '#2f4272']]));
    for (let i = 0; i < 260; i++) {
      const y = SEA + 2 + R() * R() * 92;
      const x = R() * 1280;
      line(g, [[x, y], [x + 8 + R() * 34, y]], R() < 0.55 ? 'rgba(255,206,150,0.3)' : 'rgba(30,24,70,0.28)', 1.2);
    }
    for (let i = 0; i < 70; i++) {
      const k = R();
      const w = 10 + k * 60;
      line(g, [[700 - w * R(), SEA + 2 + k * 84], [700 + w * R(), SEA + 2 + k * 84]], 'rgba(255,240,186,0.65)', 1.8);
    }
    // a sailing boat a long way out
    poly(g, [[884, 198], [922, 198], [916, 206], [890, 206]], '#3a2050');
    poly(g, [[902, 196], [902, 164], [922, 194]], '#ffe9cc');
    poly(g, [[899, 196], [899, 170], [886, 194]], '#f6c9a8');
    // the old town on the left, the clock tower in it
    const house = (x, w, top, c, trim) => {
      box(g, x, top, w, 306 - top, c);
      box(g, x + w * 0.82, top, w * 0.18, 306 - top, 'rgba(70,16,60,0.25)');
      poly(g, [[x - 5, top], [x + w + 5, top], [x + w - 2, top - 13], [x + 2, top - 13]], '#a8492f');
      for (let i = 0; i < w; i += 7) line(g, [[x + i, top - 12], [x + i - 1, top]], 'rgba(255,190,140,0.35)', 1.2);
      const n = Math.max(1, Math.round(w / 58));
      for (let i = 0; i < n; i++) {
        const cx = x + (w * (i + 0.5)) / n;
        // a tall door upstairs, and its wooden balcony
        box(g, cx - 10, top + 16, 20, 38, '#3a2038');
        box(g, cx - 8, top + 18, 16, 36, i % 2 ? '#ffd98a' : '#6a3a4a');
        line(g, [[cx, top + 18], [cx, top + 54]], '#3a2038', 1.6);
        poly(g, [[cx - 26, top + 13], [cx + 26, top + 13], [cx + 21, top + 6], [cx - 21, top + 6]], trim);
        box(g, cx - 25, top + 53, 50, 5, trim);
        for (let k = -23; k <= 23; k += 5.7) line(g, [[cx + k, top + 38], [cx + k, top + 54]], trim, 1.8);
        box(g, cx - 25, top + 36, 50, 3, trim);
        flowers(g, R, cx - 6 + R() * 12, top + 56, 23, 9, false, 13);
      }
    };
    house(-14, 74, 132, '#f3b23a', '#6b3a22');
    house(60, 96, 156, '#e4664c', '#f6e2c0');
    house(160, 80, 142, '#3f9fb0', '#5a2f22');
    // the clock tower
    box(g, 262, 122, 52, 184, '#f2b84a');
    box(g, 302, 122, 12, 184, 'rgba(90,30,50,0.25)');
    box(g, 256, 118, 64, 6, '#fff0d0');
    box(g, 268, 82, 40, 37, '#f6c662');
    box(g, 299, 82, 9, 37, 'rgba(90,30,50,0.25)');
    box(g, 263, 79, 50, 5, '#fff0d0');
    poly(g, [[270, 79], [288, 40], [306, 79]], '#c4542f');
    line(g, [[288, 40], [288, 28]], '#4a2030', 2);
    ell(g, 288, 101, 12, 12, '#fffbe8');
    line(g, [[288, 101], [288, 93]], '#3a2038', 2);
    line(g, [[288, 101], [294, 104]], '#3a2038', 2);
    for (const y of [140, 172]) {
      box(g, 280, y, 16, 20, '#6a3040');
      ell(g, 288, y, 8, 7, '#6a3040');
    }
    // more old town on the right, and its dome
    house(1042, 90, 160, '#f7e3bc', '#2f6a6a');
    dome(g, 1100, 148, 74, 66, '#e88a4a', 'rgba(110,30,60,0.4)', 'rgba(255,236,190,0.6)');
    house(1132, 78, 146, '#d95a80', '#fff0d8');
    house(1210, 90, 134, '#f3b23a', '#6b3a22');
    // the wall itself, with its gaps, and a sentry box over the water
    box(g, 0, 286, 1280, 34, grad(g, 0, 286, 0, 320, [[0, '#c98a68'], [1, '#8a5458']]));
    for (let x = 322; x < 1040; x += 58) {
      box(g, x, 268, 38, 20, '#c08060');
      box(g, x, 268, 38, 3, '#ffcf98');
      box(g, x + 32, 268, 6, 20, 'rgba(70,20,50,0.3)');
    }
    box(g, 0, 286, 1280, 3, '#f0b484');
    for (let i = 0; i < 190; i++) box(g, R() * 1280, 291 + R() * 24, 8 + R() * 18, 1.3, 'rgba(80,30,50,0.24)');
    box(g, 446, 214, 44, 74, '#cf9470');
    box(g, 478, 214, 12, 74, 'rgba(70,20,50,0.3)');
    box(g, 441, 210, 54, 6, '#f0b484');
    dome(g, 468, 211, 50, 34, '#d99c74', 'rgba(90,30,60,0.35)', 'rgba(255,220,170,0.5)');
    box(g, 460, 234, 9, 24, '#4a2440');
    palm(g, R, 398, 300, 146, 24, 0.9);
    palm(g, R, 1010, 302, 128, -16, 1);
    ground(g, R, {
      out: ['#b9826a', '#6b4560'], pave: 'rgba(70,24,50,0.26)', rim: '#8a4a50', court: ['#dfa877', '#bd8064'], area: '#1f8a94', disc: 'rgba(255,214,92,0.6)',
      art(q) {
        const W = FS.PITCH.w;
        const H = FS.PITCH.h;
        // stone by stone, and a compass in the middle
        for (let i = 0; i < 25; i++) for (let j = 0; j < 12; j++) if ((i * 7 + j * 5) % 3 === 0) quad(q, (i * W) / 25, (j * H) / 12, ((i + 1) * W) / 25, ((j + 1) * H) / 12, 'rgba(255,236,200,0.1)');
        flat(q, wheel(W / 2, H / 2, 200, 4, 0, 60), 'rgba(31,138,148,0.38)');
        flat(q, wheel(W / 2, H / 2, 150, 4, Math.PI / 4, 55), 'rgba(196,70,72,0.32)');
        glow(q, 690, 320, 520, '255,226,150', 0.4, 0.4);
      },
    });
    for (const x of LAMPS) lamp(g, x - (x < 640 ? 62 : -62), 420, 150, true);
    // an accordion left on a stool, and a cart of fruit
    ell(g, 38, 590, 30, 7, 'rgba(30,8,30,0.4)');
    box(g, 22, 556, 34, 5, '#6b4030');
    for (const x of [25, 49]) box(g, x, 560, 4, 30, '#4a2a26');
    box(g, 16, 530, 12, 26, '#c8202f');
    for (let i = 0; i < 6; i++) box(g, 28 + i * 4, 531 + (i % 2), 3, 24, i % 2 ? '#2a1a2a' : '#f4e6d0');
    box(g, 52, 530, 12, 26, '#c8202f');
    for (let i = 0; i < 4; i++) ell(g, 58, 535 + i * 5.5, 1.8, 1.8, '#fff');
    ell(g, 1238, 594, 40, 8, 'rgba(30,8,30,0.4)');
    box(g, 1206, 556, 66, 28, '#2f8f8a');
    box(g, 1206, 556, 66, 4, '#aee6d8');
    for (const [x, y, c] of [[1216, 548, '#ffb52e'], [1232, 545, '#e84a3a'], [1249, 548, '#7ac04a'], [1264, 549, '#ffb52e'], [1240, 538, '#ffd23f']]) ell(g, x, y, 10, 9, c);
    vignette(g, 0.38);
  }

  // ---------------------------------------------------------------- Guadalajara, the plaza
  function guadalajara(g, R) {
    box(g, 0, 0, 1280, 330, grad(g, 0, 0, 0, 240, [[0, '#3f86cc'], [0.5, '#a6cfe4'], [1, '#ffe2b0']]));
    glow(g, 210, 70, 330, '255,240,190', 0.75);
    clouds(g, R, 700, 60, 520, 22, 28, 0.55);
    // hills striped with blue agave
    const hill = ridge(R, [[0, 188], [200, 164], [420, 190], [700, 172], [960, 156], [1280, 184]], 9);
    poly(g, hill.concat([[1280, 270], [0, 270]]), '#b98a5c');
    g.save();
    poly(g, hill.concat([[1280, 270], [0, 270]]));
    g.clip();
    for (let r = 0; r < 9; r++) for (let x = (r % 2) * 9; x < 1280; x += 18) {
      const y = heightAt(hill, Math.min(1279, x)) + 7 + r * 9;
      for (const a of [-2.3, -1.85, -1.57, -1.3, -0.85]) line(g, [[x, y], [x + Math.cos(a) * 7, y + Math.sin(a) * 7]], r < 3 ? '#6f9aa0' : '#4f8590', 1.6);
    }
    g.restore();
    // arcades on both sides of the square
    const arcade = (x, w, top, c) => {
      box(g, x, top, w, 252 - top, c);
      box(g, x - 3, top - 5, w + 6, 6, '#fff0d4');
      box(g, x, top + 32, w, 4, 'rgba(255,240,212,0.8)');
      const n = Math.floor(w / 36);
      for (let i = 0; i < n; i++) {
        const cx = x + (w * (i + 0.5)) / n;
        box(g, cx - 6, top + 10, 12, 17, '#5a3340');
        box(g, cx - 8, top + 27, 16, 3, '#fff0d4');
        ell(g, cx, top + 56, 12, 12, '#5a3340');
        box(g, cx - 12, top + 56, 24, 200 - top, '#5a3340');
      }
    };
    arcade(-10, 330, 146, '#e58a5a');
    arcade(960, 340, 146, '#e9a24a');
    // the cathedral: two yellow spires you can see from anywhere
    g.save();
    g.translate(640, 252);
    g.scale(0.72, 0.72);
    g.translate(-640, -252);
    box(g, 520, 140, 240, 112, '#f2dcae');
    box(g, 700, 140, 60, 112, 'rgba(120,70,60,0.18)');
    poly(g, [[560, 140], [640, 96], [720, 140]], '#e8cc96');
    line(g, [[560, 140], [640, 96], [720, 140]], '#fff6de', 3);
    dome(g, 820, 160, 92, 74, '#f0b83a', 'rgba(130,60,30,0.35)', 'rgba(255,248,210,0.75)');
    box(g, 772, 160, 96, 92, '#ecd2a0');
    ell(g, 640, 160, 15, 15, '#7a4a56');
    poly(g, wheel(640, 160, 14, 8, 0, 7), '#ffd98a');
    for (const x of [600, 640, 680]) {
      ell(g, x, 200, 13, 13, '#5f3a3e');
      box(g, x - 13, 200, 26, 52, '#5f3a3e');
    }
    for (const x of [508, 772]) {
      box(g, x - 25, 84, 50, 168, '#f6e4bc');
      box(g, x + 11, 84, 14, 168, 'rgba(120,70,60,0.22)');
      for (const y of [82, 124, 168]) box(g, x - 28, y, 56, 5, '#fffaea');
      for (const y of [106, 148]) {
        ell(g, x, y - 5, 8, 8, '#6a4550');
        box(g, x - 8, y - 5, 16, 18, '#6a4550');
        ell(g, x, y + 3, 5, 6, '#e0a83a');
      }
      poly(g, [[x - 25, 83], [x, 8], [x + 25, 83]], '#f4bc30');
      poly(g, [[x + 5, 83], [x, 8], [x + 25, 83]], '#d8932a');
      for (let k = 1; k < 6; k++) line(g, [[x - 25 + k * 4.1, 83 - k * 12.5], [x + 25 - k * 4.1, 83 - k * 12.5]], k % 2 ? '#3f7fae' : '#fff2c0', 2.4);
      line(g, [[x, 10], [x, 0]], '#6a4a3a', 2);
    }
    g.restore();
    // round trees, clipped like the ones in every plaza
    for (const x of [356, 440, 850, 920]) {
      line(g, [[x, 252], [x, 214]], '#5a3a30', 7);
      clump(g, R, x, 200, 32, 25, '#1f4f35', '#2f7a45', '#8ab84f', 60);
    }
    papel(g, [-10, 70], [470, 96], 20, 17, 1.2);
    papel(g, [800, 96], [1290, 66], 20, 17, 1.2);
    papel(g, [-10, 120], [500, 150], 22, 19, 1);
    papel(g, [780, 150], [1290, 116], 22, 19, 1);
    wall(g, '#e8597a', '#b93a62', '#ffe0a8');
    for (let i = 0; i < 33; i++) {
      const x = 20 + i * 39;
      if (x > 470 && x < 810) continue;
      poly(g, wheel(x, 288, 15, 8, 0, 8), PAPEL[(i * 5 + 1) % 6]);
      ell(g, x, 288, 4.5, 4.5, '#fff4d8');
    }
    sign(g, '¡AY, JALISCO!', 640, 288, 38, '#ffe9a0', '#6b1c40');
    ground(g, R, {
      out: ['#d3a27e', '#94656a'], pave: 'rgba(90,40,40,0.24)', rim: '#7a2c4a', court: ['#d9663f', '#b84c38'], area: '#1f8a8a', disc: '#ffc438',
      art(q) {
        const W = FS.PITCH.w;
        const H = FS.PITCH.h;
        for (let k = 0; k < 3; k++) flat(q, wheel(W / 2, H / 2, 240 - k * 55, 12, k * 0.13, 200 - k * 55), ['rgba(255,196,56,0.22)', 'rgba(140,30,70,0.3)', 'rgba(255,170,90,0.3)'][k]);
      },
    });
    // agaves in the corners, and a sombrero somebody left behind
    for (const [x, y, s] of [[32, 440, 1], [30, 640, 1.3], [1250, 440, 1], [1250, 640, 1.3]]) {
      ell(g, x, y + 2, 36 * s, 7 * s, 'rgba(50,14,30,0.35)');
      for (let i = 0; i < 13; i++) {
        const a = -Math.PI + 0.12 + (i / 12) * (Math.PI - 0.24);
        const l = (36 + (i % 2) * 9) * s;
        const nx = -Math.sin(a) * 4.6 * s;
        const ny = Math.cos(a) * 4.6 * s;
        poly(g, [[x + nx, y + ny], [x + Math.cos(a) * l, y + Math.sin(a) * l], [x - nx, y - ny]], i % 2 ? '#4f8f98' : '#79b3b4');
      }
    }
    ell(g, 1240, 541, 40, 9, 'rgba(50,14,30,0.35)');
    ell(g, 1240, 536, 38, 9, '#2a2430');
    ell(g, 1240, 534, 38, 8, '#3f3648');
    poly(g, [[1224, 534], [1230, 508], [1250, 508], [1256, 534]], '#2a2430');
    line(g, [[1224, 530], [1256, 530]], '#ffd23f', 3);
    vignette(g, 0.3);
  }

  // ---------------------------------------------------------------- Puebla, the volcano
  const CRATER = [1046, 58];
  // One talavera tile, blue on white.
  function talavera(g, x, y, s, k) {
    box(g, x, y, s, s, '#f6f4ea');
    box(g, x, y, s, 1.4, '#c9d4e4');
    box(g, x, y, 1.4, s, '#c9d4e4');
    const c = x + s / 2;
    const d = y + s / 2;
    if (k % 2) {
      poly(g, wheel(c, d, s * 0.42, 4, Math.PI / 4, s * 0.14), '#2450a4');
      ell(g, c, d, s * 0.12, s * 0.12, '#f2b52e');
    } else {
      for (let i = 0; i < 4; i++) ell(g, c + Math.cos(i * 1.571) * s * 0.22, d + Math.sin(i * 1.571) * s * 0.22, s * 0.18, s * 0.1, '#3b74c8', i * 1.571);
      ell(g, c, d, s * 0.1, s * 0.1, '#d9542f');
    }
    for (const [a, b] of [[0, 0], [s, 0], [0, s], [s, s]]) ell(g, x + a, y + b, s * 0.09, s * 0.09, '#2450a4');
  }
  function puebla(g, R) {
    box(g, 0, 0, 1280, 330, grad(g, 0, 0, 0, 240, [[0, '#4a5aa8'], [0.4, '#a88fc4'], [0.75, '#f7b7a0'], [1, '#ffe3b4']]));
    glow(g, 330, 190, 420, '255,226,160', 0.6);
    for (const c of [[180, 60, 190, 7], [470, 92, 150, 6], [1140, 120, 160, 6]]) {
      ell(g, c[0], c[1], c[2], c[3], 'rgba(130,96,160,0.45)');
      ell(g, c[0], c[1] + 4, c[2] * 0.85, c[3] * 0.5, 'rgba(255,214,190,0.8)');
    }
    // the sleeping one, then the one that smokes
    const wife = ridge(R, [[380, 230], [470, 168], [520, 146], [566, 152], [600, 132], [650, 142], [700, 166], [780, 230]], 9);
    poly(g, wife, '#8d86b4');
    poly(g, [[470, 168], [520, 146], [566, 152], [600, 132], [650, 142], [700, 166], [660, 164], [630, 156], [596, 158], [560, 168], [520, 162]], '#f6ecf4');
    const [cx, cy] = CRATER;
    const cone = [[cx - 330, 250], [cx - 190, 172], [cx - 90, 96], [cx - 34, cy + 6], [cx - 18, cy], [cx + 20, cy + 2], [cx + 38, cy + 10], [cx + 100, 98], [cx + 210, 176], [cx + 360, 250]];
    poly(g, cone, grad(g, 0, cy, 0, 250, [[0, '#6b6496'], [1, '#8f7f9a']]));
    poly(g, [[cx + 4, cy + 2], [cx + 38, cy + 10], [cx + 100, 98], [cx + 210, 176], [cx + 360, 250], [cx + 70, 250]], 'rgba(48,34,88,0.34)');
    const snow = [[cx - 34, cy + 6], [cx - 18, cy], [cx + 20, cy + 2], [cx + 38, cy + 10]];
    for (let i = 0; i <= 10; i++) snow.push([cx + 88 - i * 17, 86 + (i % 2 ? 24 : 0) + R() * 9]);
    poly(g, snow, '#fbf6fb');
    poly(g, [[cx + 6, cy + 2], [cx + 38, cy + 10], [cx + 86, 88], [cx + 60, 104], [cx + 34, 86]], 'rgba(130,120,180,0.45)');
    // what it is smoking (the rest of it moves: see live)
    for (let i = 0; i < 15; i++) ell(g, cx + 8 + i * 9 + R() * 12, cy - 6 - i * 1.6 + (R() - 0.5) * 12, 10 + i * 2, 7 + i * 1.1, 'rgba(236,224,236,' + (0.5 - i * 0.026).toFixed(2) + ')');
    // hills, and the yellow church on top of the greenest
    const hills = ridge(R, [[0, 206], [160, 196], [330, 214], [560, 206], [800, 216], [1060, 200], [1280, 210]], 8);
    poly(g, hills.concat([[1280, 270], [0, 270]]), '#7a8f6a');
    poly(g, [[70, 256], [130, 206], [190, 160], [236, 148], [330, 148], [376, 162], [440, 210], [510, 256]], '#4f7f4f');
    for (const y of [172, 196, 220]) line(g, [[190 - (y - 160) * 1.35, y], [372 + (y - 160) * 1.6, y]], 'rgba(30,64,44,0.35)', 3);
    for (let i = 0; i < 120; i++) ell(g, 130 + R() * 330, 166 + R() * 84, 4 + R() * 5, 3 + R() * 3, R() < 0.5 ? 'rgba(28,70,44,0.45)' : 'rgba(150,180,90,0.3)');
    box(g, 244, 112, 78, 38, '#f7bf3a');
    box(g, 300, 112, 22, 38, 'rgba(130,60,40,0.25)');
    box(g, 240, 109, 86, 4, '#fff4d8');
    for (const x of [250, 316]) {
      box(g, x - 9, 86, 18, 64, '#fbcf58');
      box(g, x + 4, 86, 5, 64, 'rgba(130,60,40,0.25)');
      dome(g, x, 87, 20, 17, '#f4efe2', 'rgba(90,90,140,0.3)', 'rgba(255,255,255,0.6)');
      box(g, x - 3, 94, 6, 10, '#6a4050');
    }
    dome(g, 283, 111, 40, 30, '#3b74c8', 'rgba(20,20,80,0.35)', 'rgba(255,255,255,0.5)');
    ell(g, 283, 134, 7, 7, '#6a3a3e');
    box(g, 276, 134, 14, 16, '#6a3a3e');
    // the city, roof after roof, a tiled dome here and there
    city(g, R, false, { base: 252, lo: 14, hi: 34, w: 36, walls: ['#d9694a', '#e8b25a', '#4a80c0', '#f2e2c8', '#c4507a'], lit: 0.14, roofs: true });
    for (const [x, c] of [[610, '#3b74c8'], [800, '#f0b83a']]) dome(g, x, 226, 56, 44, c, 'rgba(30,20,70,0.3)', 'rgba(255,255,255,0.55)');
    papel(g, [-10, 128], [130, 142], 9, 6, 1);
    // a wall of talavera
    box(g, 0, 250, 1280, 68, '#2450a4');
    for (let r = 0; r < 2; r++) for (let i = 0; i < 48; i++) talavera(g, i * 27 - 4, 259 + r * 27, 27, i + r);
    box(g, 0, 248, 1280, 9, '#f2b52e');
    box(g, 0, 248, 1280, 2.5, '#ffe49a');
    box(g, 0, 312, 1280, 7, '#1c3a7c');
    box(g, 486, 262, 308, 46, '#1c3a7c');
    sign(g, 'EL VOLCÁN', 640, 286, 38, '#ffe49a', '#0f2252');
    ground(g, R, {
      out: ['#b9705a', '#7a4658'], pave: 'rgba(70,24,44,0.26)', rim: '#f2b52e', court: ['#3a70c0', '#2a559e'], area: '#d9542f', disc: 'rgba(255,236,190,0.75)',
      art(q) {
        const W = FS.PITCH.w;
        const H = FS.PITCH.h;
        for (let i = 0; i < 18; i++) for (let j = 0; j < 8; j++) {
          const x = ((i + 0.5) * W) / 18;
          const y = ((j + 0.5) * H) / 8;
          if ((i + j) % 2) quad(q, (i * W) / 18, (j * H) / 8, ((i + 1) * W) / 18, ((j + 1) * H) / 8, 'rgba(255,255,255,0.09)');
          flat(q, wheel(x, y, 19, 4, 0, 6), 'rgba(236,244,255,0.17)');
        }
      },
    });
    for (const [x, y, s] of [[34, 430, 1], [30, 620, 1.25], [1248, 430, 1], [1250, 620, 1.25]]) {
      pot(g, R, x, y, s, '#f3efe4', ['#ff7a2f', '#ffb52e', '#e8447a']);
      for (const d of [-9, 0, 9]) ell(g, x + d * s, y - 12 * s, 3 * s, 4 * s, '#2450a4');
    }
    vignette(g, 0.32);
  }

  // ---------------------------------------------------------------- Xochimilco, the canals
  const BANK = 232;
  // A trajinera: flat boat, painted arch, a name in flowers. x, y: the middle of its waterline
  function trajinera(g, R, x, y, s, name, a, b) {
    g.save();
    g.translate(x, y);
    g.scale(s, s);
    ell(g, 0, 5, 104, 7, 'rgba(14,44,50,0.4)');
    poly(g, [[-102, -12], [102, -12], [86, 5], [-86, 5]], a);
    line(g, [[-102, -12], [102, -12]], '#fff0c8', 3);
    for (let i = -80; i <= 80; i += 20) poly(g, [[i - 6, -4], [i, -9], [i + 6, -4], [i, 1]], b);
    for (const px of [-78, -28, 28, 78]) line(g, [[px, -12], [px, -52]], b, 4);
    // the roof, rounded, and its painted front
    g.fillStyle = b;
    g.beginPath();
    g.moveTo(-90, -50);
    g.quadraticCurveTo(0, -74, 90, -50);
    g.lineTo(90, -44);
    g.lineTo(-90, -44);
    g.fill();
    g.fillStyle = a;
    g.beginPath();
    g.moveTo(-54, -50);
    g.quadraticCurveTo(0, -112, 54, -50);
    g.fill();
    const petals = ['#ff4f7a', '#ffd23f', '#ffffff', '#ff8a2f', '#b45be0'];
    for (let i = 0; i <= 20; i++) {
      const t = i / 20;
      const px = lerp(-54, 54, t);
      const py = -50 - 62 * 2 * t * (1 - t);
      ell(g, px, py, 5.4, 4.8, petals[i % 5]);
      ell(g, px, py, 1.7, 1.7, '#7a3a20');
    }
    sign(g, name, 0, -61, 17, '#fff8dc', 'rgba(60,10,50,0.8)');
    g.restore();
  }
  const BOATS = [[214, 284, 0.98, 'LUPITA', '#e0356f', '#ffc438'], [1064, 284, 0.98, 'CHABELA', '#2a8fc4', '#ff8a3a']];
  function xochimilco(g, R) {
    box(g, 0, 0, 1280, 330, grad(g, 0, 0, 0, BANK, [[0, '#59a6cf'], [0.5, '#b7dfe0'], [1, '#fff0c6']]));
    glow(g, 930, 90, 320, '255,246,204', 0.75);
    clouds(g, R, 120, 60, 560, 20, 28, 0.6);
    const far = ridge(R, [[0, 176], [250, 150], [480, 172], [760, 146], [1040, 168], [1280, 150]], 9);
    poly(g, far.concat([[1280, 260], [0, 260]]), '#93b7b4');
    // ahuejotes: tall thin willows, holding the banks together
    const tree = (x, h, w, near) => {
      const foot = BANK + 4;
      line(g, [[x, foot], [x, foot - h * 0.5]], '#5a4a38', near ? 6 : 3.4);
      for (let i = 0; i < (near ? 90 : 44); i++) {
        const k = R();
        const y = foot - h * 0.16 - k * h * 0.84;
        const r = w * Math.sin(Math.min(1, (1 - k) * 1.5 + 0.12) * 1.4);
        const px = x + (R() - 0.5) * 2 * r;
        ell(g, px, y, 3 + R() * 4, 6 + R() * 7, px < x - r * 0.2 ? (near ? '#2f6a40' : '#5f9468') : px > x + r * 0.3 ? (near ? '#8fc058' : '#a9cb84') : near ? '#4a8f4a' : '#7fb076');
      }
    };
    for (let i = 0; i < 27; i++) tree(12 + i * 49 + R() * 20, 66 + R() * 42, 11, false);
    for (const [x, h] of [[46, 208], [112, 176], [392, 150], [470, 172], [838, 160], [902, 146], [1172, 182], [1240, 214]]) tree(x, h, 19, true);
    // a flower farm along the far bank
    box(g, 0, BANK - 8, 1280, 14, '#4f8a48');
    for (let i = 0; i < 560; i++) ell(g, R() * 1280, BANK - 7 + R() * 11, 2.6, 2, ['#ff8a1f', '#ffb52e', '#ff5f8f', '#fff4d8'][Math.floor(i / 140)]);
    box(g, 0, BANK + 5, 1280, 74, grad(g, 0, BANK, 0, 310, [[0, '#8fc0a4'], [0.4, '#4f9490'], [1, '#2a666e']]));
    for (let i = 0; i < 180; i++) {
      const x = R() * 1280;
      const y = BANK + 8 + R() * 60;
      line(g, [[x, y], [x + 10 + R() * 40, y]], R() < 0.55 ? 'rgba(236,255,230,0.3)' : 'rgba(16,60,66,0.25)', 1.3);
    }
    for (const x of [46, 112, 392, 470, 838, 902, 1172, 1240]) for (let k = 0; k < 6; k++) line(g, [[x - 13 + R() * 8, BANK + 8 + k * 8], [x + 6 + R() * 8, BANK + 8 + k * 8]], 'rgba(40,96,60,0.4)', 3.6);
    for (const b of BOATS) trajinera(g, R, ...b);
    papel(g, [470, 150], [838, 146], 26, 16, 0.95);
    // the near edge of the island: stakes, reeds and marigolds
    box(g, 0, 300, 1280, 20, '#5f4a34');
    for (let x = 4; x < 1280; x += 15) {
      box(g, x, 297 + R() * 5, 9, 22, '#7a5f42');
      box(g, x, 297 + R() * 4, 3, 22, '#a88a60');
    }
    for (let i = 0; i < 330; i++) {
      const x = R() * 1280;
      const y = 311 + R() * 8;
      ell(g, x, y, 5, 3, '#3f7a3c');
      if (i % 2) ell(g, x + 2, y - 4, 4.4, 3.8, i % 4 === 1 ? '#ff8a1f' : '#ffb52e');
    }
    ground(g, R, {
      out: ['#6fa04c', '#3f6f3e'], rim: 'rgba(40,70,30,0.35)', court: ['#7fb84e', '#5c9a42'], area: 'rgba(255,236,170,0.2)', disc: 'rgba(255,170,40,0.4)', lines: '#fffbe8',
      art(q) {
        const W = FS.PITCH.w;
        for (let i = 0; i < 12; i++) if (i % 2) quad(q, (i * W) / 12, 0, ((i + 1) * W) / 12, FS.PITCH.h, 'rgba(255,255,200,0.1)');
        for (let i = 0; i < 1500; i++) {
          const x = R() * 1280;
          const y = 320 + R() * 330;
          line(q, [[x, y], [x + 1.5 - R() * 3, y - 3 - R() * 3]], R() < 0.5 ? 'rgba(40,90,30,0.4)' : 'rgba(214,240,130,0.35)', 1.2);
        }
      },
    });
    const marigold = ['#ff8a1f', '#ffb52e', '#ffd23f', '#ff6a1f'];
    for (const [x, y, s] of [[34, 410, 0.9], [30, 500, 1.05], [28, 620, 1.25], [1246, 410, 0.9], [1250, 500, 1.05], [1252, 620, 1.25]]) pot(g, R, x, y, s, '#a8583a', marigold);
    vignette(g, 0.26);
  }

  // ---------------------------------------------------------------- Mexico City, the arena
  const SPOTS = [[150, '255,90,150'], [400, '110,200,255'], [880, '255,214,110'], [1130, '150,120,255']];
  // A luchador's mask. y: its middle
  function mask(g, x, y, s, c, trim) {
    g.save();
    g.translate(x, y);
    g.scale(s, s);
    g.fillStyle = c;
    g.beginPath();
    g.moveTo(-24, -10);
    g.bezierCurveTo(-24, -40, 24, -40, 24, -10);
    g.bezierCurveTo(24, 16, 12, 32, 0, 34);
    g.bezierCurveTo(-12, 32, -24, 16, -24, -10);
    g.fill();
    for (const d of [-1, 1]) {
      poly(g, [[d * 3, -4], [d * 10, -15], [d * 21, -14], [d * 19, 0], [d * 9, 5]], trim);
      poly(g, [[d * 6, -4], [d * 11, -10], [d * 17, -9], [d * 15, -2], [d * 9, 1]], '#140a20');
    }
    ell(g, 0, 18, 10, 6.5, trim);
    ell(g, 0, 18, 6.5, 3.6, '#140a20');
    poly(g, [[0, -34], [6, -20], [0, -12], [-6, -20]], trim);
    g.restore();
  }
  function arena(g, R) {
    box(g, 0, 0, 1280, 330, grad(g, 0, 0, 0, 260, [[0, '#0b0820'], [0.6, '#221548'], [1, '#3f2068']]));
    // the stands, tier on tier, full to the roof
    for (let r = 0; r < 9; r++) {
      const y = 92 + r * 18;
      box(g, 0, y + 7, 1280, 11, r % 2 ? '#1c1240' : '#241850');
      for (let x = (r % 2) * 7; x < 1280; x += 13 + r * 0.6) {
        if (R() < 0.12) continue;
        const k = 0.5 + r * 0.055;
        const c = ['#6a4a9a', '#8a4a8a', '#4a5aa8', '#a0587a', '#5f7ab8'][Math.floor(R() * 5)];
        box(g, x, y + 1, 9 * k + 2, 9, c);
        ell(g, x + 5.5 * k, y - 3, 4 * k + 0.8, 4.6 * k + 0.8, ['#c98a6a', '#a86a50', '#e0a884', '#8a543e'][Math.floor(R() * 4)]);
        if (R() < 0.05) box(g, x - 5, y - 16, 21, 10, ['#ffe14a', '#ff5fa2', '#7ae0ff'][Math.floor(R() * 3)]);
      }
      box(g, 0, y - 10, 1280, 28, 'rgba(12,6,34,' + (0.62 - r * 0.062).toFixed(2) + ')');
    }
    // aisles
    for (const x of [300, 980]) poly(g, [[x - 13, 88], [x + 13, 88], [x + 23, 250], [x - 23, 250]], 'rgba(255,196,110,0.2)');
    // the roof: beams, and the lights that swing
    for (let x = 0; x <= 1280; x += 80) line(g, [[x, 56], [x + 40, 78], [x + 80, 56]], '#4a3a7c', 2.4);
    box(g, 0, 52, 1280, 5, '#5a4892');
    box(g, 0, 77, 1280, 5, '#3a2c68');
    for (const [x, c] of SPOTS) {
      poly(g, [[x - 13, 80], [x + 13, 80], [x + 9, 99], [x - 9, 99]], '#141026');
      glow(g, x, 100, 60, c, 0.85);
      g.fillStyle = grad(g, 0, 98, 0, 330, [[0, 'rgba(' + c + ',0.34)'], [1, 'rgba(' + c + ',0)']]);
      const to = x + (640 - x) * 0.35;
      g.beginPath();
      g.moveTo(x - 8, 98);
      g.lineTo(x + 8, 98);
      g.lineTo(to + 120, 330);
      g.lineTo(to - 120, 330);
      g.fill();
    }
    // the big sign, bulbs all round it
    box(g, 494, 132, 292, 84, '#140a26');
    box(g, 500, 138, 280, 72, '#a01848');
    box(g, 500, 138, 280, 24, 'rgba(255,120,160,0.25)');
    for (let i = 0; i <= 18; i++) for (const y of [135, 213]) ell(g, 497 + i * 15.9, y, 3.2, 3.2, i % 2 ? '#fff2b0' : '#ffc438');
    for (const y of [151, 167, 183, 199]) for (const x of [497, 783]) ell(g, x, y, 3.2, 3.2, '#fff2b0');
    glow(g, 640, 174, 230, '255,90,140', 0.32, 0.5);
    mask(g, 540, 176, 0.88, '#19b8c9', '#ffe14a');
    mask(g, 740, 176, 0.88, '#ff8fc4', '#ffffff');
    sign(g, 'LUCHA', 640, 164, 36, '#ffe14a', '#3a0820');
    sign(g, 'Y GOLES', 640, 193, 20, '#ffffff', '#3a0820');
    // the apron, and three ropes with their corner posts
    wall(g, '#3a2468', '#1c1240', '#8a6ad0');
    for (let i = 0; i < 9; i++) mask(g, 92 + i * 137, 287, 0.72, ['#e0356f', '#2a9fd0', '#ffb52e', '#6ac04a', '#8b5bd8'][i % 5], '#fff6e0');
    for (const [y, c] of [[262, '#e8354a'], [280, '#f6f2ff'], [298, '#2f7ae0']]) {
      line(g, [[0, y], [1280, y]], 'rgba(8,4,24,0.5)', 7);
      line(g, [[0, y - 1], [1280, y - 1]], c, 4.5);
      line(g, [[0, y - 2.4], [1280, y - 2.4]], 'rgba(255,255,255,0.5)', 1.2);
    }
    for (const x of [22, 1258]) {
      box(g, x - 9, 240, 18, 84, '#c9ccdc');
      box(g, x + 3, 240, 6, 84, 'rgba(20,10,50,0.35)');
      for (const [y, c] of [[262, '#e8354a'], [280, '#f6f2ff'], [298, '#2f7ae0']]) box(g, x - 13, y - 8, 26, 15, c);
    }
    ground(g, R, {
      out: ['#2c2058', '#140e30'], rim: '#e8354a', court: ['#e6e2f0', '#bcb6d4'], area: 'rgba(232,53,74,0.8)', disc: '#ffc438', lines: '#241850',
      art(q) {
        const W = FS.PITCH.w;
        const H = FS.PITCH.h;
        for (let i = 1; i < 8; i++) quad(q, (i * W) / 8 - 1, 0, (i * W) / 8 + 1, H, 'rgba(60,40,110,0.22)');
        flat(q, wheel(W / 2, H / 2, 235, 5, -Math.PI / 2, 92), 'rgba(47,122,224,0.7)');
        for (const [x, c] of [[250, '255,120,180'], [640, '255,255,255'], [1030, '130,190,255']]) glow(q, x, 470, 330, c, 0.42, 0.55);
      },
    });
    // the bell, and a bucket of popcorn
    ell(g, 36, 470, 32, 7, 'rgba(6,2,20,0.5)');
    box(g, 8, 438, 56, 30, '#6a3f2a');
    box(g, 8, 438, 56, 4, '#a8704a');
    ell(g, 36, 424, 20, 15, '#e8a828');
    ell(g, 30, 419, 7, 4, '#fff0b0');
    ell(g, 36, 437, 23, 4, '#b87a18');
    ell(g, 1244, 474, 26, 6, 'rgba(6,2,20,0.5)');
    poly(g, [[1224, 436], [1264, 436], [1258, 472], [1230, 472]], '#fff4e6');
    for (let i = 0; i < 4; i++) poly(g, [[1224 + i * 10.6, 436], [1229 + i * 10.6, 436], [1233 + i * 7.8, 472], [1230 + i * 7.6, 472]], '#e8354a');
    for (let i = 0; i < 13; i++) ell(g, 1226 + (i % 7) * 6, 433 - Math.floor(i / 7) * 7, 6, 5, i % 3 ? '#fff6d0' : '#ffe08a');
    vignette(g, 0.42);
  }

  const DRAW = { bog: bogota, med: medellin, ctg: cartagena, gdl: guadalajara, pue: puebla, xoc: xochimilco, are: arena };
  C.draw = function (key, ctx, R) {
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    DRAW[key](ctx, R || FS.rng(C.VENUES[key].seed));
    ctx.restore();
  };

  // ---------------------------------------------------------------- what moves
  // Only soft and slow things, behind play, and nothing at all for those who asked for that.
  const LIVE = {
    bog(ctx, t) {
      const k = still() ? 0.5 : 0.5 - 0.5 * Math.cos(t * 0.12);
      cabin(ctx, lerp(FUNI[0][0], FUNI[1][0], k), lerp(FUNI[0][1], FUNI[1][1], k), 0.5, false, '#d8433a');
    },
    med(ctx, t) {
      for (let i = 0; i < 4; i++) {
        const x = ((i * 330 + (still() ? 0 : t * 24)) % 1320) - 20;
        cabin(ctx, x, heightAt(WIRE, x), 0.86, false, ['#e8e4da', '#ff5f4a', '#e8e4da', '#2aa6b8'][i]);
      }
    },
    ctg(ctx, t) {
      ctx.strokeStyle = '#fff0b8';
      ctx.lineWidth = 1.8;
      for (let i = 0; i < 13; i++) {
        const a = still() ? 0.5 : 0.5 + 0.5 * Math.sin(t * 1.8 + i * 2.3);
        const y = 200 + i * 5;
        ctx.globalAlpha = a * 0.7;
        ctx.beginPath();
        ctx.moveTo(700 - (8 + i * 4) * a, y);
        ctx.lineTo(700 + (8 + i * 4) * a, y);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      for (const x of LAMPS) puff(ctx, '255,206,128', x - (x < 640 ? 62 : -62), 261, 110, 110, still() ? 0.35 : 0.33 + 0.05 * Math.sin(t * 2 + x));
    },
    gdl(ctx, t) {
      // pigeons over the plaza
      const k = still() ? 0.3 : (t / 16) % 1;
      ctx.strokeStyle = '#5a5a70';
      ctx.lineWidth = 2.2;
      for (let i = 0; i < 6; i++) {
        const x = -80 + k * 1480 - i * 27 - (i % 2) * 14;
        const y = 116 + (i % 3) * 13 + Math.sin(k * 11 + i) * 9;
        const f = still() ? 3 : Math.sin(t * 13 + i * 1.7) * 5;
        line(ctx, [[x - 8, y - f], [x, y], [x + 8, y - f]], '#5a5a70', 2.2);
      }
    },
    pue(ctx, t) {
      for (let i = 0; i < 8; i++) {
        const k = still() ? i / 8 : (t * 0.045 + i / 8) % 1;
        puff(ctx, '246,236,244', CRATER[0] + k * 190, CRATER[1] - 4 - k * 30 + Math.sin(i * 2 + k * 5) * 4, 34 + k * 90, 26 + k * 44, 0.75 * Math.sin(Math.PI * k));
      }
    },
    xoc(ctx, t) {
      ctx.lineWidth = 1.6;
      for (let i = 0; i < 14; i++) {
        const a = still() ? 0.5 : 0.5 + 0.5 * Math.sin(t * 1.7 + i * 2.1);
        const x = 340 + ((i * 197) % 600);
        const y = 246 + ((i * 31) % 42);
        ctx.globalAlpha = a * 0.7;
        line(ctx, [[x - 13 * a, y], [x + 13 * a, y]], '#f4ffe0', 1.6);
      }
      ctx.globalAlpha = 1;
    },
    are(ctx, t) {
      SPOTS.forEach(([x, c], i) => puff(ctx, c, 640 + (x - 640) * 0.7 + (still() ? 0 : Math.sin(t * 0.7 + i * 1.6) * 90), 232, 230, 90, 0.26));
      if (still()) return;
      // cameras going off in the stands
      const n = Math.floor(t * 3);
      const q = FS.rng(n + 5);
      puff(ctx, '255,255,255', q() * 1280, 100 + q() * 120, 26, 26, 0.9 * (1 - (t * 3 - n)));
    },
  };
  C.live = function (ctx, m) {
    const key = m && m.venueKey;
    if (!LIVE[key]) return;
    ctx.save();
    ctx.lineCap = 'round';
    LIVE[key](ctx, m.time || 0);
    ctx.restore();
  };

  FS.Venues.add(C.VENUES, C.draw);
})();
