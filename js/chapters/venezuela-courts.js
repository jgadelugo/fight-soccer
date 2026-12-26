'use strict';
// Fight Soccer — World Tour, Venezuela: the three courts, painted once with code, and
// the little that moves behind play. docs/legends/venezuela-interface.md, Courts.
// Same geometry as js/venues.js: the far line at y 318, the crowd standing at crowdY.
(function () {
  const FS = window.FS;
  const C = (FS.VenezuelaCourts = {});
  const TAU = Math.PI * 2;

  C.VENUES = {
    ccs: { key: 'ccs', name: 'CARACAS', sub: 'El patio', blurb: 'A patio court under the Ávila at sunset', surface: 'Painted concrete: quick and true', friction: 0.9, bounce: 0.58, grip: 11.5, dust: '#e8c9a8', crowdY: 250, wallTop: 250 },
    ccn: { key: 'ccn', name: 'CARACAS', sub: 'El patio, de noche', blurb: 'The same patio, every light on', surface: 'Painted concrete: quick and true', friction: 0.9, bounce: 0.58, grip: 11.5, dust: '#c9b4b8', crowdY: 250, wallTop: 250 },
    sal: { key: 'sal', name: 'CANAIMA', sub: 'La Cascada', blurb: 'A riverside pitch at dawn, facing the falls', surface: 'Short grass: soft and honest', friction: 1.1, bounce: 0.52, grip: 11, dust: '#cfe0a8', crowdY: 306, wallTop: 292 },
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

  // ---------------------------------------------------------------- the still picture
  C.draw = function (key, ctx, R) {
    R = R || FS.rng(58);
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    if (key === 'sal') canaima(ctx, R);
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
    if (!sprites[color]) {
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
      sprites[color] = c;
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

  // m: the match, or anything with venueKey and time.
  C.live = function (ctx, m) {
    const key = m && m.venueKey;
    if (!C.VENUES[key]) return;
    ctx.save();
    if (key === 'sal') liveCanaima(ctx, m.time || 0);
    else liveCaracas(ctx, m.time || 0, key === 'ccn');
    ctx.restore();
  };
})();
