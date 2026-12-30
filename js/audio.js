'use strict';
// Fight Soccer — audio: every sound and beat is synthesised, there are no audio files.
(function () {
  const FS = window.FS;
  const A = (FS.Audio = { ctx: null, muted: false, song: null });
  let master, sfxG, musG, crowdG, noiseBuf;
  let nextT = 0;
  let step = 0;

  A.unlock = function () {
    try {
      if (!A.ctx) init();
      if (A.ctx && A.ctx.state === 'suspended') A.ctx.resume();
    } catch (e) {
      /* audio is optional */
    }
  };

  function init() {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const c = (A.ctx = new AC());
    master = c.createGain();
    master.gain.value = A.muted ? 0 : 0.6;
    const comp = c.createDynamicsCompressor();
    master.connect(comp);
    comp.connect(c.destination);
    sfxG = c.createGain();
    sfxG.gain.value = 0.9;
    sfxG.connect(master);
    musG = c.createGain();
    musG.gain.value = 0.3;
    musG.connect(master);
    noiseBuf = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    // Constant crowd murmur.
    const src = c.createBufferSource();
    src.buffer = noiseBuf;
    src.loop = true;
    const bp = c.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 650;
    bp.Q.value = 0.4;
    crowdG = c.createGain();
    crowdG.gain.value = 0;
    src.connect(bp);
    bp.connect(crowdG);
    crowdG.connect(master);
    src.start();
    nextT = c.currentTime + 0.1;
  }

  function tone(f, dur, o) {
    o = o || {};
    const c = A.ctx;
    const t = c.currentTime + (o.at || 0);
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = o.type || 'sine';
    osc.frequency.setValueAtTime(f, t);
    if (o.to) osc.frequency.exponentialRampToValueAtTime(o.to, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(o.vol || 0.3, t + (o.att || 0.005));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g);
    g.connect(o.dest || sfxG);
    osc.start(t);
    osc.stop(t + dur + 0.03);
  }

  function noise(dur, o) {
    o = o || {};
    const c = A.ctx;
    const t = c.currentTime + (o.at || 0);
    const src = c.createBufferSource();
    src.buffer = noiseBuf;
    const fl = c.createBiquadFilter();
    fl.type = o.ft || 'lowpass';
    fl.frequency.setValueAtTime(o.f || 2000, t);
    if (o.fto) fl.frequency.exponentialRampToValueAtTime(o.fto, t + dur);
    fl.Q.value = o.q || 0.8;
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(o.vol || 0.3, t + (o.att || 0.004));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(fl);
    fl.connect(g);
    g.connect(o.dest || sfxG);
    src.start(t, Math.random());
    src.stop(t + dur + 0.03);
  }

  const S = {
    kick() { noise(0.09, { vol: 0.5, f: 1800 }); tone(150, 0.12, { to: 50, vol: 0.6 }); },
    pass() { noise(0.05, { vol: 0.25, f: 2500 }); tone(190, 0.07, { to: 90, vol: 0.32 }); },
    bounce() { tone(120, 0.06, { to: 70, vol: 0.16 }); },
    whoosh() { noise(0.16, { vol: 0.2, ft: 'bandpass', f: 900, fto: 2600 }); },
    punch() { noise(0.12, { vol: 0.7, f: 1200 }); tone(110, 0.14, { to: 45, vol: 0.7, type: 'square' }); },
    tackle() { noise(0.25, { vol: 0.4, ft: 'bandpass', f: 500 }); tone(90, 0.1, { to: 50, vol: 0.5 }); },
    jump() { tone(280, 0.12, { to: 520, vol: 0.1, type: 'triangle' }); },
    whistle() { tone(2300, 0.3, { vol: 0.13, type: 'square' }); tone(2390, 0.3, { vol: 0.1, type: 'square' }); },
    final() {
      for (const at of [0, 0.4]) tone(2300, 0.25, { at, vol: 0.13, type: 'square' });
      tone(2300, 0.9, { at: 0.8, vol: 0.13, type: 'square' });
      tone(2390, 0.9, { at: 0.8, vol: 0.1, type: 'square' });
    },
    bell() {
      for (const at of [0, 0.17, 0.34]) {
        tone(1320, 0.6, { at, vol: 0.3, type: 'triangle' });
        tone(2650, 0.4, { at, vol: 0.12 });
      }
    },
    goal() {
      noise(2.8, { vol: 0.55, ft: 'bandpass', f: 800, fto: 1400, att: 0.3, q: 0.4 });
      for (const f of [233, 311, 392]) tone(f, 1.1, { vol: 0.16, type: 'sawtooth', att: 0.03 });
    },
    item() { [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.12, { at: i * 0.06, vol: 0.2, type: 'triangle' })); },
    freeze() { tone(1800, 0.5, { to: 400, type: 'triangle', vol: 0.22 }); noise(0.3, { ft: 'highpass', f: 4000, vol: 0.2 }); },
    cluck() { tone(700, 0.07, { to: 400, type: 'square', vol: 0.16 }); tone(900, 0.09, { at: 0.09, to: 500, type: 'square', vol: 0.16 }); },
    bark() {
      for (const at of [0, 0.19]) {
        tone(330, 0.11, { at, to: 150, type: 'sawtooth', vol: 0.3 });
        noise(0.09, { at, vol: 0.35, ft: 'bandpass', f: 900, fto: 450 });
      }
    },
    hairball() {
      for (const at of [0, 0.16, 0.32]) noise(0.1, { at, vol: 0.35, ft: 'bandpass', f: 700, fto: 350, q: 2 });
      tone(170, 0.3, { at: 0.46, to: 80, type: 'sawtooth', vol: 0.25 });
      noise(0.2, { at: 0.5, vol: 0.4, ft: 'bandpass', f: 500, fto: 200 });
    },
    card() { tone(2400, 0.2, { vol: 0.13, type: 'square' }); },
    save() { noise(0.1, { vol: 0.4, f: 900 }); tone(200, 0.1, { to: 120, vol: 0.4 }); },
    fire() { noise(0.5, { vol: 0.5, ft: 'bandpass', f: 300, fto: 1500 }); tone(80, 0.4, { to: 220, type: 'sawtooth', vol: 0.25 }); },
    ko() { tone(400, 0.5, { to: 60, type: 'sawtooth', vol: 0.35 }); noise(0.3, { vol: 0.6, f: 700 }); },
    menu() { tone(660, 0.05, { type: 'square', vol: 0.1 }); },
    ok() { tone(660, 0.07, { type: 'square', vol: 0.12 }); tone(990, 0.1, { at: 0.07, type: 'square', vol: 0.12 }); },
    back() { tone(500, 0.07, { type: 'square', vol: 0.1 }); tone(330, 0.1, { at: 0.07, type: 'square', vol: 0.1 }); },
    full() { [659, 784, 988, 1319].forEach((f, i) => tone(f, 0.16, { at: i * 0.07, vol: 0.22, type: 'square' })); },
    star() { noise(0.6, { vol: 0.4, ft: 'bandpass', f: 400, fto: 3200 }); [392, 523, 659, 1047].forEach((f, i) => tone(f, 0.35, { at: i * 0.05, vol: 0.18, type: 'sawtooth' })); },
    boom() { noise(0.55, { vol: 0.5, f: 900, fto: 120 }); tone(95, 0.4, { to: 38, vol: 0.5 }); noise(0.5, { at: 0.16, vol: 0.12, ft: 'highpass', f: 5000 }); },
    draft() { tone(110, 0.25, { to: 55, vol: 0.55 }); [523, 784, 1047].forEach((f, i) => tone(f, 0.18, { at: 0.05 + i * 0.07, vol: 0.2, type: 'triangle' })); },
    count() { tone(520, 0.12, { type: 'square', vol: 0.14 }); },
  };

  A.sfx = function (name) {
    if (!A.ctx || A.ctx.state !== 'running') return;
    const f = S[name];
    if (!f) return;
    try {
      f();
    } catch (e) {
      /* ignore */
    }
  };

  A.crowd = function (level) {
    if (!A.ctx || !crowdG) return;
    crowdG.gain.setTargetAtTime(level * 0.07, A.ctx.currentTime, 0.5);
  };

  A.toggleMute = function () {
    A.muted = !A.muted;
    if (master) master.gain.value = A.muted ? 0 : 0.6;
  };

  // ------------------------------------------------------------- music
  // 16-step drum strings and 32-step note lists (semitones above root, null = rest).
  const _ = null;
  const SONGS = {
    rio: {
      bpm: 104, root: 110, leadType: 'triangle', bassType: 'triangle',
      kick: 'x..x..x.x..x..x.', snare: '..x..xx...x.x.x.', hat: 'xxxxxxxxxxxxxxxx', bell: 'x.o.xx.o.x.oo.x.',
      bass: [0, _, _, 0, _, _, 7, _, 5, _, _, 5, _, _, 7, _, 0, _, _, 0, _, _, 7, _, 2, _, _, 2, _, 4, 7, _],
      lead: [12, _, 16, _, 19, 16, _, 12, _, 14, _, 17, _, 14, _, _, 12, _, 16, _, 19, 21, _, 19, _, 17, 16, _, 14, _, 12, _],
    },
    bue: {
      bpm: 94, root: 110, leadType: 'square', bassType: 'triangle',
      kick: 'x...x...x...x...', snare: '..xx..xx..xx..xx', hat: '..x...x...x...x.', bell: '................',
      bass: [0, _, _, _, 7, _, 0, _, 0, _, _, _, 7, _, 0, _, 5, _, _, _, 12, _, 5, _, 7, _, _, _, 14, _, 7, _],
      lead: [12, _, 15, _, 19, _, 15, _, 12, _, _, _, _, _, _, _, 17, _, 15, _, 14, _, 12, _, 14, _, _, _, 10, _, _, _],
    },
    par: {
      bpm: 122, root: 87.31, leadType: 'sawtooth', bassType: 'sawtooth',
      kick: 'x...x...x...x...', snare: '....x.......x...', hat: '..x...x...x...x.', bell: '................',
      bass: [_, _, 0, _, _, _, 0, _, _, _, 0, _, _, 3, 0, _, _, _, 8, _, _, _, 8, _, _, _, 5, _, _, 7, 5, _],
      lead: [_, _, _, 12, _, _, 15, _, _, _, _, 12, _, 19, _, _, _, _, _, 20, _, _, 15, _, _, _, _, 17, _, _, 15, _],
    },
  };

  A.music = function (key) {
    // A chapter's own court says whose song it borrows.
    A.song = SONGS[key] || SONGS[((FS.VENUES && FS.VENUES[key]) || {}).song] || null;
    step = 0;
    if (A.ctx) nextT = A.ctx.currentTime + 0.1;
  };

  // Called every frame; schedules a little ahead of the audio clock.
  A.tick = function () {
    const c = A.ctx;
    if (!c || !A.song || c.state !== 'running') return;
    const s = A.song;
    const spb = 60 / s.bpm / 4;
    if (nextT < c.currentTime) nextT = c.currentTime + 0.05;
    while (nextT < c.currentTime + 0.12) {
      schedule(s, step, nextT - c.currentTime, spb);
      step = (step + 1) % 32;
      nextT += spb;
    }
  };

  function schedule(s, i, at, spb) {
    const k = i % 16;
    if (s.kick[k] === 'x') tone(120, 0.16, { at, to: 42, vol: 0.9, dest: musG });
    if (s.snare[k] === 'x') noise(0.07, { at, vol: 0.3, ft: 'highpass', f: 1800, dest: musG });
    if (s.hat[k] === 'x') noise(0.025, { at, vol: k % 4 === 2 ? 0.2 : 0.08, ft: 'highpass', f: 7000, dest: musG });
    if (s.bell[k] !== '.') tone(s.bell[k] === 'x' ? 1180 : 880, 0.09, { at, vol: 0.07, type: 'square', dest: musG });
    const b = s.bass[i];
    if (b !== null) tone(s.root * Math.pow(2, b / 12), spb * 1.8, { at, vol: s.bassType === 'sawtooth' ? 0.28 : 0.5, type: s.bassType, dest: musG });
    const l = s.lead[i];
    if (l !== null) tone(s.root * 2 * Math.pow(2, l / 12), spb * 1.6, { at, vol: s.leadType === 'triangle' ? 0.2 : 0.09, type: s.leadType, dest: musG });
  }
})();
