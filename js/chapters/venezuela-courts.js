'use strict';
// Fight Soccer — World Tour, Venezuela: the eight courts, painted once with code, and
// the little that moves behind play. docs/legends/venezuela-interface.md, Courts.
// Same geometry as js/venues.js: the far line at y 318, the crowd standing at crowdY.
(function () {
  const FS = window.FS;
  const C = (FS.VenezuelaCourts = {});
  const TAU = Math.PI * 2;

  C.VENUES = {
    ccs: { key: 'ccs', name: 'CARACAS', sub: 'El patio', blurb: 'A patio court under the Ávila at sunset', surface: 'Painted concrete: quick and true', friction: 0.9, bounce: 0.58, grip: 11.5, dust: '#e8c9a8', crowdY: 250, wallTop: 250, seed: 58, song: 'rio' },
    ccn: { key: 'ccn', name: 'CARACAS', sub: 'El patio, de noche', blurb: 'The same patio, every light on', surface: 'Painted concrete: quick and true', friction: 0.9, bounce: 0.58, grip: 11.5, dust: '#c9b4b8', crowdY: 250, wallTop: 250, seed: 58, song: 'bue' },
    mer: { key: 'mer', name: 'MÉRIDA', sub: 'La última estación', blurb: 'A stone court above the clouds, by the cable car', surface: 'Mountain stone: firm, a little slow', friction: 1, bounce: 0.54, grip: 11.5, dust: '#d4dbec', crowdY: 250, wallTop: 250, seed: 58, song: 'bue' },
    mar: { key: 'mar', name: 'LAKE MARACAIBO', sub: 'El muelle', blurb: 'A wooden pier at night, with a storm that never arrives', surface: 'Wooden boards: lively bounce', friction: 0.85, bounce: 0.6, grip: 11.5, dust: '#c8a8b0', crowdY: 306, wallTop: 292, seed: 58, song: 'par' },
    yaq: { key: 'yaq', name: 'EL YAQUE', sub: 'La playa', blurb: 'A beach court at noon, with kites for a crowd', surface: 'Wet sand, packed hard: a little slow', friction: 1.12, bounce: 0.5, grip: 11.2, dust: '#f0dcb0', crowdY: 306, wallTop: 292, seed: 58, song: 'rio' },
    azo: { key: 'azo', name: 'CARACAS', sub: 'La azotea', blurb: 'A rooftop under rented lights, the city all round', surface: 'Rubber tiles: quick, with a bit of bounce', friction: 0.88, bounce: 0.6, grip: 11.8, dust: '#9fb4d8', crowdY: 306, wallTop: 292, seed: 58, song: 'bue' },
    can: { key: 'can', name: 'CANAIMA', sub: 'La ribera', blurb: 'A riverside pitch at dusk, with the lanterns lit', surface: 'Short grass: soft and honest', friction: 1.1, bounce: 0.52, grip: 11, dust: '#b8bf9a', crowdY: 306, wallTop: 292, seed: 8, song: 'rio' },
    sal: { key: 'sal', name: 'CANAIMA', sub: 'La Cascada', blurb: 'A riverside pitch at dawn, facing the falls', surface: 'Short grass: soft and honest', friction: 1.1, bounce: 0.52, grip: 11, dust: '#cfe0a8', crowdY: 306, wallTop: 292, seed: 8, song: 'rio' },
  };

  // ---------------------------------------------------------------- shapes
  const pr = (x, y) => FS.project(x, y, 0);
  function grad(g, x0, y0, x1, y1, stops) {
    const q = g.createLinearGradient(x0, y0, x1, y1);
    for (const s of stops) q.addColorStop(s[0], s[1]);
    return q;
  }
  const rgb = (c, a) => 'rgba(' + c + ',' + a + ')'; // c: 'r,g,b'
  function glow(g, x, y, r, c, a, sy) {
    g.save();
    g.translate(x, y);
    g.scale(1, sy || 1);
    const q = g.createRadialGradient(0, 0, 0, 0, 0, r);
    q.addColorStop(0, rgb(c, a));
    q.addColorStop(0.45, rgb(c, a * 0.4));
    q.addColorStop(1, rgb(c, 0));
    g.fillStyle = q;
    g.fillRect(-r, -r, r * 2, r * 2);
    g.restore();
  }
  function poly(g, pts, fill) {
    g.beginPath();
    for (let i = 0; i < pts.length; i++) {
      if (i) g.lineTo(pts[i][0], pts[i][1]);
      else g.moveTo(pts[i][0], pts[i][1]);
    }
    g.closePath();
    if (fill) {
      g.fillStyle = fill;
      g.fill();
    }
  }
  function ell(g, x, y, rx, ry, fill, rot) {
    g.fillStyle = fill;
    g.beginPath();
    g.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), rot || 0, 0, TAU);
    g.fill();
  }
  function line(g, pts, color, w) {
    g.strokeStyle = color;
    g.lineWidth = w;
    g.beginPath();
    for (let i = 0; i < pts.length; i++) {
      if (i) g.lineTo(pts[i][0], pts[i][1]);
      else g.moveTo(pts[i][0], pts[i][1]);
    }
    g.stroke();
  }
  function box(g, x, y, w, h, fill) {
    g.fillStyle = fill;
    g.fillRect(x, y, w, h);
  }
  // A jagged crest through the given points: each stretch is split and nudged.
  function ridge(R, pts, rough, splits) {
    let out = pts;
    let k = rough;
    for (let s = 0; s < (splits || 4); s++) {
      const next = [out[0]];
      for (let i = 1; i < out.length; i++) {
        const a = out[i - 1];
        const b = out[i];
        next.push([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + (R() - 0.5) * k], b);
      }
      out = next;
      k *= 0.55;
    }
    return out;
  }
  const heightAt = (pts, x) => {
    for (let i = 1; i < pts.length; i++) if (x <= pts[i][0]) return FS.lerp(pts[i - 1][1], pts[i][1], (x - pts[i - 1][0]) / (pts[i][0] - pts[i - 1][0] || 1));
    return pts[pts.length - 1][1];
  };

  // ---------------------------------------------------------------- the pitch
  function pitchPath(g) {
    const W = FS.PITCH.w;
    const H = FS.PITCH.h;
    const c = [pr(0, 0), pr(W, 0), pr(W, H), pr(0, H)];
    poly(g, c.map((p) => [p.x, p.y]));
  }
  function quad(g, x0, y0, x1, y1, fill) {
    const c = [pr(x0, y0), pr(x1, y0), pr(x1, y1), pr(x0, y1)];
    poly(g, c.map((p) => [p.x, p.y]), fill);
  }
  function arc(g, cx, cy, r, a0, a1) {
    for (let i = 0; i <= 40; i++) {
      const a = a0 + ((a1 - a0) * i) / 40;
      const p = pr(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
      if (i) g.lineTo(p.x, p.y);
      else g.moveTo(p.x, p.y);
    }
  }
  function markings(g, color, lw) {
    const W = FS.PITCH.w;
    const H = FS.PITCH.h;
    const seg = (x0, y0, x1, y1) => {
      const a = pr(x0, y0);
      const b = pr(x1, y1);
      g.moveTo(a.x, a.y);
      g.lineTo(b.x, b.y);
    };
    g.strokeStyle = color;
    g.lineWidth = lw;
    g.lineJoin = 'round';
    pitchPath(g);
    g.stroke();
    g.beginPath();
    seg(W / 2, 0, W / 2, H);
    arc(g, W / 2, H / 2, 72, 0, TAU);
    for (const s of [0, 1]) {
      const x0 = s ? W : 0;
      const x1 = s ? W - 150 : 150;
      seg(x0, H / 2 - 155, x1, H / 2 - 155);
      seg(x1, H / 2 - 155, x1, H / 2 + 155);
      seg(x1, H / 2 + 155, x0, H / 2 + 155);
      arc(g, x1, H / 2, 55, s ? Math.PI / 2 : -Math.PI / 2, s ? (Math.PI * 3) / 2 : Math.PI / 2);
    }
    g.stroke();
    const c = pr(W / 2, H / 2);
    ell(g, c.x, c.y, 6, 3.5, color);
  }
  // Grain: what paint and ground look like up close.
  function speckle(g, R, n, x, y, w, h, colors, s) {
    for (let i = 0; i < n; i++) {
      g.fillStyle = colors[Math.floor(R() * colors.length)];
      g.fillRect(x + R() * w, y + R() * h, 1 + R() * s, 1 + R() * s * 0.6);
    }
  }
  function vignette(g, a) {
    const q = g.createRadialGradient(640, 390, 330, 640, 390, 830);
    q.addColorStop(0, 'rgba(14,8,26,0)');
    q.addColorStop(1, 'rgba(14,8,26,' + a + ')');
    g.fillStyle = q;
    g.fillRect(0, 0, 1280, 720);
  }

  // ---------------------------------------------------------------- birds, cars, leaves
  // A guacamaya seen from the side and a little below. flap: -1..1
  function macaw(g, x, y, s, flap, dir) {
    g.save();
    g.translate(x, y);
    g.scale(s * dir, s);
    const wing = (lift, back, under) => {
      poly(g, [[-4, -2], [back ? -2 : 4, -2], [back ? -10 : -4, -2 - 19 * lift], [back ? -20 : -17, -4 - 21 * lift], [-12, -1]], under);
    };
    wing(flap * 0.8, true, '#14559c');
    // the long tail
    poly(g, [[-8, -1], [-34, 5], [-33, 8], [-8, 4]], '#1765b8');
    poly(g, [[-10, 2], [-30, 7], [-9, 5]], '#e8a817');
    ell(g, 0, 0, 12, 6, '#f7bc1c', -0.08);
    g.fillStyle = '#1d7fd8';
    g.beginPath();
    g.ellipse(0, -1, 12, 5.5, -0.08, Math.PI, TAU);
    g.fill();
    ell(g, 11, -4, 5.5, 5, '#1d7fd8');
    ell(g, 13, -3, 3.2, 3, '#f6f1e6');
    poly(g, [[15, -6], [20, -3], [16, 0], [15, -2]], '#1c1a22');
    box(g, 13, -5, 1.6, 1.6, '#1c1a22');
    wing(flap, false, '#2c97ea');
    g.restore();
  }
  // One cabin hanging from its cable at (x, y).
  function cabin(g, x, y, s, night, color) {
    g.save();
    g.translate(x, y);
    g.scale(s, s);
    line(g, [[0, 0], [0, 9]], '#241a30', 2);
    box(g, -5, -2, 10, 3, '#241a30');
    poly(g, [[-13, 12], [-10, 8], [10, 8], [13, 12], [12, 28], [-12, 28]], color);
    box(g, -10, 13, 8, 9, night ? '#ffe7a0' : '#ffd2a0');
    box(g, 2, 13, 8, 9, night ? '#ffe7a0' : '#ffd2a0');
    box(g, -12, 25, 24, 3, 'rgba(0,0,0,0.3)');
    box(g, -11, 8, 22, 2, 'rgba(255,230,210,0.55)');
    g.restore();
  }
  // The cable up to the mountain, in the air over the city.
  const CABLE = [[118, 232], [430, 176], [712, 142], [1052, 92]];
  const onCable = (x) => heightAt(CABLE, x) + Math.sin(((x - 118) / 300) * Math.PI) * 2;

  // Leaves in a clump: dark mass, then lit leaves towards the light.
  function clump(g, R, x, y, rx, ry, dark, mid, lit, n) {
    ell(g, x, y, rx * 0.82, ry * 0.8, dark);
    for (let i = 0; i < n; i++) {
      const a = R() * TAU;
      const d = Math.sqrt(R());
      const lx = x + Math.cos(a) * rx * d;
      const ly = y + Math.sin(a) * ry * d;
      const up = (lx - x) / rx + (ly - y) / ry;
      ell(g, lx, ly, 5 + R() * 4, 2.2 + R() * 1.6, up < -0.5 ? lit : up < 0.35 ? mid : dark, R() * 3);
    }
  }
  function flowers(g, R, x, y, rx, ry, night, n) {
    const cols = night ? ['#7c2a68', '#9a3478', '#5b1f55'] : ['#d92f82', '#f0569a', '#a82170', '#ff86b3'];
    for (let i = 0; i < n; i++) {
      const a = R() * TAU;
      const d = Math.sqrt(R());
      const lx = x + Math.cos(a) * rx * d;
      const ly = y + Math.sin(a) * ry * d;
      const c = cols[Math.floor(R() * cols.length)];
      const r = 2.6 + R() * 2.8;
      for (let k = 0; k < 3; k++) ell(g, lx + Math.cos(k * 2.1) * r * 0.6, ly + Math.sin(k * 2.1) * r * 0.6, r * 0.75, r * 0.55, c, k * 2.1);
    }
  }

  // ---------------------------------------------------------------- barajitas on a wall
  // A painted sticker, 40 by 50, with a little picture in it.
  function sticker(g, x, y, rot, what, night) {
    g.save();
    g.translate(x, y);
    g.rotate(rot);
    box(g, -19, -23, 42, 52, 'rgba(40,10,20,0.28)');
    box(g, -21, -26, 42, 52, what ? '#f3e4c8' : 'rgba(243,228,200,0.2)');
    if (!what) {
      g.strokeStyle = '#f3e4c8';
      g.lineWidth = 2;
      g.setLineDash([6, 4]);
      g.strokeRect(-19, -24, 38, 48);
      g.setLineDash([]);
      g.font = 'bold 30px "Trebuchet MS", Arial, sans-serif';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillStyle = '#f3e4c8';
      g.fillText('?', 0, 1);
      g.restore();
      return;
    }
    const bg = { ball: '#2f7a72', sierra: '#e88b5a', bird: '#f0a93a', bolt: '#3d3670', car: '#6a9cc4', falls: '#35597a', mango: '#7a3f62' }[what];
    box(g, -17, -22, 34, 38, bg);
    if (what === 'ball') {
      ell(g, 0, -3, 11, 11, '#f7f1e4');
      poly(g, [[0, -8], [5, -4], [3, 2], [-3, 2], [-5, -4]], '#22303c');
    } else if (what === 'sierra') {
      ell(g, -7, -12, 6, 6, '#ffe2a0');
      poly(g, [[-17, 16], [-17, 4], [-6, -6], [1, 1], [8, -9], [17, 2], [17, 16]], '#3d5a58');
    } else if (what === 'bird') macaw(g, 3, -1, 0.68, 0.5, 1);
    else if (what === 'bolt') poly(g, [[3, -19], [-8, 0], [-1, 0], [-5, 14], [9, -6], [2, -6]], '#ffd966');
    else if (what === 'car') {
      line(g, [[-17, -14], [17, -20]], '#22243a', 1.6);
      cabin(g, 0, -17, 0.85, false, '#c23b3b');
    } else if (what === 'falls') {
      poly(g, [[-17, -14], [-4, -16], [-2, 16], [-17, 16]], '#8a6a7a');
      poly(g, [[4, -17], [17, -15], [17, 16], [6, 16]], '#8a6a7a');
      poly(g, [[-3, -16], [3, -16], [6, 16], [-4, 16]], '#eaf6ff');
    } else {
      ell(g, 0, 0, 10, 12, '#ffb33a', 0.4);
      ell(g, -3, -3, 4, 6, '#ffd66b', 0.4);
      ell(g, 6, -12, 8, 3.5, '#4f8a52', -0.5);
    }
    box(g, -14, 19, 28, 3, 'rgba(90,60,50,0.55)');
    if (night) box(g, -21, -26, 42, 52, 'rgba(24,20,56,0.34)');
    g.restore();
  }

  // ---------------------------------------------------------------- Caracas, the patio
  function caracas(g, R, night) {
    const P = night
      ? { sky: [[0, '#070a1f'], [0.45, '#141c46'], [0.75, '#2d3568'], [1, '#6a4a74']], far: '#232a52', top: '#1c2142', low: '#0f2530', lit: 'rgba(92,110,170,0.16)', shade: 'rgba(3,6,20,0.45)', rim: 'rgba(150,170,235,0.55)' }
      : { sky: [[0, '#2c2458'], [0.3, '#6d3c79'], [0.55, '#d0607a'], [0.8, '#ff9d70'], [1, '#ffd79a']], far: '#94678f', top: '#57406e', low: '#2e5a4c', lit: 'rgba(214,160,92,0.34)', shade: 'rgba(34,20,66,0.42)', rim: 'rgba(255,176,140,0.9)' };
    box(g, 0, 0, 1280, 330, grad(g, 0, 0, 0, 240, P.sky));
    // the sun going down on the left, or a moon on the right
    for (let i = 0; i < 90; i++) {
      const x = R() * 1280;
      const y = R() * 120;
      const a = 0.25 + R() * 0.6;
      if (night) box(g, x, y, 1.6, 1.6, rgb('255,246,230', a.toFixed(2)));
    }
    if (night) {
      glow(g, 1108, 52, 90, '190,205,255', 0.4);
      ell(g, 1108, 52, 19, 19, '#eef0ff');
      ell(g, 1117, 46, 17, 17, '#161d47');
    } else {
      glow(g, 232, 122, 330, '255,206,120', 0.75);
      glow(g, 232, 122, 90, '255,240,190', 0.8);
      ell(g, 232, 122, 30, 30, '#fff0c2');
    }
    // long clouds, lit from below
    for (const c of [[150, 40, 190, 7], [330, 62, 120, 5], [86, 86, 140, 6], [980, 30, 210, 8], [1120, 84, 150, 6], [760, 70, 130, 5], [520, 118, 170, 5]]) {
      ell(g, c[0], c[1], c[2], c[3], night ? 'rgba(48,58,106,0.55)' : 'rgba(126,62,116,0.55)');
      ell(g, c[0] + 14, c[1] + c[3] * 0.55, c[2] * 0.82, c[3] * 0.45, night ? 'rgba(120,120,180,0.3)' : 'rgba(255,184,140,0.75)');
    }

    // The Ávila: a long wall of mountain from one side to the other.
    const back = ridge(R, [[0, 150], [190, 132], [330, 168], [520, 112], [700, 128], [850, 86], [1000, 122], [1140, 100], [1280, 128]], 22);
    poly(g, back.concat([[1280, 260], [0, 260]]), P.far);
    const crest = ridge(R, [[0, 142], [90, 126], [170, 150], [250, 172], [330, 158], [420, 128], [505, 100], [560, 124], [610, 130], [668, 92], [760, 116], [860, 108], [945, 84], [1030, 98], [1120, 118], [1200, 92], [1280, 104]], 17);
    const body = crest.concat([[1280, 270], [0, 270]]);
    poly(g, body, grad(g, 0, 90, 0, 225, [[0, P.top], [1, P.low]]));
    g.save();
    poly(g, body);
    g.clip();
    // spurs running down from the crest: one flank takes the evening light, the other does not
    const flank = (x, y, lean, wide, fill, len) => {
      g.fillStyle = grad(g, 0, y, 0, y + len, [[0, fill], [1, rgb('30,70,60', 0)]]);
      g.beginPath();
      g.moveTo(x, y);
      g.bezierCurveTo(x + lean * 0.1 + 10, y + len * 0.3, x + lean * 0.9 - 8, y + len * 0.55, x + lean, y + len);
      g.lineTo(x + lean + wide, y + len);
      g.bezierCurveTo(x + lean * 0.6 + wide * 0.9, y + len * 0.6, x + wide * 0.4, y + len * 0.35, x, y);
      g.fill();
    };
    for (let x = -30; x < 1320; x += 26 + R() * 40) {
      const y = heightAt(crest, FS.clamp(x, 0, 1279)) - 3;
      const lean = (R() - 0.4) * 80;
      const wide = 22 + R() * 40;
      const len = 60 + R() * 70;
      flank(x, y, lean, -wide, P.lit, len);
      flank(x, y, lean, wide * 1.2, P.shade, len + 12);
    }
    for (let i = 0; i < 900; i++) {
      const x = R() * 1280;
      const y = heightAt(crest, x) + 8 + R() * R() * 130;
      ell(g, x, y, 2 + R() * 4, 1.4 + R() * 2.4, R() < 0.5 ? 'rgba(12,30,34,0.22)' : night ? 'rgba(60,80,130,0.14)' : 'rgba(150,170,100,0.16)');
    }
    // evening haze pooling at its foot
    box(g, 0, 160, 1280, 90, grad(g, 0, 160, 0, 232, [[0, night ? 'rgba(80,70,130,0)' : 'rgba(255,150,140,0)'], [1, night ? 'rgba(96,74,130,0.5)' : 'rgba(255,160,130,0.55)']]));
    // green foothills in front of the wall
    const foot = ridge(R, [[0, 170], [120, 188], [260, 168], [400, 196], [520, 172], [700, 190], [860, 160], [990, 186], [1130, 170], [1280, 184]], 12);
    poly(g, foot.concat([[1280, 270], [0, 270]]), grad(g, 0, 160, 0, 232, night ? [[0, '#14283a'], [1, '#1a2540']] : [[0, '#3f5f4e'], [1, '#5c5868']]));
    line(g, foot, night ? 'rgba(120,150,210,0.3)' : 'rgba(255,190,140,0.45)', 1.2);
    for (let i = 0; i < 300; i++) {
      const x = R() * 1280;
      ell(g, x, heightAt(foot, x) + 4 + R() * 40, 3 + R() * 4, 2 + R() * 3, night ? 'rgba(6,16,26,0.35)' : 'rgba(20,52,44,0.35)');
    }
    // houses up the hillsides: walls by day, their lights by night
    for (const q of [[140, 190, 120, 34], [392, 184, 90, 42], [610, 176, 120, 40], [905, 166, 150, 52], [1160, 174, 120, 46], [60, 170, 80, 30], [1010, 140, 70, 34], [480, 150, 60, 30]]) {
      for (let i = 0; i < 90; i++) {
        const a = R() * TAU;
        const d = Math.sqrt(R());
        const x = q[0] + Math.cos(a) * q[2] * d;
        const y = q[1] + Math.sin(a) * q[3] * d + Math.abs(Math.cos(a)) * d * 14;
        const k = R();
        if (night) {
          box(g, x, y, 2.2, 2.2, k < 0.75 ? '#ffc667' : k < 0.9 ? '#fff0c0' : '#8fd8ff');
          if (k < 0.08) glow(g, x + 1, y + 1, 9, '255,190,90', 0.5);
        } else box(g, x, y, 3 + k * 3, 2.6, k < 0.4 ? 'rgba(240,190,150,0.75)' : k < 0.7 ? 'rgba(198,104,80,0.75)' : 'rgba(255,226,190,0.6)');
      }
    }
    // a road winding up, lamps on it at night
    const road = [[300, 240], [352, 214], [330, 196], [404, 176], [446, 150], [505, 116]];
    if (night) for (let i = 1; i < road.length; i++) for (let k = 0; k < 6; k++) box(g, FS.lerp(road[i - 1][0], road[i][0], k / 6), FS.lerp(road[i - 1][1], road[i][1], k / 6), 2, 2, 'rgba(255,200,110,0.85)');
    g.restore();
    line(g, crest, P.rim, 1.8);

    // The city, far to near.
    city(g, R, night, { base: 232, lo: 12, hi: 42, w: 17, walls: night ? ['#232750', '#2b2a56', '#1c2246'] : ['#a5718e', '#b47f92', '#946788'], lit: 0.26, tall: [[322, 92], [356, 74], [826, 66], [1004, 58]] });
    city(g, R, night, { base: 262, lo: 24, hi: 52, w: 34, walls: night ? ['#2a2143', '#332449', '#211f42', '#3a2a48'] : ['#b9604f', '#d08c55', '#8f4f66', '#e4b487', '#a85a48', '#5f7a78'], lit: night ? 0.55 : 0.16, roofs: true });

    // Cable and pylons; a station where it meets the crest.
    for (const d of [0, 5]) line(g, CABLE.map((p) => [p[0], p[1] + d]), night ? 'rgba(170,180,230,0.55)' : 'rgba(54,30,60,0.8)', 1.4);
    for (const x of [430, 712]) {
      const y = heightAt(CABLE, x);
      line(g, [[x - 9, y + 66], [x, y - 2], [x + 9, y + 66]], night ? '#3a3f6c' : '#4a3152', 2.4);
      line(g, [[x - 5, y + 30], [x + 6, y + 44]], night ? '#3a3f6c' : '#4a3152', 1.4);
      box(g, x - 13, y - 4, 26, 4, night ? '#4a5080' : '#4a3152');
      if (night) glow(g, x, y - 4, 10, '255,110,90', 0.8);
    }
    box(g, 1042, 82, 34, 16, night ? '#202850' : '#5a3f68');
    box(g, 1038, 79, 42, 5, night ? '#39416e' : '#8a5a74');
    box(g, 1050, 87, 18, 7, '#ffd98a');
    // a cabin near the top, where it is small
    cabin(g, 912, heightAt(CABLE, 912), 0.62, night, '#b8433f');
    if (!night) {
      macaw(g, 966, 138, 0.55, 0.7, -1);
      macaw(g, 1002, 150, 0.45, -0.3, -1);
    }

    // The patio's own trees, at the two ends.
    const leaf = night ? ['#0b1a22', '#12303a', '#2a5668'] : ['#163a30', '#25603f', '#8aa047'];
    line(g, [[46, 320], [40, 250], [54, 190], [34, 128]], night ? '#141020' : '#3a2230', 17);
    line(g, [[46, 228], [92, 170], [124, 138]], night ? '#141020' : '#3a2230', 8);
    for (const q of [[22, 92, 86, 58], [106, 116, 72, 44], [40, 154, 66, 38], [-8, 46, 80, 50], [150, 142, 40, 26]]) clump(g, R, q[0], q[1], q[2], q[3], leaf[0], leaf[1], leaf[2], 110);
    for (const q of [[96, 152], [122, 138], [58, 176], [20, 130], [140, 160]]) {
      line(g, [[q[0], q[1] - 14], [q[0], q[1] - 5]], leaf[0], 1.6);
      ell(g, q[0], q[1], 5.5, 7.5, night ? '#8a5a30' : '#f6a52c', 0.3);
      ell(g, q[0] - 1.6, q[1] - 2, 2, 3, night ? '#b07a40' : '#ffd66b', 0.3);
    }

    wall(g, R, night);

    // bougainvillea spilling over the right-hand end
    for (const q of [[1262, 120, 44, 36], [1246, 176, 40, 40], [1270, 236, 36, 52], [1214, 232, 34, 22], [1236, 300, 28, 38]]) {
      clump(g, R, q[0], q[1], q[2], q[3], leaf[0], leaf[1], leaf[2], 34);
      flowers(g, R, q[0], q[1], q[2] * 0.9, q[3] * 0.9, night, 34);
    }

    // The ground round the court: old paving.
    box(g, 0, 318, 1280, 402, grad(g, 0, 318, 0, 720, night ? [[0, '#342c4a'], [1, '#1b1730']] : [[0, '#a3766a'], [1, '#64475a']]));
    g.strokeStyle = night ? 'rgba(140,130,190,0.14)' : 'rgba(60,30,50,0.22)';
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
    speckle(g, R, 700, 0, 320, 1280, 400, ['rgba(255,225,200,0.1)', 'rgba(20,8,30,0.16)'], 3);
    court(g, R, night);
    patioThings(g, R, night);

    // string lights from tree to flowers
    for (const s of STRINGS) {
      line(g, bulbsOn(s, 40), 'rgba(24,12,30,0.85)', 1.4);
      for (const b of bulbsOn(s, s.n)) {
        box(g, b[0] - 1.6, b[1], 3.2, 3.5, '#241626');
        glow(g, b[0], b[1] + 6, night ? 17 : 11, '255,190,100', night ? 0.6 : 0.42);
        ell(g, b[0], b[1] + 6, 2.6, 3.3, '#fff0bd');
      }
    }
    if (night) floodlights(g);
    vignette(g, night ? 0.5 : 0.36);
  }

  const STRINGS = [
    { a: [104, 168], b: [640, 178], sag: 34, n: 15 },
    { a: [640, 178], b: [1232, 150], sag: 40, n: 16 },
  ];
  const bulbsOn = (s, n) => {
    const out = [];
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      out.push([FS.lerp(s.a[0], s.b[0], t), FS.lerp(s.a[1], s.b[1], t) + s.sag * 4 * t * (1 - t)]);
    }
    return out;
  };

  // A band of buildings. o: base, lo, hi (heights), w, walls, lit, roofs, tall: [[x, height]]
  function city(g, R, night, o) {
    const block = (x, w, h, c) => {
      const top = o.base - h;
      box(g, x, top, w, h, c);
      // the side away from the light
      box(g, x + w * 0.72, top, w * 0.28, h, night ? 'rgba(4,4,20,0.34)' : 'rgba(58,22,66,0.3)');
      box(g, x, top, w, 2, night ? 'rgba(150,160,230,0.3)' : 'rgba(255,222,176,0.75)');
      box(g, x, top, 1.6, h, night ? 'rgba(150,160,230,0.14)' : 'rgba(255,206,160,0.45)');
      const step = o.roofs ? 10 : 7;
      for (let yy = top + 5; yy < o.base - 4; yy += step) {
        for (let xx = x + 4; xx < x + w - 4; xx += step) {
          const k = R();
          const on = k < o.lit;
          box(g, xx, yy, o.roofs ? 4 : 2.6, o.roofs ? 5 : 2.6, on ? (k < o.lit * 0.14 ? '#bfe6ff' : '#ffd488') : night ? 'rgba(6,6,24,0.5)' : 'rgba(62,28,62,0.35)');
        }
      }
    };
    for (let x = -10; x < 1290; ) {
      const w = o.w * (0.7 + R() * 0.8);
      const h = o.lo + R() * (o.hi - o.lo);
      const c = o.walls[Math.floor(R() * o.walls.length)];
      block(x, w, h, c);
      if (o.roofs) {
        const k = R();
        const at = x + 4 + R() * Math.max(1, w - 22);
        const top = o.base - h;
        if (k < 0.3) {
          // a water tank
          box(g, at, top - 13, 15, 11, night ? '#1b2a55' : '#2f6c9c');
          box(g, at, top - 13, 15, 2.5, night ? '#33457a' : '#79b4d8');
          box(g, at + 2, top - 3, 2, 3, '#2a1b30');
          box(g, at + 11, top - 3, 2, 3, '#2a1b30');
        } else if (k < 0.55) {
          line(g, [[at, top], [at, top - 17]], 'rgba(36,18,44,0.9)', 1.2);
          line(g, [[at - 5, top - 15], [at + 5, top - 15]], 'rgba(36,18,44,0.9)', 1.2);
        } else if (k < 0.72) {
          box(g, at, top - 9, 20, 9, c);
          box(g, at - 2, top - 11, 24, 3, night ? '#3a2a4c' : '#7c3a3c');
        }
      }
      x += w + (R() < 0.3 ? 3 : 0);
    }
    for (const t of o.tall || []) {
      block(t[0], 24, t[1] + (232 - o.base) + 36, o.walls[1]);
      line(g, [[t[0] + 12, o.base - t[1] - 36], [t[0] + 12, o.base - t[1] - 48]], night ? '#4a5188' : '#6c4668', 1.5);
    }
  }

  function wall(g, R, night) {
    // the ledge the crowd stands on
    box(g, 0, 250, 1280, 68, grad(g, 0, 250, 0, 318, night ? [[0, '#3d2c50'], [1, '#2a1f3e']] : [[0, '#d9906a'], [1, '#a8604f']]));
    box(g, 0, 248, 1280, 7, night ? '#5a4a74' : '#f2bd8c');
    box(g, 0, 255, 1280, 3, 'rgba(40,10,30,0.4)');
    // a painted band of hills and sun along the whole wall
    const hills = [[0, 302], [110, 284], [190, 296], [330, 272], [470, 298], [610, 282], [760, 300], [900, 276], [1050, 298], [1170, 280], [1280, 292]];
    poly(g, hills.concat([[1280, 318], [0, 318]]), night ? '#1f3044' : '#4c7565');
    poly(g, hills.map((p) => [p[0], p[1] + 9]).concat([[1280, 318], [0, 318]]), night ? '#182439' : '#3a5a55');
    // the mural: a row of barajitas, and one still missing
    for (const q of [[186, 'ball', -0.05], [232, 'sierra', 0.04], [278, 'car', -0.03], [392, 'bird', 0.06], [438, 'mango', -0.04], [812, 'bolt', 0.04], [858, 'falls', -0.05], [904, '', 0.03], [1018, 'bird', -0.06], [1064, 'sierra', 0.03]]) sticker(g, q[0], 285, q[2], q[1], night);
    // the name of the place, hand painted
    g.save();
    g.translate(618, 284);
    g.rotate(-0.015);
    g.font = 'italic bold 38px "Trebuchet MS", "Segoe UI", Arial, sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.lineJoin = 'round';
    g.strokeStyle = night ? '#171029' : '#5a2740';
    g.lineWidth = 8;
    g.strokeText('EL PATIO', 0, 0);
    g.fillStyle = night ? '#c9a875' : '#ffe0a3';
    g.fillText('EL PATIO', 0, 0);
    line(g, [[-92, 22], [-30, 26], [40, 20], [94, 24]], night ? '#6a3f5e' : '#e4572e', 4);
    g.restore();
    // chips, drips and old paint
    speckle(g, R, 420, 0, 258, 1280, 58, ['rgba(255,235,210,0.14)', 'rgba(30,8,30,0.2)'], 2.4);
    box(g, 0, 312, 1280, 6, night ? '#171127' : '#6a3d4a');
  }

  function court(g, R, night) {
    const W = FS.PITCH.w;
    const H = FS.PITCH.h;
    // a painted kerb just outside the lines
    quad(g, -22, -10, W + 22, H + 12, night ? '#251b3a' : '#5c3c50');
    pitchPath(g);
    g.fillStyle = grad(g, 0, 318, 0, 650, night ? [[0, '#8a4a50'], [1, '#6e3a4c']] : [[0, '#a96458'], [1, '#955152']]);
    g.fill();
    g.save();
    pitchPath(g);
    g.clip();
    for (let i = 1; i < 8; i += 2) quad(g, (i * W) / 8, 0, ((i + 1) * W) / 8, H, 'rgba(255,226,200,0.035)');
    const area = night ? '#2c4a58' : '#42685c';
    quad(g, 0, H / 2 - 155, 150, H / 2 + 155, area);
    quad(g, W - 150, H / 2 - 155, W, H / 2 + 155, area);
    // the middle: a faded mango sun
    g.beginPath();
    arc(g, W / 2, H / 2, 72, 0, TAU);
    g.fillStyle = 'rgba(238,166,88,0.3)';
    g.fill();
    speckle(g, R, 1500, 80, 318, 1120, 334, ['rgba(255,230,210,0.09)', 'rgba(40,6,24,0.14)'], 2.6);
    // worn paint and a few cracks
    for (let i = 0; i < 16; i++) {
      const p = pr(R() < 0.5 ? 70 + R() * 170 : R() * W, R() * H);
      ell(g, p.x, p.y, 18 + R() * 40, 5 + R() * 9, 'rgba(226,190,170,0.07)', R() - 0.5);
    }
    for (let i = 0; i < 8; i++) {
      let x = 180 + R() * 920;
      let y = 340 + R() * 290;
      const pts = [[x, y]];
      for (let j = 0; j < 5; j++) pts.push([(x += R() * 36 - 12), (y += R() * 20 - 9)]);
      line(g, pts, 'rgba(46,12,30,0.26)', 1.2);
    }
    if (night) {
      for (const x of [330, 950]) glow(g, x, 452, 390, '255,214,160', 0.24, 0.55);
      box(g, 0, 318, 1280, 334, grad(g, 0, 318, 0, 660, [[0, 'rgba(10,6,34,0)'], [1, 'rgba(10,6,34,0.22)']]));
    } else {
      // low sun from the left, and the long shadow of the mango
      glow(g, 170, 370, 560, '255,196,120', 0.2, 0.5);
      poly(g, [[190, 318], [360, 318], [300, 352], [250, 366], [190, 392], [150, 400]], 'rgba(48,20,62,0.16)');
      for (const q of [[350, 334, 40, 10], [300, 362, 34, 9], [398, 322, 30, 7]]) ell(g, q[0], q[1], q[2], q[3], 'rgba(48,20,62,0.13)', -0.3);
    }
    g.restore();
    markings(g, night ? '#f4e8d8' : '#fbe9cc', 3.5);
  }

  // What stands round the court: the kiosk, pots, a bench, a crate of mangoes.
  function patioThings(g, R, night) {
    const ink = night ? '#171029' : '#3a1f30';
    // the kiosk on the corner
    ell(g, 86, 356, 84, 11, 'rgba(20,6,30,0.35)');
    box(g, 20, 270, 118, 86, night ? '#1e4a56' : '#2f7c78');
    box(g, 112, 270, 26, 86, 'rgba(10,4,30,0.25)');
    box(g, 30, 282, 92, 38, ink);
    box(g, 33, 285, 86, 32, grad(g, 0, 285, 0, 317, [[0, '#ffd98c'], [1, '#e08a4a']]));
    glow(g, 76, 300, night ? 130 : 66, '255,196,110', night ? 0.42 : 0.28);
    // somebody inside, jars, and packets of stickers on a string
    ell(g, 54, 303, 8, 9, '#6e3f34');
    ell(g, 54, 318, 15, 11, ink);
    for (let i = 0; i < 4; i++) {
      box(g, 72 + i * 11, 304, 8, 13, ['#c2425a', '#e9a23c', '#5b9a68', '#8a63a8'][i]);
      box(g, 73 + i * 11, 301, 6, 3, '#f3e4c8');
    }
    line(g, [[33, 290], [119, 292]], ink, 1);
    for (let i = 0; i < 7; i++) box(g, 37 + i * 12, 290, 8, 11, ['#f3e4c8', '#e4572e', '#3ddc97', '#ffd36b'][i % 4]);
    box(g, 24, 318, 108, 8, night ? '#4a3550' : '#c98a5a');
    for (let i = 0; i < 6; i++) box(g, 30 + i * 18, 330, 12, 20, 'rgba(255,240,220,0.1)');
    ell(g, 78, 341, 10, 10, '#f3e4c8');
    poly(g, [[78, 336], [83, 340], [81, 346], [75, 346], [73, 340]], ink);
    // striped awning
    for (let i = 0; i < 8; i++) {
      const c = i % 2 ? (night ? '#9a8a94' : '#fbeacb') : night ? '#8a3048' : '#d9484e';
      poly(g, [[22 + i * 14.6, 256], [36.6 + i * 14.6, 256], [34 + i * 16.4, 276], [17.6 + i * 16.4, 276]], c);
      ell(g, 25.8 + i * 16.4, 276, 8.2, 5, c);
    }
    box(g, 22, 252, 117, 5, ink);
    // pots along the right, a bench, a crate of mangoes
    const pot = (x, y, s) => {
      ell(g, x, y + 2, 20 * s, 5 * s, 'rgba(20,6,30,0.35)');
      poly(g, [[x - 14 * s, y - 22 * s], [x + 14 * s, y - 22 * s], [x + 10 * s, y], [x - 10 * s, y]], night ? '#5a2e3e' : '#c2603e');
      box(g, x - 16 * s, y - 26 * s, 32 * s, 6 * s, night ? '#74404c' : '#dc7c50');
      for (let i = 0; i < 9; i++) {
        const a = -Math.PI + 0.25 + (i / 8) * (Math.PI - 0.5);
        ell(g, x + Math.cos(a) * 15 * s, y - 30 * s + Math.sin(a) * 18 * s, 14 * s, 4.5 * s, night ? (i % 2 ? '#14343a' : '#1d4648') : i % 2 ? '#2b6a44' : '#4a8c4a', a);
      }
    };
    pot(1218, 392, 1);
    pot(1250, 424, 0.85);
    pot(34, 610, 1.15);
    ell(g, 1228, 594, 52, 9, 'rgba(20,6,30,0.35)');
    for (const x of [1192, 1256]) box(g, x, 568, 7, 26, ink);
    box(g, 1182, 560, 92, 10, night ? '#4a3348' : '#a86a48');
    box(g, 1182, 546, 92, 8, night ? '#3d2a40' : '#8e5640');
    box(g, 30, 480, 42, 26, night ? '#4a3040' : '#8e5640');
    line(g, [[30, 493], [72, 493]], ink, 2);
    for (let i = 0; i < 9; i++) ell(g, 36 + (i % 5) * 8 + (i > 4 ? 4 : 0), 478 - (i > 4 ? 7 : 0), 5, 6, night ? '#9a6a34' : i % 3 ? '#f6a52c' : '#e9c23c', 0.4);
    // a ball somebody forgot
    ell(g, 1210, 502, 12, 4, 'rgba(20,6,30,0.4)');
    ell(g, 1210, 492, 11, 11, night ? '#b9b4c8' : '#f7ecd8');
    poly(g, [[1210, 486], [1215, 490], [1213, 496], [1207, 496], [1205, 490]], ink);
  }

  function floodlights(g) {
    for (const [x, d] of [[154, 1], [1108, -1]]) {
      box(g, x - 3, 120, 6, 198, '#2a2c4a');
      box(g, x - 3, 120, 2, 198, '#565c8a');
      line(g, [[x, 140], [x + d * 16, 124]], '#2a2c4a', 3);
      box(g, x - 18, 106, 36 , 15, '#22243e');
      for (let i = 0; i < 3; i++) ell(g, x - 11 + i * 11, 119, 4.6, 3.4, '#fff8e0');
      poly(g, [[x - 14, 122], [x + 14, 122], [x + d * 300 + 120, 420], [x + d * 300 - 140, 420]], grad(g, 0, 122, 0, 420, [[0, 'rgba(255,236,196,0.17)'], [1, 'rgba(255,236,196,0)']]));
      glow(g, x, 118, 80, '255,240,205', 0.55);
    }
  }

  // ---------------------------------------------------------------- Canaima, the falls
  // Where the water leaves the tepui and where it is lost in its own spray.
  const FALLS = { x: 1062, top: 47, foot: 208 };
  const fallsX = (y) => FALLS.x + Math.sin((y - FALLS.top) / 42) * 2.4 + ((y - FALLS.top) / 140) * 5;

  const BIG = [[826, 224], [868, 180], [888, 146], [895, 100], [886, 72], [896, 48], [920, 40], [956, 46], [990, 31], [1030, 38], [1050, 34], [1056, 47], [1070, 48], [1078, 32], [1126, 27], [1180, 35], [1214, 23], [1280, 30], [1280, 224]];
  const LEFT = [[40, 214], [96, 176], [112, 142], [116, 116], [132, 108], [180, 112], [214, 102], [276, 106], [292, 118], [298, 150], [318, 182], [372, 214]];

  function tepui(g, R, shape, o) {
    poly(g, shape, grad(g, 0, o.top, 0, 215, o.body));
    g.save();
    poly(g, shape);
    g.clip();
    // the sheer walls, in ribs: one side of each catches the dawn
    const x0 = Math.min(...shape.map((p) => p[0]));
    const x1 = Math.max(...shape.map((p) => p[0]));
    for (let x = x0; x < x1; x += o.rib * (0.6 + R())) {
      const w = o.rib * (0.25 + R() * 0.7);
      const y1 = o.top + 62 + R() * 62;
      poly(g, [[x, o.top - 14], [x + w * 0.5, o.top - 14], [x + w * 0.3 + (R() - 0.5) * 8, y1], [x - w * 0.15, y1 + 8]], o.lit);
      poly(g, [[x + w * 0.5, o.top - 14], [x + w * 1.2, o.top - 14], [x + w * 1.1 + (R() - 0.5) * 8, y1 + 20], [x + w * 0.3, y1]], o.shade);
    }
    // ledges, and the green that holds on to them
    for (let i = 0; i < o.ledges; i++) {
      const x = x0 + R() * (x1 - x0);
      const y = o.top + 26 + R() * 96;
      line(g, [[x, y], [x + 12 + R() * 26, y + (R() - 0.5) * 3]], o.ledge, 1.4);
      if (R() < 0.55) for (let k = 0; k < 3; k++) ell(g, x + 4 + k * 6, y - 1, 4, 2.4, o.green);
    }
    // beds of rock lying flat
    for (let y = o.top + 20; y < o.top + 120; y += 13 + R() * 16) {
      for (let x = x0 + R() * 40; x < x1; x += 40 + R() * 90) box(g, x, y + (R() - 0.5) * 6, 16 + R() * 54, 1.2 + R() * 2.4, R() < 0.5 ? o.lit : o.shade);
    }
    // the talus below, covered in forest
    for (let i = 0; i < o.trees; i++) {
      const x = x0 + R() * (x1 - x0);
      const y = 168 + R() * 56;
      ell(g, x, y, 5 + R() * 7, 4 + R() * 4, R() < 0.5 ? o.green : o.green2);
    }
    g.restore();
    line(g, shape.slice(o.rim[0], o.rim[1]), o.rimColor, o.rimWidth);
  }

  // Lumps of treetops along a line, all one colour with a lit edge.
  function canopy(g, R, y, amp, fill, lit, r) {
    for (let x = -20; x < 1300; x += r * (0.55 + R() * 0.5)) {
      const h = y + Math.sin(x / 130) * amp + Math.sin(x / 47) * amp * 0.5 + (R() - 0.5) * amp;
      const s = r * (0.6 + R() * 0.7);
      // now and then one that stands above the rest
      if (R() < 0.07) {
        ell(g, x, h - s, s * 1.1, s * 0.75, lit);
        ell(g, x + 1, h - s + 2, s * 1.1, s * 0.75, fill);
        box(g, x - 1.5, h - s, 3, s + 4, fill);
      }
      ell(g, x, h, s, s * 0.7, lit);
      ell(g, x + 1, h + 1.8, s, s * 0.7, fill);
      box(g, x - s, h + 2, s * 2, 30, fill);
      for (let k = 0; k < 3; k++) ell(g, x - s * 0.6 + R() * s * 1.2, h + 1 + R() * s * 0.8, 2.6, 1.8, R() < 0.5 ? lit : 'rgba(10,30,36,0.35)');
    }
  }
  // Mist lying in the valley.
  function mist(g, y, h, c, a) {
    box(g, 0, y - h, 1280, h * 2, grad(g, 0, y - h, 0, y + h, [[0, rgb(c, 0)], [0.55, rgb(c, a)], [1, rgb(c, 0)]]));
  }

  // A moriche palm: a tall thin trunk and a crown of fans.
  function moriche(g, R, x, foot, top, lean, dark, mid, lit) {
    const tx = x + lean;
    g.strokeStyle = dark;
    g.lineWidth = 7;
    g.beginPath();
    g.moveTo(x, foot);
    g.quadraticCurveTo(x - lean * 0.2, (foot + top) / 2, tx, top);
    g.stroke();
    line(g, [[x - 2, foot], [x - lean * 0.1 - 2, (foot + top) / 2]], 'rgba(255,190,150,0.3)', 1.5);
    const fan = (a, len, c) => {
      const fx = tx + Math.cos(a) * len;
      const fy = top + Math.sin(a) * len * 0.78 + (Math.cos(a) * Math.cos(a) * len) / 5;
      line(g, [[tx, top], [fx, fy]], c, 2.2);
      for (let i = -6; i <= 6; i++) {
        const b = a + i * 0.17;
        const l = len * (0.62 - Math.abs(i) * 0.025) * (0.85 + R() * 0.3);
        poly(g, [[fx - 1.5, fy], [fx + Math.cos(b) * l, fy + Math.sin(b) * l + l * 0.34], [fx + 1.5, fy + 1.5]], c);
      }
    };
    const len = 30 + (foot - top) * 0.07;
    // the old brown fronds hang
    fan(Math.PI / 2 + 0.7, len * 0.62, '#6a4a48');
    fan(Math.PI / 2 - 0.6, len * 0.55, '#7a5648');
    for (const q of [[-2.95, dark], [-0.2, dark], [-2.3, mid], [-0.85, mid], [-1.7, lit], [-1.25, mid], [2.75, dark], [0.45, mid]]) fan(q[0], len, q[1]);
    ell(g, tx, top + 3, 8, 7, dark);
    for (let i = 0; i < 7; i++) ell(g, tx - 6 + R() * 12, top + 8 + R() * 8, 3, 3.6, '#a4522e');
  }

  function canaima(g, R) {
    box(g, 0, 0, 1280, 330, grad(g, 0, 0, 0, 215, [[0, '#35406f'], [0.3, '#76639a'], [0.55, '#d8859c'], [0.78, '#ffb592'], [1, '#ffe6b4']]));
    // the sun, just coming up between the mountains
    glow(g, 800, 176, 380, '255,214,140', 0.8);
    glow(g, 800, 180, 110, '255,246,206', 0.9);
    ell(g, 800, 180, 27, 27, '#fff6d4');
    for (let i = 0; i < 9; i++) {
      const a = -Math.PI + 0.2 + i * 0.34;
      poly(g, [[800, 180], [800 + Math.cos(a - 0.035) * 620, 180 + Math.sin(a - 0.035) * 620], [800 + Math.cos(a + 0.035) * 620, 180 + Math.sin(a + 0.035) * 620]], 'rgba(255,226,180,0.07)');
    }
    for (const c of [[110, 34, 170, 6], [240, 58, 110, 4], [60, 82, 90, 4], [720, 112, 190, 5], [600, 138, 150, 4], [930, 24, 160, 5], [1200, 18, 120, 6], [430, 30, 120, 5]]) {
      ell(g, c[0], c[1], c[2], c[3], 'rgba(122,82,140,0.5)');
      ell(g, c[0] - 10, c[1] + c[3] * 0.6, c[2] * 0.8, c[3] * 0.45, 'rgba(255,196,160,0.85)');
    }

    // far tepuis, pale in the distance
    poly(g, [[360, 216], [408, 186], [420, 148], [446, 143], [520, 147], [538, 160], [556, 192], [620, 216]], '#b58aa8');
    line(g, [[420, 148], [446, 143], [520, 147], [538, 160]], 'rgba(255,214,190,0.8)', 1.5);
    poly(g, [[560, 216], [640, 188], [652, 166], [700, 160], [730, 164], [742, 190], [790, 216]], '#c89aae');
    mist(g, 200, 24, '255,222,206', 0.75);

    // the left tepui
    tepui(g, R, LEFT, { top: 104, body: [[0, '#806286'], [0.55, '#6c5c84'], [1, '#55667a']], lit: 'rgba(255,184,150,0.24)', shade: 'rgba(52,38,88,0.34)', rib: 19, ledges: 24, ledge: 'rgba(52,38,80,0.45)', green: '#4d6a70', green2: '#64788a', trees: 80, rim: [3, 11], rimColor: 'rgba(255,206,170,0.95)', rimWidth: 2 });
    mist(g, 192, 22, '255,214,204', 0.62);

    // the great one, and the water off it
    tepui(g, R, BIG, { top: 28, body: [[0, '#6a4a6e'], [0.3, '#57436c'], [0.75, '#41456a'], [1, '#2f4f5c']], lit: 'rgba(255,158,124,0.3)', shade: 'rgba(30,22,62,0.4)', rib: 23, ledges: 60, ledge: 'rgba(30,22,56,0.55)', green: '#30564f', green2: '#41685c', trees: 190, rim: [2, 18], rimColor: '#ffc7a0', rimWidth: 2.6 });
    // the forest on its flat top
    for (let x = 902; x < 1280; x += 7 + R() * 9) {
      const y = heightAt(BIG.slice(5, 18), x);
      if (Math.abs(x - FALLS.x) < 9) continue;
      ell(g, x, y + 1, 4 + R() * 4, 2 + R() * 2.6, '#2f4a54');
    }
    // the sheer left face, lit by the sunrise
    poly(g, [[886, 72], [896, 48], [914, 42], [909, 90], [914, 138], [892, 176], [868, 180], [888, 146], [895, 100]], 'rgba(255,170,128,0.55)');
    // the alcove the water has cut, so that it shows
    poly(g, [[1042, 40], [1082, 38], [1092, 100], [1104, 192], [1022, 196], [1034, 108]], grad(g, 0, 40, 0, 195, [[0, 'rgba(22,14,44,0.62)'], [1, 'rgba(22,14,44,0.2)']]));
    waterfall(g, R);

    // forest, far to near, with mist between
    canopy(g, R, 209, 5, '#56627f', '#86789a', 10);
    mist(g, 214, 13, '255,216,204', 0.62);
    canopy(g, R, 222, 5, '#31545e', '#52707a', 11);
    mist(g, 227, 11, '248,212,206', 0.55);
    canopy(g, R, 233, 4, '#1c3b3f', '#356152', 12);
    // spray at the foot of the fall, over the trees
    glow(g, FALLS.x + 4, FALLS.foot + 4, 82, '255,240,234', 0.85, 0.46);
    glow(g, FALLS.x - 26, FALLS.foot + 14, 56, '255,232,226', 0.55, 0.4);
    glow(g, FALLS.x + 46, FALLS.foot + 12, 48, '255,232,226', 0.5, 0.4);

    river(g, R);

    // palms frame the two ends
    moriche(g, R, 158, 304, 176, 16, '#213c46', '#2f5250', '#587a5a');
    moriche(g, R, 44, 318, 92, 10, '#132c34', '#1e4440', '#52794a');
    moriche(g, R, 104, 312, 140, -14, '#173440', '#264c48', '#668452');
    moriche(g, R, 1214, 308, 190, -12, '#213c46', '#2f5250', '#587a5a');
    moriche(g, R, 1258, 318, 112, 4, '#132c34', '#1e4440', '#52794a');

    bank(g, R);
    grass(g, R);
    vignette(g, 0.3);
  }

  function waterfall(g, R) {
    const path = (w0, w1, color) => {
      const left = [];
      const right = [];
      for (let y = FALLS.top; y <= FALLS.foot; y += 7) {
        const k = (y - FALLS.top) / (FALLS.foot - FALLS.top);
        const w = FS.lerp(w0, w1, k * k);
        left.push([fallsX(y) - w / 2, y]);
        right.unshift([fallsX(y) + w / 2, y]);
      }
      poly(g, left.concat(right), color);
    };
    path(12, 42, 'rgba(226,238,255,0.18)');
    path(7, 23, 'rgba(232,242,255,0.42)');
    path(4, 10, grad(g, 0, FALLS.top, 0, FALLS.foot, [[0, '#ffffff'], [0.7, '#fbfdff'], [1, 'rgba(255,255,255,0.5)']]));
    // the lip, and water coming apart into threads
    ell(g, FALLS.x, FALLS.top + 1, 6, 2.4, '#ffffff');
    for (let i = 0; i < 90; i++) {
      const k = 0.2 + R() * 0.8;
      const y = FALLS.top + (FALLS.foot - FALLS.top) * k;
      const x = fallsX(y) + (R() - 0.5) * 26 * k * k;
      line(g, [[x, y], [x + 0.6, y + 3 + R() * 10]], 'rgba(255,255,255,' + (0.15 + R() * 0.35).toFixed(2) + ')', 1);
    }
    // a second, thinner thread beside it
    line(g, [[1116, 33], [1118, 80], [1122, 122]], 'rgba(240,248,255,0.55)', 1.2);
  }

  function river(g, R) {
    // the water holds the sky
    box(g, 0, 236, 1280, 68, grad(g, 0, 236, 0, 304, [[0, '#e9a89a'], [0.35, '#c58aa4'], [0.7, '#6f6c98'], [1, '#2f4a68']]));
    // the far bank's dark edge
    for (let x = -10; x < 1300; x += 9 + R() * 12) ell(g, x, 236 + R() * 2, 8 + R() * 10, 3 + R() * 3, '#1d3e40');
    g.save();
    g.beginPath();
    g.rect(0, 238, 1280, 66);
    g.clip();
    // the mountains upside down, broken by the current
    const flip = (shape, color) => poly(g, shape.map((p) => [p[0], 240 + (224 - p[1]) * 0.42]), color);
    flip(BIG, 'rgba(46,44,88,0.6)');
    flip(LEFT, 'rgba(84,62,112,0.42)');
    glow(g, 800, 258, 90, '255,232,180', 0.75, 0.5);
    for (let y = 240; y < 292; y += 3.4) {
      const k = R();
      line(g, [[fallsX(120) - 6 + (k - 0.5) * 9, y], [fallsX(120) + 4 + (k - 0.5) * 9, y]], 'rgba(255,250,246,' + (0.75 - (y - 240) / 100).toFixed(2) + ')', 1.6);
    }
    for (let i = 0; i < 150; i++) {
      const y = 241 + R() * 56;
      const x = R() * 1280;
      line(g, [[x, y], [x + 8 + R() * 34, y]], R() < 0.55 ? 'rgba(255,224,200,0.32)' : 'rgba(30,40,84,0.3)', 1.2);
    }
    g.restore();
    // a curiara tied up, and a sandbar
    ell(g, 300, 272, 56, 4, 'rgba(20,24,50,0.45)');
    poly(g, [[244, 259], [270, 268], [334, 268], [362, 258], [346, 272], [266, 273]], '#4a2c34');
    line(g, [[244, 259], [270, 267], [334, 267], [362, 258]], '#e0946c', 1.8);
    line(g, [[352, 240], [346, 270]], '#3a2230', 2);
  }

  // The near bank: grass, and a low wooden rail to lean on.
  function bank(g, R) {
    const edge = [[0, 290], [130, 284], [280, 294], [470, 288], [640, 296], [820, 288], [990, 294], [1160, 283], [1280, 289]];
    poly(g, edge.concat([[1280, 320], [0, 320]]), grad(g, 0, 284, 0, 320, [[0, '#46704a'], [1, '#2c4c3c']]));
    for (let i = 0; i < 260; i++) {
      const x = R() * 1280;
      const y = heightAt(edge, x) + R() * 6;
      line(g, [[x, y + 3], [x + (R() - 0.5) * 6, y - 3 - R() * 6]], R() < 0.4 ? '#8aa856' : '#3d6844', 1.4);
    }
    for (let x = 14; x < 1280; x += 58) {
      box(g, x, 292, 8, 25, '#6e4636');
      box(g, x, 292, 2.5, 25, '#c98e68');
      box(g, x - 1, 290, 10, 3.5, '#e0a67a');
    }
    for (const y of [296, 307]) {
      box(g, 0, y, 1280, 4.5, '#83553e');
      box(g, 0, y, 1280, 1.5, '#e3a87c');
    }
  }

  function grass(g, R) {
    const W = FS.PITCH.w;
    const H = FS.PITCH.h;
    box(g, 0, 317, 1280, 403, grad(g, 0, 317, 0, 720, [[0, '#48704a'], [1, '#22403a']]));
    speckle(g, R, 900, 0, 320, 1280, 400, ['rgba(190,214,120,0.18)', 'rgba(8,30,30,0.24)'], 3.4);
    quad(g, -22, -10, W + 22, H + 12, '#3d6a45');
    pitchPath(g);
    g.fillStyle = grad(g, 0, 318, 0, 650, [[0, '#6d9a5c'], [0.45, '#57894f'], [1, '#427446']]);
    g.fill();
    g.save();
    pitchPath(g);
    g.clip();
    for (let i = 0; i < 10; i += 2) quad(g, (i * W) / 10, 0, ((i + 1) * W) / 10, H, 'rgba(230,246,190,0.07)');
    // short blades, smaller the further off
    for (let i = 0; i < 2600; i++) {
      const x = 90 + R() * 1100;
      const y = 319 + R() * 330;
      const h = 2 + ((y - 318) / 332) * 3;
      line(g, [[x, y], [x + (R() - 0.5) * 2, y - h]], R() < 0.5 ? 'rgba(196,222,130,0.22)' : 'rgba(18,56,40,0.22)', 1);
    }
    // bare earth where the keepers stand
    for (const x of [40, W - 40]) {
      const p = pr(x, H / 2);
      ell(g, p.x + (x < W / 2 ? 12 : -12), p.y, 30 * p.s, 9 * p.s, 'rgba(196,160,112,0.2)');
    }
    // first light, from the falls
    glow(g, 960, 330, 620, '255,196,150', 0.22, 0.5);
    box(g, 0, 318, 1280, 60, grad(g, 0, 318, 0, 378, [[0, 'rgba(255,214,200,0.16)'], [1, 'rgba(255,214,200,0)']]));
    g.restore();
    markings(g, '#f7f1da', 3.5);

    // river stones, ferns and small flowers round the edges
    const stone = (x, y, s) => {
      ell(g, x, y + 4 * s, 22 * s, 6 * s, 'rgba(8,24,30,0.4)');
      ell(g, x, y - 3 * s, 19 * s, 11 * s, '#6c6480');
      ell(g, x - 4 * s, y - 7 * s, 11 * s, 5 * s, '#c29a9c');
    };
    const fern = (x, y, s) => {
      for (let i = 0; i < 7; i++) {
        const a = -Math.PI + 0.3 + i * 0.42;
        for (let k = 1; k <= 5; k++) ell(g, x + Math.cos(a) * k * 9 * s, y + Math.sin(a) * k * 8 * s + k * k * 1.1 * s, (7 - k) * 1.5 * s, (7 - k) * 0.6 * s, i % 2 ? '#1c4a3c' : '#316a44', a);
      }
    };
    stone(44, 420, 1);
    stone(72, 434, 0.6);
    stone(1236, 456, 1.2);
    stone(1204, 470, 0.55);
    stone(40, 590, 0.8);
    fern(18, 372, 0.8);
    fern(1262, 380, 0.85);
    fern(14, 640, 1.25);
    fern(1264, 628, 1.25);
    fern(1232, 700, 1);
    fern(52, 704, 1);
    for (let i = 0; i < 70; i++) {
      const left = R() < 0.5;
      const y = 340 + R() * 370;
      const x = left ? R() * Math.max(20, 190 - (y - 318) * 0.34) : 1280 - R() * Math.max(20, 190 - (y - 318) * 0.34);
      ell(g, x, y, 2.6, 2, ['#ffd36b', '#ff8fa8', '#fff1e0'][Math.floor(R() * 3)]);
    }
  }

  // ---------------------------------------------------------------- Mérida, the last station
  // The line up the mountain: out of the station, over the pylon, into the cloud.
  const LIFT = [[150, 196], [520, 128], [930, 52]];
  const liftAt = (x) => heightAt(LIFT, x) + Math.sin(((x - 150) / (x < 520 ? 370 : 410)) * Math.PI) * (x < 520 ? 7 : -5);

  // A snowy range: the tops catch the last light on their left. pts: [x, y], high ones are peaks
  function range(g, R, pts, body, snow, shade, deep) {
    const crest = ridge(R, pts, 13, 3);
    poly(g, crest.concat([[1300, 320], [-20, 320]]), body);
    for (let i = 1; i < pts.length - 1; i++) {
      const [x, y] = pts[i];
      const a = pts[i - 1];
      const b = pts[i + 1];
      if (y > a[1] || y > b[1]) continue;
      const lx = x + (a[0] - x) * 0.42;
      const rx = x + (b[0] - x) * 0.42;
      const ly = y + (a[1] - y) * 0.42;
      const ry = y + (b[1] - y) * 0.42;
      poly(g, [[x, y], [b[0], b[1]], [x + (b[0] - x) * 0.5, 320], [x + 6, 320]], deep);
      // snow, with a torn lower edge
      const left = [];
      const right = [];
      for (let k = 0; k <= 5; k++) {
        left.push([FS.lerp(lx, x + 2, k / 5), FS.lerp(ly, y + (ly - y) * 0.9, k / 5) + (k % 2 ? 9 : -3) + R() * 5]);
        right.push([FS.lerp(x + 2, rx, k / 5), FS.lerp(y + (ry - y) * 0.9, ry, k / 5) + (k % 2 ? 9 : -3) + R() * 5]);
      }
      poly(g, [[x, y]].concat(left, [[x + 3, y + 8]]), snow);
      poly(g, [[x, y]].concat(right.slice().reverse(), [[x + 3, y + 8]]), shade);
    }
  }
  // A bank of cloud lying in the valley.
  function clouds(g, R, x, y, w, h, n, a) {
    for (let i = 0; i < n; i++) {
      const k = R();
      const tone = 206 + Math.floor(R() * 40);
      ell(g, x + k * w, y + (R() - 0.5) * h - Math.sin(k * Math.PI) * h * 0.3, 26 + R() * 58, 8 + R() * 13, 'rgba(' + Math.min(255, tone + 14) + ',' + tone + ',' + Math.min(255, tone + 10) + ',' + a + ')');
    }
  }
  // A frailejón: a thick shaggy trunk, a rosette of pale furry leaves, yellow flowers.
  function frailejon(g, R, x, y, s) {
    ell(g, x, y + 2, 20 * s, 5 * s, 'rgba(18,16,44,0.4)');
    poly(g, [[x - 7 * s, y], [x - 9 * s, y - 30 * s], [x + 9 * s, y - 30 * s], [x + 7 * s, y]], '#54434c');
    for (let i = 0; i < 9; i++) line(g, [[x - 8 * s + i * 2 * s, y - 28 * s + R() * 8 * s], [x - 9 * s + i * 2.2 * s, y - 12 * s + R() * 8 * s]], i % 2 ? '#7a6560' : '#3c3140', 1.6 * s);
    for (let i = 0; i < 15; i++) {
      const a = -Math.PI - 0.35 + (i / 14) * (Math.PI + 0.7);
      ell(g, x + Math.cos(a) * 15 * s, y - 34 * s + Math.sin(a) * 15 * s, 14 * s, 3.8 * s, i % 3 === 0 ? '#7f9484' : i % 3 === 1 ? '#a9baa0' : '#c9d3b6', a);
    }
    ell(g, x, y - 35 * s, 7 * s, 5 * s, '#dbe2c4');
    for (const q of [[-9, -56], [3, -62], [12, -54]]) {
      line(g, [[x, y - 38 * s], [x + q[0] * s, y + q[1] * s]], '#8ea07e', 1.6 * s);
      ell(g, x + q[0] * s, y + q[1] * s, 4.4 * s, 3.8 * s, '#f0bb35');
      ell(g, x + q[0] * s, y + q[1] * s, 1.8 * s, 1.6 * s, '#8a4f22');
    }
  }

  function merida(g, R) {
    box(g, 0, 0, 1280, 330, grad(g, 0, 0, 0, 236, [[0, '#1a2858'], [0.4, '#40659f'], [0.72, '#c996ab'], [0.9, '#f6b9a0'], [1, '#ffdcb2']]));
    for (let i = 0; i < 90; i++) box(g, R() * 1280, R() * 96, 1.5, 1.5, 'rgba(255,248,235,' + (0.25 + R() * 0.55).toFixed(2) + ')');
    // a thin moon
    glow(g, 236, 52, 60, '255,240,215', 0.35);
    ell(g, 236, 52, 17, 17, '#fff3d8');
    ell(g, 244, 47, 15, 15, '#2c447e');
    range(g, R, [[-20, 176], [90, 118], [190, 158], [316, 92], [430, 152], [560, 120], [668, 158], [800, 96], [930, 150], [1080, 104], [1190, 146], [1300, 120]], '#7576a6', '#f3dfe2', '#bcb3d6', 'rgba(40,36,96,0.16)');
    mist(g, 176, 30, '250,206,200', 0.4);
    range(g, R, [[-20, 214], [120, 176], [260, 206], [420, 150], [560, 208], [740, 168], [860, 190], [1010, 34], [1130, 142], [1186, 118], [1300, 196]], '#3a4874', '#fff7ef', '#aebee2', 'rgba(20,20,64,0.26)');
    // the cloud the whole place floats on
    clouds(g, R, -40, 226, 1360, 34, 120, 0.42);
    mist(g, 236, 34, '255,226,214', 0.55);

    // the pylon and its two cables
    for (const d of [0, 8]) {
      const pts = [];
      for (let x = 150; x <= 930; x += 20) pts.push([x, liftAt(x) + d]);
      line(g, pts, '#2a2140', 1.7);
    }
    for (const x of [-15, 15]) line(g, [[520 + x, 252], [520 + x * 0.3, 122]], '#2a2140', 4);
    for (let y = 146; y < 244; y += 20) {
      const k = (y - 122) / 130;
      line(g, [[520 - 4.5 - 10.5 * k, y], [520 + 4.5 + 10.5 * k, y + 14]], '#2a2140', 1.7);
      line(g, [[520 + 4.5 + 10.5 * k, y], [520 - 4.5 - 10.5 * k, y + 14]], '#2a2140', 1.7);
    }
    box(g, 500, 121, 40, 7, '#2a2140');
    // where it goes in: cloud round the summit
    clouds(g, R, 850, 66, 150, 24, 14, 0.4);

    // the station: stone below, timber above, a tin roof, light in every window
    box(g, 0, 150, 168, 104, grad(g, 0, 150, 0, 254, [[0, '#7a5148'], [1, '#573a42']]));
    for (let y = 160; y < 200; y += 9) line(g, [[0, y], [168, y]], 'rgba(30,14,34,0.35)', 1.3);
    poly(g, [[-10, 154], [-10, 122], [120, 116], [196, 150], [190, 158]], '#a83c3a');
    for (let x = 0; x < 180; x += 15) line(g, [[x * 0.72, 119], [x, 153]], 'rgba(60,10,30,0.35)', 1.6);
    line(g, [[-10, 122], [120, 116], [196, 150]], '#f0dfe0', 4.5);
    glow(g, 84, 188, 130, '255,205,120', 0.42);
    for (const x of [12, 52, 92]) {
      box(g, x - 2, 170, 32, 32, '#2f2038');
      box(g, x, 172, 28, 28, '#ffdc90');
      line(g, [[x + 14, 172], [x + 14, 200]], '#2f2038', 2);
      line(g, [[x, 186], [x + 28, 186]], '#2f2038', 2);
    }
    box(g, 134, 164, 34, 90, '#2a1c36'); // the mouth the cabins leave by
    box(g, 138, 168, 30, 40, '#ffcf83');
    box(g, 4, 208, 122, 24, '#f0e3cc');
    g.fillStyle = '#8e2f35';
    g.font = 'bold 17px "Trebuchet MS", "Segoe UI", Arial, sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('LA ESTACIÓN', 65, 221);

    stoneWall(g, R);
    slabs(g, R);

    // round the court
    const drift = (x, y, w) => {
      ell(g, x, y + 3, w, w * 0.2, 'rgba(24,24,60,0.3)');
      ell(g, x, y, w, w * 0.18, '#c4d0ea');
      ell(g, x - w * 0.12, y - w * 0.04, w * 0.74, w * 0.11, '#f3f1f4');
    };
    drift(26, 402, 46);
    drift(1252, 520, 48);
    drift(18, 690, 74);
    drift(1226, 700, 90);
    frailejon(g, R, 1206, 366, 0.72);
    frailejon(g, R, 1248, 398, 0.98);
    frailejon(g, R, 1262, 470, 0.8);
    frailejon(g, R, 34, 566, 1.05);
    frailejon(g, R, 76, 634, 0.7);
    // the chocolate cart, steaming
    ell(g, 76, 372, 66, 9, 'rgba(18,14,40,0.42)');
    for (const x of [44, 108]) {
      ell(g, x, 362, 12, 12, '#2a1c36');
      ell(g, x, 362, 5, 5, '#b98a5c');
    }
    box(g, 26, 316, 100, 40, '#8e2f35');
    box(g, 26, 316, 100, 7, '#d8b98a');
    box(g, 32, 330, 88, 3, 'rgba(255,220,190,0.35)');
    for (const x of [28, 121]) box(g, x, 270, 4, 48, '#3a2540');
    for (let i = 0; i < 7; i++) poly(g, [[22 + i * 15.6, 260], [37.6 + i * 15.6, 260], [38.8 + i * 16, 276], [20 + i * 16.4, 276]], i % 2 ? '#f0e3cc' : '#c23b3b');
    glow(g, 76, 296, 70, '255,206,130', 0.5);
    ell(g, 60, 304, 17, 13, '#5c6484');
    box(g, 43, 292, 34, 5, '#8b95b8');
    for (let i = 0; i < 4; i++) box(g, 86 + i * 9, 307, 7, 9, ['#f0e3cc', '#e9a23c', '#f0e3cc', '#7fb0c8'][i]);
    vignette(g, 0.36);
  }

  // The terrace wall: mountain stone, a line of snow on top, flags along it.
  function stoneWall(g, R) {
    box(g, 0, 250, 1280, 70, '#3c3a56');
    for (let row = 0; row < 5; row++) {
      for (let x = -30 + (row % 2) * 22; x < 1290; ) {
        const w = 32 + R() * 34;
        const y = 257 + row * 12.4;
        const c = ['#6d6a86', '#7c7891', '#605e7c', '#868199', '#74687e'][Math.floor(R() * 5)];
        g.fillStyle = c;
        g.beginPath();
        g.ellipse(x + w / 2, y + 5.6, w / 2 - 1.2, 5.8, 0, 0, TAU);
        g.fill();
        box(g, x + 5, y + 1, w - 10, 9.6, c);
        box(g, x + 6, y + 1, w - 14, 1.8, 'rgba(255,224,212,0.24)');
        x += w;
      }
    }
    box(g, 0, 248, 1280, 8, '#cfd8ee');
    for (let x = 0; x < 1290; x += 16) ell(g, x + R() * 8, 254 + R() * 2, 12, 4.4, '#cfd8ee');
    box(g, 0, 247, 1280, 3, '#fbf4f2');
    // the name of the place, painted on boards
    box(g, 478, 266, 286, 40, '#2e2238');
    box(g, 481, 269, 280, 34, '#7d4f42');
    for (const y of [280, 291]) line(g, [[481, y], [761, y]], 'rgba(40,16,30,0.4)', 1.3);
    g.font = 'italic bold 25px "Trebuchet MS", "Segoe UI", Arial, sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillStyle = '#ffe6bd';
    g.fillText('ÚLTIMA CABINA', 621, 287);
    // little flags on a string
    for (const [x0, x1] of [[176, 470], [772, 1240]]) {
      const pts = [];
      const n = Math.round((x1 - x0) / 21);
      for (let i = 0; i <= n; i++) pts.push([FS.lerp(x0, x1, i / n), 262 + Math.sin((i / n) * Math.PI) * 15]);
      line(g, pts, '#2a2140', 1.3);
      for (let i = 0; i < n; i++) poly(g, [[pts[i][0] + 3, pts[i][1]], [pts[i][0] + 17, pts[i + 1][1]], [pts[i][0] + 10, pts[i][1] + 17]], ['#c23b3b', '#ffd98a', '#7fb0c8', '#e9a07c'][i % 4]);
    }
    box(g, 0, 313, 1280, 6, '#25233c');
  }

  function slabs(g, R) {
    const W = FS.PITCH.w;
    const H = FS.PITCH.h;
    box(g, 0, 317, 1280, 403, grad(g, 0, 317, 0, 720, [[0, '#5a5c78'], [1, '#34344f']]));
    speckle(g, R, 1100, 0, 320, 1280, 400, ['rgba(220,226,246,0.12)', 'rgba(18,16,44,0.24)'], 3.4);
    quad(g, -22, -10, W + 22, H + 12, '#40405e');
    pitchPath(g);
    g.fillStyle = grad(g, 0, 318, 0, 650, [[0, '#7d87a0'], [1, '#667089']]);
    g.fill();
    g.save();
    pitchPath(g);
    g.clip();
    // big flat stones, none quite the same grey
    const rows = 8;
    const cols = 14;
    for (let r = 0; r < rows; r++) {
      for (let c = -1; c < cols; c++) {
        const x = ((c + (r % 2) * 0.5) * W) / cols;
        const k = R();
        quad(g, x + 2, (r * H) / rows + 2, x + W / cols - 2, ((r + 1) * H) / rows - 2, k < 0.5 ? 'rgba(240,238,255,' + (k * 0.1).toFixed(3) + ')' : 'rgba(26,28,66,' + ((k - 0.5) * 0.16).toFixed(3) + ')');
      }
    }
    const area = 'rgba(150,62,72,0.42)';
    quad(g, 0, H / 2 - 155, 150, H / 2 + 155, area);
    quad(g, W - 150, H / 2 - 155, W, H / 2 + 155, area);
    g.beginPath();
    arc(g, W / 2, H / 2, 72, 0, TAU);
    g.fillStyle = 'rgba(240,226,236,0.13)';
    g.fill();
    speckle(g, R, 1300, 80, 318, 1120, 334, ['rgba(246,244,255,0.12)', 'rgba(20,18,50,0.15)'], 2.4);
    // the last light from the right, lamps from the left
    glow(g, 1080, 340, 560, '255,186,160', 0.17, 0.5);
    glow(g, 150, 340, 360, '255,206,130', 0.2, 0.5);
    box(g, 0, 318, 1280, 40, grad(g, 0, 318, 0, 358, [[0, 'rgba(18,16,48,0.22)'], [1, 'rgba(18,16,48,0)']]));
    g.restore();
    markings(g, '#fbf3e4', 3.5);
  }

  // ---------------------------------------------------------------- Lake Maracaibo, the pier
  const SHORE = 204;
  const HUTS = [[128, 252, 1.25, '#5a3050'], [330, 236, 0.8, '#33265c'], [1010, 238, 0.86, '#3a2a60'], [1176, 254, 1.3, '#4a2c58']];
  // Where the storm lights up: x, y, size, and the shape of its two bolts.
  const STORM = [
    { x: 566, y: 92, r: 230, bolts: [[[540, 118], [526, 142], [540, 147], [520, 172], [527, 176], [512, 203]], [[604, 116], [616, 140], [604, 146], [624, 172], [616, 177], [632, 203]]] },
    { x: 846, y: 84, r: 200, bolts: [[[826, 108], [838, 134], [824, 141], [842, 170], [834, 175], [846, 203]], [[884, 112], [872, 138], [886, 144], [868, 174], [877, 178], [866, 203]]] },
  ];

  function heap(g, R, x, y, r, body, lit) {
    for (let i = 0; i < 20; i++) {
      const a = R() * TAU;
      const d = R();
      const cx = x + Math.cos(a) * r * 1.7 * d;
      const cy = y + Math.sin(a) * r * 0.55 * d;
      const s = r * (0.28 + R() * 0.34);
      ell(g, cx, cy - 3, s, s * 0.74, lit);
      ell(g, cx, cy, s, s * 0.74, body);
    }
  }
  // A house on stilts, lights on, and itself upside down in the water.
  function hut(g, x, y, s, wall) {
    g.save();
    g.translate(x, y);
    g.scale(s, s);
    for (const px of [-34, -14, 8, 30]) {
      line(g, [[px, 0], [px + 1, 26]], '#120d2a', 4);
      line(g, [[px, 28], [px - 2, 40]], 'rgba(13,10,34,0.5)', 4);
    }
    line(g, [[-34, 4], [-14, 22], [8, 4], [30, 22]], '#120d2a', 2);
    box(g, -44, -3, 90, 6, '#120d2a');
    box(g, -32, -34, 62, 32, wall);
    for (let i = 0; i < 7; i++) line(g, [[-28 + i * 9, -34], [-28 + i * 9, -3]], 'rgba(10,6,30,0.3)', 1.2);
    poly(g, [[-44, -31], [-20, -56], [22, -56], [42, -31]], '#1c1438');
    line(g, [[-20, -56], [22, -56]], 'rgba(190,170,240,0.5)', 2);
    glow(g, 0, -18, 58, '255,196,104', 0.35);
    for (const wx of [-24, 10]) {
      box(g, wx, -25, 13, 14, '#ffc766');
      line(g, [[wx + 6.5, -25], [wx + 6.5, -11]], '#1c1438', 1.6);
      line(g, [[wx + 2, 30], [wx + 12, 30]], 'rgba(255,199,102,0.55)', 2.6);
      line(g, [[wx + 4, 36], [wx + 9, 36]], 'rgba(255,199,102,0.35)', 2.6);
    }
    box(g, -7, -20, 11, 17, '#120d2a');
    // a hammock on the porch
    g.restore();
  }

  function maracaibo(g, R) {
    box(g, 0, 0, 1280, 330, grad(g, 0, 0, 0, SHORE, [[0, '#0f0c2c'], [0.5, '#2c2560'], [0.85, '#6d4a80'], [1, '#a06a86']]));
    for (let i = 0; i < 60; i++) box(g, R() < 0.5 ? R() * 300 : 1000 + R() * 280, R() * 110, 1.4, 1.4, 'rgba(236,230,255,' + (0.2 + R() * 0.5).toFixed(2) + ')');
    // the storm that comes back every night, lit from inside
    glow(g, 700, 96, 360, '206,180,255', 0.42, 0.6);
    heap(g, R, 690, 40, 150, '#2b2356', '#55488e');
    heap(g, R, 560, 84, 104, '#372c68', '#8a76c2');
    heap(g, R, 850, 78, 98, '#332964', '#7c69b4');
    heap(g, R, 706, 108, 76, '#2a2158', '#66559f');
    heap(g, R, 1160, 60, 66, '#1d173f', '#41366f');
    heap(g, R, 120, 74, 62, '#1c163c', '#3c3268');
    glow(g, 700, 190, 420, '236,160,170', 0.3, 0.16);
    // the far shore, awake
    poly(g, ridge(R, [[-10, 200], [200, 192], [420, 199], [640, 194], [860, 200], [1080, 191], [1290, 198]], 5, 3).concat([[1290, 208], [-10, 208]]), '#1a1338');
    for (let i = 0; i < 110; i++) box(g, R() * 1280, 197 + R() * 7, 2, 2, R() < 0.8 ? '#ffca72' : '#bfe6ff');
    // water
    box(g, 0, SHORE, 1280, 116, grad(g, 0, SHORE, 0, 306, [[0, '#6b5690'], [0.35, '#352c66'], [1, '#141032']]));
    for (let i = 0; i < 230; i++) {
      const y = SHORE + 2 + R() * R() * 96;
      const x = R() * 1280;
      line(g, [[x, y], [x + 8 + R() * 36, y]], R() < 0.6 ? 'rgba(186,166,232,0.24)' : 'rgba(12,8,36,0.35)', 1.2);
    }
    for (let i = 0; i < 40; i++) {
      const x = R() * 1280;
      line(g, [[x, 207], [x + R() * 2, 212 + R() * 16]], 'rgba(255,202,114,0.22)', 2);
    }
    for (const q of HUTS) hut(g, q[0], q[1], q[2], q[3]);
    // walkway from house to house, on posts
    line(g, [[184, 254], [300, 240]], '#120d2a', 4);
    for (const x of [206, 234, 262, 290]) line(g, [[x, 256 - (x - 184) * 0.12], [x, 266 - (x - 184) * 0.1]], '#120d2a', 2.5);
    // a boat with a lamp
    ell(g, 470, 270, 52, 4, 'rgba(8,6,26,0.5)');
    poly(g, [[418, 254], [522, 254], [506, 269], [436, 269]], '#2a1c44');
    line(g, [[418, 254], [522, 254]], '#e08a5c', 2.4);
    line(g, [[500, 254], [500, 232]], '#120d2a', 2.4);
    glow(g, 500, 230, 34, '255,206,120', 0.7);
    ell(g, 500, 230, 3.6, 4.6, '#fff0c0');

    planks(g, R);

    // round the pier: lamp posts, crates, the only fan, a coil of rope, a ring
    for (const x of [38, 1242]) {
      box(g, x - 4, 226, 8, 134, '#1b1434');
      box(g, x - 4, 226, 2.5, 134, '#6a5a94');
      box(g, x - 12, 218, 24, 9, '#1b1434');
      glow(g, x, 236, 96, '255,206,128', 0.6);
      ell(g, x, 233, 8, 9, '#fff0c4');
      ell(g, x, 362, 26, 6, 'rgba(8,6,26,0.5)');
    }
    const crate = (x, y, w, h, c) => {
      ell(g, x + w / 2, y + h, w * 0.62, 6, 'rgba(8,6,26,0.45)');
      box(g, x, y, w, h, c);
      box(g, x, y, w, 3, 'rgba(255,220,180,0.35)');
      box(g, x + w * 0.76, y, w * 0.24, h, 'rgba(8,4,26,0.28)');
      for (let i = 1; i < 3; i++) line(g, [[x, y + (h * i) / 3], [x + w, y + (h * i) / 3]], 'rgba(14,8,32,0.5)', 1.6);
    };
    crate(1196, 392, 46, 34, '#7a4c4a');
    crate(1228, 414, 48, 36, '#8c5a4c');
    for (let i = 0; i < 8; i++) ell(g, 1234 + (i % 4) * 11 + (i > 3 ? 5 : 0), 413 - (i > 3 ? 7 : 0), 6, 6, i % 3 ? '#e8b23a' : '#7fae4c');
    // the fan
    ell(g, 40, 452, 26, 6, 'rgba(8,6,26,0.5)');
    box(g, 37, 412, 6, 38, '#54486e');
    ell(g, 40, 450, 18, 5, '#54486e');
    ell(g, 40, 396, 24, 24, '#2a2148');
    for (let i = 0; i < 3; i++) ell(g, 40 + Math.cos(i * 2.09) * 10, 396 + Math.sin(i * 2.09) * 10, 11, 6, '#8fb8c8', i * 2.09);
    g.strokeStyle = '#a99cc8';
    g.lineWidth = 2.4;
    for (const r of [23, 13]) {
      g.beginPath();
      g.arc(40, 396, r, 0, TAU);
      g.stroke();
    }
    ell(g, 40, 396, 4, 4, '#e8e0f4');
    g.lineWidth = 5;
    for (let i = 0; i < 3; i++) {
      g.strokeStyle = i % 2 ? '#a8845c' : '#c8a478';
      g.beginPath();
      g.ellipse(48, 636 - i * 5, 32 - i * 5, 10 - i, 0, 0, TAU);
      g.stroke();
    }
    g.lineWidth = 11;
    g.strokeStyle = '#e4573e';
    g.beginPath();
    g.ellipse(1236, 616, 28, 25, 0, 0, TAU);
    g.stroke();
    g.strokeStyle = '#f7ecd8';
    for (let i = 0; i < 4; i++) {
      g.beginPath();
      g.ellipse(1236, 616, 28, 25, 0, i * 1.571 + 0.2, i * 1.571 + 0.75);
      g.stroke();
    }
    vignette(g, 0.42);
  }

  // The deck: boards running away from you, the court painted on top, a rail to lean on.
  function planks(g, R) {
    const W = FS.PITCH.w;
    const H = FS.PITCH.h;
    // the rail at the back, with its lanterns
    box(g, 0, 302, 1280, 18, '#3c2a4a');
    for (let x = 10; x < 1280; x += 63) {
      box(g, x, 276, 8, 42, '#5e4058');
      box(g, x, 276, 2.5, 42, '#a87a80');
    }
    for (const y of [280, 294]) {
      box(g, 0, y, 1280, 5, '#75506a');
      box(g, 0, y, 1280, 1.6, '#c08e8c');
    }
    box(g, 0, 311, 1280, 8, '#1d1534');
    box(g, 0, 318, 1280, 402, grad(g, 0, 318, 0, 720, [[0, '#57405c'], [1, '#33264a']]));
    // boards, all across: wider the nearer they are
    const boards = (x0, x1, y0, y1, n) => {
      for (let i = 0; i < n; i++) {
        const a = FS.lerp(x0, x1, i / n);
        const b = FS.lerp(x0, x1, (i + 1) / n);
        const k = R();
        quad(g, a, y0, b, y1, k < 0.55 ? 'rgba(255,214,180,' + (k * 0.15).toFixed(3) + ')' : 'rgba(16,8,38,' + ((k - 0.55) * 0.34).toFixed(3) + ')');
        const p = pr(a, y0);
        const q = pr(a, y1);
        line(g, [[p.x, p.y], [q.x, q.y]], 'rgba(16,8,34,0.42)', 1.3);
        // where one board ends and the next begins
        const cut = y0 + R() * (y1 - y0);
        const c = pr(a, cut);
        const d = pr(b, cut);
        line(g, [[c.x, c.y], [d.x, d.y]], 'rgba(16,8,34,0.5)', 1.4);
        const m = pr((a + b) / 2, cut + 9);
        ell(g, m.x - 3, m.y, 1.1, 0.9, 'rgba(12,6,28,0.6)');
        ell(g, m.x + 3, m.y, 1.1, 0.9, 'rgba(12,6,28,0.6)');
      }
    };
    boards(-260, W + 260, 0, H + 130, 78);
    quad(g, -22, -10, W + 22, H + 12, 'rgba(20,10,40,0.34)');
    pitchPath(g);
    g.fillStyle = grad(g, 0, 318, 0, 650, [[0, '#a06e60'], [1, '#855656']]);
    g.fill();
    g.save();
    pitchPath(g);
    g.clip();
    boards(0, W, 0, H, 50);
    const area = 'rgba(38,112,128,0.46)';
    quad(g, 0, H / 2 - 155, 150, H / 2 + 155, area);
    quad(g, W - 150, H / 2 - 155, W, H / 2 + 155, area);
    g.beginPath();
    arc(g, W / 2, H / 2, 72, 0, TAU);
    g.fillStyle = 'rgba(255,214,90,0.2)';
    g.fill();
    speckle(g, R, 900, 80, 318, 1120, 334, ['rgba(255,226,196,0.1)', 'rgba(24,8,34,0.18)'], 2.4);
    for (const x of [120, 1160]) glow(g, x, 372, 380, '255,204,128', 0.24, 0.5);
    glow(g, 640, 330, 520, '190,170,255', 0.13, 0.35);
    g.restore();
    markings(g, '#fff0cf', 3.5);
  }

  // ---------------------------------------------------------------- El Yaque, the beach
  const TIDE = 199; // where the sky meets the sea
  // A coconut palm. All of it goes the way the wind goes: to the left.
  function palm(g, R, x, foot, top, lean, s) {
    const tx = x - lean;
    g.lineCap = 'round';
    ell(g, x - 30 * s, foot + 2, 46 * s, 5 * s, 'rgba(96,56,40,0.28)');
    const trunk = (dx, c, w) => {
      g.strokeStyle = c;
      g.lineWidth = w;
      g.beginPath();
      g.moveTo(x + dx, foot);
      g.quadraticCurveTo(x + dx + lean * 0.12, FS.lerp(foot, top, 0.55), tx + dx * 0.4, top);
      g.stroke();
    };
    trunk(0, '#6b4634', 11 * s);
    trunk(2.5 * s, '#a87a55', 4 * s);
    // fronds: a bent spine with leaves hanging off it
    const frond = (a, len, dark, lit) => {
      const ex = tx + Math.cos(a) * len - 26 * s;
      const ey = top + Math.sin(a) * len * 0.7 + 16 * s;
      const cx = tx + Math.cos(a) * len * 0.5 - 4 * s;
      const cy = top + Math.sin(a) * len * 0.5 - 20 * s;
      for (let i = 1; i <= 15; i++) {
        const k = i / 15;
        const q = 1 - k;
        const px = q * q * tx + 2 * q * k * cx + k * k * ex;
        const py = q * q * top + 2 * q * k * cy + k * k * ey;
        const l = (20 - 11 * k) * s;
        line(g, [[px, py], [px - l * 0.75, py + l]], dark, 2.6 * s);
        line(g, [[px, py], [px - l * 0.95, py + l * 0.3]], lit, 2 * s);
      }
    };
    for (const a of [-2.9, -0.2, 0.35, -2.3, -0.75, 2.75, -1.6]) frond(a, (54 + R() * 14) * s, '#1f6a4c', '#4fae62');
    for (let i = 0; i < 3; i++) ell(g, tx - 5 * s + i * 5 * s, top + 5 * s, 4.4 * s, 5 * s, '#7a5030');
  }
  // Shade made of dry palm.
  function shade(g, R, x, y, s) {
    ell(g, x - 10 * s, y + 1, 42 * s, 6 * s, 'rgba(96,56,40,0.3)');
    box(g, x - 2 * s, y - 52 * s, 4 * s, 52 * s, '#6b4634');
    poly(g, [[x - 40 * s, y - 40 * s], [x, y - 68 * s], [x + 40 * s, y - 40 * s], [x, y - 33 * s]], '#b98a4e');
    poly(g, [[x, y - 68 * s], [x + 40 * s, y - 40 * s], [x, y - 33 * s]], '#94683a');
    for (let i = 0; i < 26; i++) {
      const k = (i / 25) * 2 - 1;
      const ey = y - (40 - 7 * (1 - Math.abs(k))) * s;
      line(g, [[x + k * 5 * s, y - 64 * s], [x + k * 40 * s - 3 * s, ey + (3 + R() * 5) * s]], i % 2 ? '#d8ab68' : '#a5773f', 1.5);
    }
  }
  // A peñero: a long wooden fishing boat, painted by whoever owns it.
  function penero(g, x, y, s, a, b, c) {
    ell(g, x, y + 1, 70 * s, 5 * s, 'rgba(96,56,40,0.32)');
    poly(g, [[x - 74 * s, y - 27 * s], [x - 46 * s, y - 18 * s], [x + 62 * s, y - 18 * s], [x + 58 * s, y], [x - 44 * s, y]], a);
    poly(g, [[x - 66 * s, y - 20 * s], [x - 46 * s, y - 13 * s], [x + 61 * s, y - 13 * s], [x + 60 * s, y - 7 * s], [x - 50 * s, y - 7 * s]], b);
    line(g, [[x - 74 * s, y - 27 * s], [x - 46 * s, y - 18 * s], [x + 62 * s, y - 18 * s]], c, 2.6 * s);
    box(g, x - 47 * s, y - 2.5 * s, 105 * s, 2.5 * s, 'rgba(40,16,30,0.35)');
  }
  // A kitesurfer's kite: a bright crescent, x and y at its middle.
  function crescent(g, x, y, s, rot, c1, c2) {
    g.save();
    g.translate(x, y);
    g.rotate(rot);
    g.scale(s, s);
    const shape = (dy, h) => {
      g.beginPath();
      g.moveTo(-26, 10);
      g.quadraticCurveTo(0, -30 + dy, 26, 10);
      g.quadraticCurveTo(0, -30 + dy + h, -26, 10);
      g.fill();
    };
    g.fillStyle = c1;
    shape(0, 26);
    g.fillStyle = c2;
    shape(9, 9);
    g.restore();
  }
  C.crescent = crescent;
  const KITES = [
    [208, 92, 0.8, '#ff5a36', '#ffd447'], [356, 54, 0.62, '#8b3fd0', '#ffb0e0'], [604, 84, 0.72, '#ffc21a', '#ff5a36'],
    [830, 48, 0.56, '#e8357c', '#ffffff'], [1010, 96, 0.82, '#1b5fc4', '#ffd447'], [1142, 58, 0.6, '#ff7a2a', '#fff1c8'],
  ];

  function yaque(g, R) {
    box(g, 0, 0, 1280, 330, grad(g, 0, 0, 0, TIDE, [[0, '#1c86cf'], [0.55, '#5cbce6'], [1, '#c9eef0']]));
    glow(g, 1010, -10, 420, '255,250,214', 0.7);
    // the small round clouds the wind brings, all in a row
    for (const q of [[90, 138, 62], [300, 152, 78], [520, 130, 50], [742, 150, 84], [930, 136, 48], [1160, 150, 80]]) {
      for (let i = 0; i < 12; i++) {
        const k = i / 11 - 0.5;
        const r = q[2] * (0.26 - Math.abs(k) * 0.28);
        ell(g, q[0] + k * q[2] * 1.8, q[1] - r * 0.6 + R() * 3, r * 1.25, r, 'rgba(255,255,255,0.75)');
      }
      ell(g, q[0], q[1] + 2, q[2] * 0.95, 3.5, 'rgba(150,196,220,0.55)');
    }
    // the next island, low and dry
    poly(g, ridge(R, [[640, 199], [760, 190], [900, 186], [1040, 189], [1180, 185], [1290, 188]], 5, 3).concat([[1290, 204], [640, 204]]), '#b99f86');
    poly(g, ridge(R, [[-10, 178], [90, 170], [190, 186], [300, 199]], 6, 3).concat([[300, 204], [-10, 204]]), '#8fa38f');

    // the sea: deep, then green, then so shallow that you see the sand
    box(g, 0, TIDE, 1280, 92, grad(g, 0, TIDE, 0, 288, [[0, '#0f6fa6'], [0.28, '#1597b0'], [0.62, '#3cc7bd'], [0.9, '#a8e8cf'], [1, '#d9f2d6']]));
    for (let i = 0; i < 260; i++) {
      const y = TIDE + 2 + R() * 74;
      const x = R() * 1280;
      line(g, [[x, y], [x + 6 + R() * 26, y]], R() < 0.55 ? 'rgba(255,255,255,0.3)' : 'rgba(6,84,120,0.22)', 1.1);
    }
    for (let i = 0; i < 46; i++) {
      const x = R() * 1280;
      const y = TIDE + 6 + R() * 40;
      ell(g, x, y, 5 + R() * 7, 1.3, 'rgba(255,255,255,0.85)'); // white tops: it is always blowing
    }
    // people out there, leaning back
    for (const q of [[250, 222, 0.8], [640, 218, 0.7], [1050, 226, 0.9]]) {
      line(g, [[q[0] + 9 * q[2], q[1] + 1], [q[0] - 9 * q[2], q[1] + 3]], '#ffffff', 2.4 * q[2]);
      line(g, [[q[0], q[1]], [q[0] + 9 * q[2], q[1] - 13 * q[2]]], '#2a2c44', 3.4 * q[2]);
      ell(g, q[0] + 10.5 * q[2], q[1] - 16 * q[2], 2.8 * q[2], 2.8 * q[2], '#6b3f2a');
    }

    // the beach
    box(g, 0, 284, 1280, 436, grad(g, 0, 284, 0, 720, [[0, '#f6e6bd'], [0.3, '#efd6a0'], [1, '#e2bd80']]));
    const edge = ridge(R, [[-10, 285], [160, 281], [340, 287], [560, 282], [780, 288], [1000, 282], [1290, 286]], 5, 4);
    poly(g, edge.concat([[1290, 276], [-10, 276]]), '#c3eed6');
    line(g, edge, '#ffffff', 4);
    line(g, edge.map((p) => [p[0], p[1] + 5]), 'rgba(176,132,84,0.35)', 3);
    speckle(g, R, 2600, 0, 292, 1280, 428, ['rgba(255,250,226,0.5)', 'rgba(160,108,62,0.22)', 'rgba(120,72,44,0.18)'], 2.2);
    for (let i = 0; i < 130; i++) {
      const x = R() * 1280;
      const y = 340 + R() * 372;
      ell(g, x, y, 9 + R() * 18, 2 + R() * 2, 'rgba(150,98,56,0.13)', -0.08);
      ell(g, x - 2, y - 2.4, 9 + R() * 14, 1.6, 'rgba(255,250,224,0.28)', -0.08);
    }

    penero(g, 330, 306, 1, '#1d7fc0', '#ffd447', '#fff6de');
    penero(g, 930, 305, 0.94, '#e2473c', '#f7f0dc', '#2a7f86');
    shade(g, R, 172, 308, 0.94);
    shade(g, R, 1118, 308, 0.94);
    palm(g, R, 74, 330, 168, 34, 1);
    palm(g, R, 1246, 322, 182, 40, 0.92);

    sand(g, R);

    // round the court: boards stuck in the sand, a cool box, sandals nobody has come back for
    const board = (x, y, c, d) => {
      ell(g, x - 8, y + 1, 20, 4, 'rgba(96,56,40,0.32)');
      ell(g, x, y - 38, 11, 42, c, 0.06);
      ell(g, x, y - 38, 4, 38, d, 0.06);
    };
    board(24, 470, '#ff5a36', '#ffd447');
    board(50, 486, '#1b8fb8', '#f6fbf2');
    board(1252, 452, '#8b3fd0', '#ffb0e0');
    ell(g, 1234, 598, 34, 7, 'rgba(96,56,40,0.32)');
    box(g, 1206, 560, 56, 38, '#e2473c');
    box(g, 1206, 560, 56, 11, '#fff4e0');
    box(g, 1250, 571, 12, 27, 'rgba(70,10,30,0.25)');
    for (const q of [[40, 640, 0.5, '#e8357c'], [58, 652, 0.2, '#e8357c'], [1226, 664, -0.5, '#1b8fb8']]) {
      ell(g, q[0], q[1] + 2, 9, 4.6, 'rgba(96,56,40,0.4)', q[2]);
      ell(g, q[0], q[1], 9, 4.4, q[3], q[2]);
      ell(g, q[0] - 1, q[1] - 0.6, 5, 2, 'rgba(255,255,255,0.5)', q[2]);
    }
    vignette(g, 0.2);
  }

  // The court: sand the tide left wet and hard, marked out in lime.
  function sand(g, R) {
    const W = FS.PITCH.w;
    const H = FS.PITCH.h;
    quad(g, -26, -12, W + 26, H + 14, 'rgba(146,92,52,0.3)');
    pitchPath(g);
    g.fillStyle = grad(g, 0, 318, 0, 650, [[0, '#cfa069'], [1, '#bd8850']]);
    g.fill();
    g.save();
    pitchPath(g);
    g.clip();
    for (let i = 0; i < 10; i++) if (i % 2) quad(g, (W * i) / 10, 0, (W * (i + 1)) / 10, H, 'rgba(120,70,36,0.1)');
    const area = 'rgba(28,132,142,0.34)';
    quad(g, 0, H / 2 - 155, 150, H / 2 + 155, area);
    quad(g, W - 150, H / 2 - 155, W, H / 2 + 155, area);
    g.beginPath();
    arc(g, W / 2, H / 2, 72, 0, TAU);
    g.fillStyle = 'rgba(28,132,142,0.24)';
    g.fill();
    // ripples the water left, and footprints
    for (let i = 0; i < 210; i++) {
      const p = pr(R() * W, R() * H);
      line(g, [[p.x - 14 - R() * 16, p.y + 1.5], [p.x, p.y], [p.x + 12 + R() * 18, p.y + 2]], R() < 0.5 ? 'rgba(255,236,196,0.16)' : 'rgba(96,52,28,0.13)', 1.6);
    }
    for (let i = 0; i < 150; i++) {
      const p = pr(R() * W, R() * H);
      ell(g, p.x, p.y, 4.4 * p.s, 2 * p.s, 'rgba(92,48,26,0.17)', R() * 0.8 - 0.4);
    }
    speckle(g, R, 1500, 60, 318, 1160, 336, ['rgba(255,244,214,0.3)', 'rgba(86,44,24,0.2)'], 2);
    g.restore();
    markings(g, 'rgba(110,62,34,0.4)', 7);
    markings(g, '#fffdf2', 3.8);
  }

  // ---------------------------------------------------------------- Caracas, the rooftop
  const RINGS = [[70, 262, 34], [1212, 256, 38]]; // the photographer's two ring lights
  const LINE = { a: [150, 196], b: [560, 206], sag: 26, n: 11 };
  const LINE2 = { a: [560, 206], b: [1120, 190], sag: 30, n: 14 };
  function azotea(g, R) {
    box(g, 0, 0, 1280, 330, grad(g, 0, 0, 0, 250, [[0, '#080a24'], [0.4, '#1a1c50'], [0.72, '#4b3478'], [0.92, '#a4567c'], [1, '#e08a70']]));
    for (let i = 0; i < 110; i++) box(g, R() * 1280, R() * 120, 1.5, 1.5, rgb('255,246,230', (0.2 + R() * 0.6).toFixed(2)));
    glow(g, 962, 50, 80, '200,212,255', 0.42);
    ell(g, 962, 50, 17, 17, '#f0f1ff');
    ell(g, 970, 45, 15, 15, '#20225a');
    // the mountain, one dark wall, with a few lights along the cable
    const crest = ridge(R, [[0, 128], [120, 112], [250, 138], [380, 104], [520, 88], [640, 112], [760, 84], [900, 100], [1030, 78], [1160, 104], [1280, 92]], 15);
    poly(g, crest.concat([[1280, 250], [0, 250]]), grad(g, 0, 80, 0, 230, [[0, '#1b1c46'], [1, '#2b2a5a']]));
    line(g, crest, 'rgba(176,160,232,0.4)', 1.4);
    for (let i = 0; i < 9; i++) ell(g, 236 + i * 70, 178 - i * 9.4, 1.8, 1.8, '#ffe2a0');
    // the city, from above: a far carpet of lights, then towers near enough to have windows
    for (let i = 0; i < 520; i++) {
      const y = 176 + R() * R() * 60;
      box(g, R() * 1280, y, 2, 1.6, R() < 0.72 ? 'rgba(255,212,140,0.6)' : 'rgba(170,216,255,0.55)');
    }
    glow(g, 640, 226, 620, '255,158,112', 0.28, 0.16);
    city(g, R, true, { base: 262, lo: 26, hi: 66, w: 40, walls: ['#262a58', '#30305f', '#222650', '#3a3364'], lit: 0.42, tall: [[404, 56], [430, 74], [838, 70], [866, 50], [1010, 44]] });
    city(g, R, true, { base: 298, lo: 24, hi: 58, w: 78, walls: ['#1c1d42', '#232350', '#191b3c'], lit: 0.34, roofs: true });

    // string lights between two poles
    for (const x of [150, 560, 1120]) {
      box(g, x - 2.5, 186, 5, 118, '#1a1738');
      box(g, x - 2.5, 186, 1.6, 118, '#5a5690');
    }
    for (const s of [LINE, LINE2]) {
      const b = bulbsOn(s, s.n);
      line(g, b, '#1a1738', 1.8);
      for (const q of b) {
        glow(g, q[0], q[1] + 5, 13, '255,214,140', 0.5);
        ell(g, q[0], q[1] + 5, 3, 3.8, '#fff0c4');
      }
    }
    // washing, because it is still somebody's roof
    line(g, [[1120, 214], [1180, 222], [1280, 216]], '#c9c4e4', 1.3);
    for (const q of [[1142, 218, '#d9484e'], [1166, 220, '#ffd36b'], [1244, 219, '#4fb0a4']]) poly(g, [[q[0] - 9, q[1]], [q[0] + 9, q[1]], [q[0] + 14, q[1] + 6], [q[0] + 9, q[1] + 10], [q[0] + 9, q[1] + 26], [q[0] - 9, q[1] + 26], [q[0] - 9, q[1] + 10], [q[0] - 14, q[1] + 6]], q[2]);
    // two blue water tanks and an aerial
    for (const [x, s] of [[224, 1], [282, 0.84]]) {
      box(g, x - 24 * s, 292 - 58 * s, 48 * s, 52 * s, grad(g, x - 24 * s, 0, x + 24 * s, 0, [[0, '#4b86c4'], [0.45, '#2f5f9c'], [1, '#1b3464']]));
      ell(g, x, 292 - 58 * s, 24 * s, 6 * s, '#6ba4da');
      ell(g, x, 292 - 60 * s, 9 * s, 3 * s, '#24487e');
      for (const d of [-14, 0, 14]) box(g, x - 24 * s, 292 - 44 * s + d * s * 0.9, 48 * s, 1.4, 'rgba(10,14,50,0.35)');
      box(g, x - 22 * s, 286, 5, 14, '#15132e');
      box(g, x + 17 * s, 286, 5, 14, '#15132e');
    }
    line(g, [[344, 296], [344, 214]], '#15132e', 2.4);
    for (const [y, w] of [[220, 18], [230, 14], [240, 10]]) line(g, [[344 - w, y], [344 + w, y]], '#15132e', 1.8);

    // the parapet, and a sign in light
    box(g, 0, 290, 1280, 30, grad(g, 0, 290, 0, 320, [[0, '#4a3f74'], [1, '#2a2450']]));
    box(g, 0, 288, 1280, 5, '#8a7ab4');
    box(g, 0, 314, 1280, 5, '#17132e');
    for (let x = 30; x < 1280; x += 92) box(g, x, 294, 2, 20, 'rgba(12,8,34,0.35)');
    speckle(g, R, 260, 0, 294, 1280, 20, ['rgba(210,200,255,0.12)', 'rgba(12,6,34,0.25)'], 2.2);
    g.save();
    g.font = 'italic bold 40px "Trebuchet MS", "Segoe UI", Arial, sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    glow(g, 760, 258, 150, '255,96,170', 0.42, 0.36);
    box(g, 650, 280, 4, 14, '#15132e');
    box(g, 868, 280, 4, 14, '#15132e');
    g.lineWidth = 7;
    g.strokeStyle = 'rgba(255,72,160,0.5)';
    g.strokeText('LA AZOTEA', 760, 260);
    g.fillStyle = '#ffe3f1';
    g.fillText('LA AZOTEA', 760, 260);
    g.restore();

    tiles(g, R);
    studio(g);
    vignette(g, 0.46);
  }

  function tiles(g, R) {
    const W = FS.PITCH.w;
    const H = FS.PITCH.h;
    box(g, 0, 317, 1280, 403, grad(g, 0, 317, 0, 720, [[0, '#2c2752'], [1, '#17142f']]));
    for (let i = -4; i <= 24; i++) {
      const a = pr((i * W) / 20, -14);
      const b = pr((i * W) / 20, H + 90);
      line(g, [[a.x, a.y], [b.x, b.y]], 'rgba(10,6,30,0.3)', 1.5);
    }
    speckle(g, R, 700, 0, 320, 1280, 400, ['rgba(190,180,255,0.08)', 'rgba(6,4,24,0.25)'], 3);
    quad(g, -22, -10, W + 22, H + 12, '#1b1a40');
    pitchPath(g);
    g.fillStyle = grad(g, 0, 318, 0, 650, [[0, '#35518e'], [1, '#284078']]);
    g.fill();
    g.save();
    pitchPath(g);
    g.clip();
    for (let i = 0; i < 20; i++) for (let j = 0; j < 10; j++) if ((i + j) % 2) quad(g, (i * W) / 20, (j * H) / 10, ((i + 1) * W) / 20, ((j + 1) * H) / 10, 'rgba(214,228,255,0.045)');
    quad(g, 0, H / 2 - 155, 150, H / 2 + 155, '#6a3f86');
    quad(g, W - 150, H / 2 - 155, W, H / 2 + 155, '#6a3f86');
    g.beginPath();
    arc(g, W / 2, H / 2, 72, 0, TAU);
    g.fillStyle = 'rgba(255,122,184,0.26)';
    g.fill();
    speckle(g, R, 1200, 80, 318, 1120, 334, ['rgba(220,230,255,0.08)', 'rgba(8,8,40,0.16)'], 2.4);
    // the two ring lights fall across it
    glow(g, 190, 400, 430, '255,232,214', 0.24, 0.5);
    glow(g, 1090, 400, 430, '255,232,214', 0.24, 0.5);
    g.restore();
    markings(g, '#f6f2ff', 3.5);
  }

  // Everything he has rented: two ring lights, an umbrella, a chair with a star on it.
  function studio(g) {
    const ink = '#15122c';
    for (const [x, y, r] of RINGS) {
      ell(g, x, 392, 34, 7, 'rgba(6,4,24,0.45)');
      line(g, [[x, y + r], [x, 384]], ink, 5);
      for (const d of [-22, 0, 22]) line(g, [[x, 366], [x + d, 392]], ink, 4);
      glow(g, x, y, r * 2.6, '255,238,220', 0.5);
      g.lineWidth = 11;
      g.strokeStyle = ink;
      g.beginPath();
      g.arc(x, y, r, 0, TAU);
      g.stroke();
      g.lineWidth = 7;
      g.strokeStyle = '#fff7ea';
      g.stroke();
      // a phone in the middle of it, facing us
      box(g, x - 7, y - 13, 14, 26, ink);
      box(g, x - 5, y - 10, 10, 19, '#7fe9ff');
    }
    // the umbrella
    ell(g, 38, 592, 30, 7, 'rgba(6,4,24,0.45)');
    line(g, [[38, 592], [38, 484]], ink, 4);
    poly(g, [[-6, 492], [14, 462], [44, 450], [76, 460], [96, 486], [70, 482], [44, 488], [18, 486]], '#f4f0ff');
    for (const q of [[14, 462], [44, 450], [76, 460]]) line(g, [[44, 488], q], 'rgba(60,50,110,0.4)', 1.5);
    // his chair
    ell(g, 1238, 588, 34, 7, 'rgba(6,4,24,0.45)');
    line(g, [[1218, 586], [1256, 548]], ink, 5);
    line(g, [[1256, 586], [1218, 548]], ink, 5);
    box(g, 1210, 542, 54, 9, '#ff5fa8');
    line(g, [[1213, 542], [1213, 500]], ink, 5);
    line(g, [[1261, 542], [1261, 500]], ink, 5);
    box(g, 1210, 498, 54, 22, '#ff5fa8');
    const s = [];
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      const r = i % 2 ? 3.6 : 8.5;
      s.push([1237 + Math.cos(a) * r, 509 + Math.sin(a) * r]);
    }
    poly(g, s, '#ffe37a');
  }

  // ---------------------------------------------------------------- Canaima, the river at dusk
  const LANTERNS = [[210, 262], [392, 270], [574, 264], [756, 270], [938, 264], [1108, 268]];
  function ribera(g, R) {
    box(g, 0, 0, 1280, 330, grad(g, 0, 0, 0, 220, [[0, '#141a48'], [0.34, '#3b2f76'], [0.6, '#92467f'], [0.82, '#e2705c'], [1, '#ffbe78']]));
    for (let i = 0; i < 70; i++) box(g, R() * 1280, R() * 84, 1.6, 1.6, rgb('255,246,230', (0.2 + R() * 0.6).toFixed(2)));
    // the sun has just gone, behind the left one
    glow(g, 392, 204, 380, '255,190,110', 0.7);
    glow(g, 392, 206, 130, '255,232,170', 0.6);
    for (const c of [[210, 66, 200, 6], [560, 92, 220, 6], [900, 58, 180, 5], [1100, 108, 200, 6], [90, 122, 150, 5]]) {
      ell(g, c[0], c[1], c[2], c[3], 'rgba(70,38,104,0.55)');
      ell(g, c[0] - 14, c[1] + c[3] * 0.7, c[2] * 0.8, c[3] * 0.42, 'rgba(255,142,110,0.75)');
    }
    // three flat-topped mountains standing round the water
    const far = [[520, 218], [560, 188], [572, 150], [604, 144], [690, 148], [712, 160], [734, 196], [780, 218]];
    poly(g, far, '#7d4a7e');
    line(g, far.slice(2, 6), 'rgba(255,176,140,0.8)', 1.6);
    const west = [[60, 220], [112, 178], [126, 118], [140, 92], [168, 84], [240, 90], [288, 82], [318, 96], [330, 142], [362, 190], [400, 220]];
    tepui(g, R, west, { top: 84, body: [[0, '#4a2f62'], [0.6, '#3b2c60'], [1, '#2d3558']], lit: 'rgba(255,140,110,0.18)', shade: 'rgba(22,14,54,0.4)', rib: 20, ledges: 26, ledge: 'rgba(22,14,50,0.5)', green: '#26404c', green2: '#324c56', trees: 90, rim: [2, 9], rimColor: 'rgba(255,170,128,0.9)', rimWidth: 2 });
    const east = [[850, 220], [900, 176], [916, 108], [930, 70], [968, 60], [1050, 66], [1120, 56], [1206, 62], [1238, 80], [1254, 130], [1290, 190], [1290, 220]];
    tepui(g, R, east, { top: 58, body: [[0, '#3e2c62'], [0.5, '#322a5c'], [1, '#262f50']], lit: 'rgba(255,150,120,0.24)', shade: 'rgba(16,12,46,0.42)', rib: 24, ledges: 44, ledge: 'rgba(16,12,44,0.55)', green: '#20384a', green2: '#2b4654', trees: 150, rim: [2, 10], rimColor: 'rgba(255,178,136,0.95)', rimWidth: 2.4 });
    mist(g, 202, 20, '255,168,140', 0.42);
    canopy(g, R, 212, 5, '#2a3252', '#5a4a70', 11);
    canopy(g, R, 222, 4, '#162a3a', '#2c4854', 12);

    // the water, holding the last of the light
    box(g, 0, 232, 1280, 74, grad(g, 0, 232, 0, 306, [[0, '#d97a68'], [0.3, '#9c5880'], [0.65, '#4a3f78'], [1, '#1f2a54']]));
    for (let x = -10; x < 1300; x += 9 + R() * 12) ell(g, x, 232 + R() * 2, 8 + R() * 10, 3 + R() * 3, '#122430');
    glow(g, 392, 250, 170, '255,214,150', 0.6, 0.3);
    for (let i = 0; i < 170; i++) {
      const y = 238 + R() * 56;
      const x = R() * 1280;
      line(g, [[x, y], [x + 8 + R() * 34, y]], R() < 0.5 ? 'rgba(255,190,150,0.34)' : 'rgba(18,20,66,0.34)', 1.2);
    }
    // curiaras pulled up side by side, the river taxi with its awning
    const curiara = (x, y, s, body, rim) => {
      ell(g, x, y + 9 * s, 62 * s, 4 * s, 'rgba(10,10,40,0.45)');
      poly(g, [[x - 62 * s, y - 6 * s], [x - 38 * s, y + 1 * s], [x + 38 * s, y + 1 * s], [x + 62 * s, y - 6 * s], [x + 46 * s, y + 9 * s], [x - 46 * s, y + 9 * s]], body);
      line(g, [[x - 62 * s, y - 6 * s], [x - 38 * s, y + 1 * s], [x + 38 * s, y + 1 * s], [x + 62 * s, y - 6 * s]], rim, 2 * s);
    };
    curiara(470, 256, 0.8, '#3a2234', '#e08a62');
    curiara(850, 262, 1.05, '#2c4a66', '#ffb347');
    for (const d of [-26, 26]) box(g, 850 + d, 232, 3, 30, '#1c1630');
    poly(g, [[812, 234], [822, 224], [880, 224], [888, 234]], '#ffb347');
    for (let i = 0; i < 4; i++) poly(g, [[822 + i * 15, 224], [829 + i * 15, 224], [828 + i * 17, 234], [820 + i * 17, 234]], '#f6efe0');

    // a round thatched house on the bank, with the lamp lit
    glow(g, 96, 268, 120, '255,190,104', 0.5);
    box(g, 44, 252, 104, 54, '#6e4434');
    for (let i = 0; i < 9; i++) box(g, 46 + i * 12, 252, 2, 54, 'rgba(30,14,30,0.4)');
    box(g, 80, 262, 32, 44, '#ffcb7a');
    ell(g, 96, 290, 7, 14, '#5a3040');
    ell(g, 96, 274, 5.5, 6, '#5a3040');
    poly(g, [[22, 258], [96, 184], [170, 258], [160, 266], [32, 266]], '#4b3040');
    for (let i = 0; i < 46; i++) {
      const k = R();
      const x = FS.lerp(28, 164, k);
      line(g, [[FS.lerp(96, x, 0.12 + R() * 0.3), FS.lerp(186, 262, 0.12 + R() * 0.3)], [x, 262 + R() * 5]], R() < 0.4 ? '#a8705a' : '#33202e', 1.6);
    }
    moriche(g, R, 190, 306, 170, 14, '#16283a', '#223c46', '#4a5a58');
    moriche(g, R, 18, 316, 110, 10, '#101e2e', '#1a323c', '#3e5450');
    moriche(g, R, 1216, 308, 164, -14, '#16283a', '#223c46', '#4a5a58');
    moriche(g, R, 1262, 318, 104, 4, '#101e2e', '#1a323c', '#3e5450');

    bank(g, R);
    box(g, 0, 284, 1280, 36, 'rgba(22,14,62,0.42)');
    // lanterns on poles along the rail
    for (const [x, y] of LANTERNS) {
      line(g, [[x, 312], [x, y - 14], [x + 12, y - 14]], '#1c1630', 3.4);
      glow(g, x + 12, y, 46, '255,196,110', 0.6);
      box(g, x + 6, y - 8, 12, 16, '#ffe0a0');
      box(g, x + 5, y - 10, 14, 3, '#1c1630');
      box(g, x + 5, y + 7, 14, 3, '#1c1630');
    }
    grass(g, R);
    // the same grass, an hour after the sun
    box(g, 0, 317, 1280, 403, 'rgba(26,16,74,0.4)');
    g.save();
    pitchPath(g);
    g.clip();
    for (const [x] of LANTERNS) glow(g, x + 12, 344, 200, '255,196,116', 0.24, 0.4);
    glow(g, 640, 560, 520, '255,206,150', 0.12, 0.4);
    g.restore();
    markings(g, '#fff3da', 3.5);
    vignette(g, 0.4);
  }

  // ---------------------------------------------------------------- the still picture
  C.draw = function (key, ctx, R) {
    R = R || FS.rng(58);
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    if (key === 'sal') canaima(ctx, R);
    else if (key === 'mer') merida(ctx, R);
    else if (key === 'mar') maracaibo(ctx, R);
    else if (key === 'yaq') yaque(ctx, R);
    else if (key === 'azo') azotea(ctx, R);
    else if (key === 'can') ribera(ctx, R);
    else caracas(ctx, R, key === 'ccn');
    ctx.restore();
  };

  // ---------------------------------------------------------------- what moves
  let calm = null;
  const still = () => {
    if (calm === null) calm = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    return calm;
  };
  // Soft round lights and puffs, painted once.
  const sprites = {};
  function sprite(color) {
    if (!sprites[color] || !FS.Stills.ok(sprites[color])) {
      const c = document.createElement('canvas');
      c.width = c.height = 64;
      const g = c.getContext && c.getContext('2d');
      if (!g) return null;
      const q = g.createRadialGradient(32, 32, 0, 32, 32, 32);
      q.addColorStop(0, rgb(color, 1));
      q.addColorStop(0.4, rgb(color, 0.45));
      q.addColorStop(1, rgb(color, 0));
      g.fillStyle = q;
      g.fillRect(0, 0, 64, 64);
      sprites[color] = FS.Stills.mark(c, 32, 32);
    }
    return sprites[color];
  }
  function puff(ctx, color, x, y, w, h, a) {
    const s = sprite(color);
    if (!s) return;
    ctx.globalAlpha = a;
    ctx.drawImage(s, x - w / 2, y - h / 2, w, h);
    ctx.globalAlpha = 1;
  }

  // A pair of macaws crossing now and then. every, takes: seconds
  function pair(ctx, t, every, takes, y, dir, s) {
    const k = still() ? 0.22 : ((t + 2) % every) / takes;
    if (k > 1) return;
    const x = dir > 0 ? -60 + k * 1400 : 1340 - k * 1400;
    const bob = still() ? 0 : Math.sin(k * 14) * 5;
    const flap = still() ? 0.6 : Math.sin(t * 9);
    macaw(ctx, x, y + bob - k * 20, s, flap, dir);
    macaw(ctx, x - dir * 44, y + 17 - bob - k * 20, s * 0.86, still() ? 0.1 : Math.sin(t * 9 + 1.3), dir);
  }

  function liveCaracas(ctx, t, night) {
    // one cabin going up, another coming down behind it
    const span = CABLE[CABLE.length - 1][0] - CABLE[0][0];
    const at = still() ? 0.28 : (t / 46 + 0.28) % 1;
    const x = CABLE[0][0] + span * at;
    cabin(ctx, x, onCable(x), 1.12 - at * 0.4, night, '#d0473f');
    const x2 = CABLE[0][0] + span * ((1.45 - at) % 1);
    cabin(ctx, x2, onCable(x2) + 5, 0.98 - ((1.45 - at) % 1) * 0.36, night, '#2f8a86');
    if (!night) pair(ctx, t, 17, 13, 82, 1, 1.15);
    // the bulbs breathe as the string sways
    let i = 0;
    for (const s of STRINGS) {
      for (const b of bulbsOn(s, s.n)) {
        i++;
        const sway = still() ? 0 : Math.sin(t * 1.3 + b[0] / 190) * 1.6;
        puff(ctx, '255,206,130', b[0] + sway, b[1] + 6, night ? 30 : 20, night ? 30 : 20, still() ? 0.35 : 0.3 + 0.2 * Math.sin(t * 2.1 + i * 1.7));
      }
    }
  }

  function liveCanaima(ctx, t) {
    const s = still() ? 0 : t;
    // water on its way down
    ctx.strokeStyle = '#ffffff';
    ctx.lineCap = 'round';
    for (let i = 0; i < 14; i++) {
      const k = (s * 0.34 + i / 14 + Math.sin(i * 5.1) * 0.03 + 1) % 1;
      const y = FALLS.top + (FALLS.foot - FALLS.top - 16) * k * k;
      const x = fallsX(y) + Math.sin(i * 7.3) * (2 + 8 * k * k);
      ctx.globalAlpha = 0.45 + 0.3 * Math.sin(i * 3.7) * (1 - k);
      ctx.lineWidth = 1 + (i % 3) * 0.5;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + 0.3, y + 3 + 10 * k);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    // spray that will not settle, and mist on the move
    for (let i = 0; i < 3; i++) {
      const k = (s * 0.11 + i / 3) % 1;
      puff(ctx, '255,244,238', FALLS.x + 4 + (i - 1) * 24, FALLS.foot + 8 - k * 26, 60 + k * 50, 24 + k * 22, 0.5 * Math.sin(Math.PI * k));
    }
    for (let i = 0; i < 3; i++) puff(ctx, '255,224,214', ((i * 470 + s * (7 + i * 3)) % 1640) - 180, 214 + i * 9, 330, 26, 0.4);
    // light on the river
    ctx.strokeStyle = 'rgba(255,246,222,0.9)';
    ctx.lineWidth = 1.6;
    for (let i = 0; i < 12; i++) {
      const x = 380 + ((i * 197) % 780);
      const y = 246 + ((i * 29) % 40);
      const a = still() ? 0.5 : 0.5 + 0.5 * Math.sin(t * 2.3 + i * 2.1);
      ctx.globalAlpha = a * 0.8;
      ctx.beginPath();
      ctx.moveTo(x - 7 * a, y);
      ctx.lineTo(x + 7 * a, y);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    pair(ctx, t, 21, 15, 70, -1, 1.05);
  }

  function liveMerida(ctx, m) {
    const t = still() ? 0 : m.time || 0;
    // One goes up as the other comes down; they pass at the pylon.
    const go = (at, dy, s, color) => {
      const x = FS.lerp(170, 918, at);
      ctx.globalAlpha = Math.min(1, at * 14, (1 - at) * 9); // out of the station, into the cloud
      const y = liftAt(x) + dy;
      puff(ctx, '255,214,120', x, y + 18, 70 * s, 54 * s, 0.5 * ctx.globalAlpha);
      ctx.globalAlpha = Math.min(1, at * 14, (1 - at) * 9);
      cabin(ctx, x, y, s, true, color);
      ctx.globalAlpha = 1;
    };
    const at = still() ? 0.36 : (t / 40 + 0.3) % 1;
    go(1 - at, 8, 0.9 - (1 - at) * 0.4, '#2f7c98');
    go(at, 0, 1.35 - at * 0.7, '#cf4438');
    // cloud on the move, low down
    for (let i = 0; i < 5; i++) puff(ctx, '255,232,226', ((i * 330 + t * (9 + i * 3)) % 1700) - 210, 222 + (i % 3) * 9, 420, 46, 0.42);
    // the chocolate is hot
    for (let i = 0; i < 3; i++) {
      const k = still() ? 0.3 + i * 0.2 : (t * 0.4 + i / 3) % 1;
      puff(ctx, '255,246,240', 60 + Math.sin(k * 5 + i) * 5, 290 - k * 36, 16 + k * 20, 16 + k * 18, 0.42 * Math.sin(Math.PI * k));
    }
  }

  // The lightning with no thunder: far off, and slow on purpose. A light that swells inside the
  // cloud and goes, about a second and a half long, at most one every four seconds. Never the
  // whole screen, and never a blink.
  C.STORM = { every: 4.2, lasts: 1.6, most: 0.5 };
  C.stormAt = function (t) {
    const n = Math.floor(t / C.STORM.every);
    const k = (t - n * C.STORM.every) / C.STORM.lasts;
    return { n, a: k < 1 ? C.STORM.most * Math.sin(Math.PI * k) * Math.sin(Math.PI * k) : 0 };
  };
  function liveMaracaibo(ctx, m) {
    const t = still() ? 0 : m.time || 0;
    const now = still() ? { n: 0, a: 0.3 } : C.stormAt(t);
    const s = STORM[now.n % 2];
    if (now.a > 0.01) {
      puff(ctx, '222,204,255', s.x, s.y, s.r * 2, s.r * 1.1, now.a);
      puff(ctx, '222,204,255', s.x, 222, s.r * 1.7, 34, now.a * 0.8);
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      for (const b of s.bolts) {
        ctx.globalAlpha = now.a * 0.5;
        line(ctx, b, '#c4a8ff', 6);
        ctx.globalAlpha = Math.min(1, now.a * 1.7);
        line(ctx, b, '#fbf6ff', 1.9);
      }
      ctx.globalAlpha = 1;
    }
    // light on the water, and the lamps
    ctx.lineWidth = 1.7;
    ctx.strokeStyle = '#ffd992';
    for (let i = 0; i < 14; i++) {
      const x = 60 + ((i * 211) % 1180);
      const y = 214 + ((i * 23) % 52);
      const a = still() ? 0.5 : 0.5 + 0.5 * Math.sin(t * 1.9 + i * 2.1);
      ctx.globalAlpha = 0.55 * a;
      ctx.beginPath();
      ctx.moveTo(x - 9 * a, y);
      ctx.lineTo(x + 9 * a, y);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    for (const x of [38, 1242]) puff(ctx, '255,210,130', x, 234, 96, 96, still() ? 0.35 : 0.33 + 0.05 * Math.sin(t * 1.7 + x));
  }

  // Kites, out over the water, each on its own long loop.
  function liveYaque(ctx, m) {
    const t = still() ? 0 : m.time || 0;
    ctx.lineCap = 'round';
    KITES.forEach((k, i) => {
      const x = k[0] + Math.sin(t * 0.5 + i * 1.9) * 34;
      const y = k[1] + Math.sin(t * 1.0 + i * 2.3) * 11;
      const foot = i % 2 ? 214 : 210;
      line(ctx, [[x - 8 * k[2], y + 6], [x + 46, foot]], 'rgba(255,255,255,0.5)', 0.9);
      line(ctx, [[x + 8 * k[2], y + 6], [x + 46, foot]], 'rgba(255,255,255,0.5)', 0.9);
      crescent(ctx, x, y, k[2], -0.34 + Math.sin(t * 0.5 + i * 1.9 + 1.2) * 0.3, k[3], k[4]);
    });
    // sun on the sea, and the last of each wave coming in
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.7;
    for (let i = 0; i < 16; i++) {
      const x = 50 + ((i * 211) % 1190);
      const y = 206 + ((i * 23) % 56);
      const a = still() ? 0.5 : 0.5 + 0.5 * Math.sin(t * 2.2 + i * 2.1);
      ctx.globalAlpha = 0.7 * a;
      ctx.beginPath();
      ctx.moveTo(x - 9 * a, y);
      ctx.lineTo(x + 9 * a, y);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    const k = still() ? 0.5 : 0.5 + 0.5 * Math.sin(t * 0.9);
    ctx.globalAlpha = 0.55;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    for (let x = -10; x <= 1290; x += 26) ctx.lineTo(x, 271 + 6 * k + Math.sin(x * 0.021 + 2) * 2.6);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  // The rooftop: the lights breathe, a cabin far off, and his little drone going round.
  function liveAzotea(ctx, m) {
    const t = still() ? 0 : m.time || 0;
    for (const [x, y, r] of RINGS) puff(ctx, '255,240,224', x, y, r * 4.4, r * 4.4, still() ? 0.35 : 0.32 + 0.06 * Math.sin(t * 1.6 + x));
    let i = 0;
    for (const s of [LINE, LINE2]) for (const b of bulbsOn(s, s.n)) puff(ctx, '255,206,130', b[0], b[1] + 6, 30, 30, still() ? 0.3 : 0.26 + 0.14 * Math.sin(t * 2.1 + i++ * 1.7));
    const at = still() ? 0.4 : (t / 60 + 0.4) % 1;
    puff(ctx, '255,226,160', 236 + 560 * at, 184 - 75 * at, 14, 14, 0.9);
    const x = 640 + Math.sin(t * 0.21) * 430;
    const y = 128 + Math.sin(t * 0.63) * 16;
    ctx.lineCap = 'round';
    line(ctx, [[x - 15, y - 3], [x + 15, y - 3]], '#0f0d26', 3);
    ell(ctx, x, y, 8, 5, '#0f0d26');
    for (const d of [-15, 15]) ell(ctx, x + d, y - 6, 9, 1.6, 'rgba(214,222,255,0.55)');
    ell(ctx, x, y + 4, 2.4, 2.4, '#7fe9ff');
    puff(ctx, '255,96,120', x + 9, y + 1, 12, 12, still() ? 0.5 : 0.35 + 0.3 * Math.sin(t * 2.4));
  }

  // The river at dusk: lanterns, their light on the water, fireflies, one boat going home.
  function liveRibera(ctx, m) {
    const t = still() ? 0 : m.time || 0;
    const k = still() ? 0.45 : (t / 80 + 0.45) % 1;
    const bx = -90 + k * 1460;
    const by = 244 + (still() ? 0 : Math.sin(t * 1.1) * 1.2);
    puff(ctx, '255,200,120', bx + 22, by + 8, 90, 22, 0.5);
    poly(ctx, [[bx - 36, by - 3], [bx - 20, by + 1], [bx + 22, by + 1], [bx + 38, by - 4], [bx + 26, by + 6], [bx - 24, by + 6]], '#1a1430');
    ell(ctx, bx - 8, by - 9, 3.4, 3.8, '#1a1430');
    poly(ctx, [[bx - 13, by + 1], [bx - 11, by - 6], [bx - 5, by - 6], [bx - 3, by + 1]], '#1a1430');
    line(ctx, [[bx - 16, by - 10], [bx - 22, by + 8]], '#1a1430', 1.8);
    puff(ctx, '255,214,140', bx + 26, by - 6, 26, 26, 0.9);
    LANTERNS.forEach(([x, y], i) => {
      const a = still() ? 0.4 : 0.36 + 0.09 * Math.sin(t * 2.3 + i * 2.2);
      puff(ctx, '255,204,120', x + 12, y, 74, 74, a);
    });
    ctx.strokeStyle = '#ffdca0';
    ctx.lineWidth = 1.6;
    for (let i = 0; i < 14; i++) {
      const x = 180 + ((i * 197) % 1000);
      const y = 240 + ((i * 29) % 42);
      const a = still() ? 0.5 : 0.5 + 0.5 * Math.sin(t * 2 + i * 2.1);
      ctx.globalAlpha = a * 0.65;
      ctx.beginPath();
      ctx.moveTo(x - 8 * a, y);
      ctx.lineTo(x + 8 * a, y);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    for (let i = 0; i < 9; i++) {
      const x = ((i * 151 + Math.sin(t * 0.4 + i) * 40) % 1200) + 40;
      const y = 292 + Math.sin(t * 0.7 + i * 2.4) * 14;
      puff(ctx, '220,255,150', x, y, 11, 11, still() ? 0.5 : Math.max(0, Math.sin(t * 1.3 + i * 1.9)) * 0.85);
    }
  }

  // The brushes, for the courts of the countries after this one (trip-courts.js).
  C.kit = { grad, glow, poly, ell, line, box, ridge, heightAt, pitchPath, quad, arc, markings, speckle, vignette, clump, flowers, city, range, clouds, palm, cabin, bulbsOn, still, puff };

  // m: the match, or anything with venueKey and time.
  C.live = function (ctx, m) {
    const key = m && m.venueKey;
    if (!C.VENUES[key]) return;
    ctx.save();
    if (key === 'sal') liveCanaima(ctx, m.time || 0);
    else if (key === 'mer') liveMerida(ctx, m);
    else if (key === 'mar') liveMaracaibo(ctx, m);
    else if (key === 'yaq') liveYaque(ctx, m);
    else if (key === 'azo') liveAzotea(ctx, m);
    else if (key === 'can') liveRibera(ctx, m);
    else liveCaracas(ctx, m.time || 0, key === 'ccn');
    ctx.restore();
  };
})();
