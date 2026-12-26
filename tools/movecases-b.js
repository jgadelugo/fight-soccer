'use strict';
// The cases of the keepers', defenders' and forwards' moves for
// tools/movematchcheck.js. Not a check itself.
module.exports = function (t) {
  const { CASES, FS, Mv, stage, place, send, run, give, effect, clean, refused, whistles, fire, check, shotAt, armed, keeperCommon } = t;
  const down = (o) => o.state === 'down';
  // A stage with the man at (x, y): who else is where, and who has the ball.
  const at = (id, x, y, o) => () => {
    const s = stage(id, x, y);
    (o.foes || []).forEach((q, i) => q && place(s.foes[i], q[0], q[1]));
    (o.mates || []).forEach((q, i) => q && place(s.mates[i], q[0], q[1]));
    if (o.ball === 'me') give(s.m, s.p);
    else if (o.ball === 'foe') give(s.m, s.foes[0]);
    else if (o.ball === 'mate') give(s.m, s.mates[0]);
    return s;
  };
  // Spent only when allowed, and over after every whistle.
  const basics = (id, setup, not, why) => {
    const s = setup();
    not(s);
    refused(s, id + ' ' + why);
    const q = setup();
    q.m.meter[0] = 0.8;
    refused(q, id + ' without a full meter');
    whistles(id, setup);
  };
  const noBall = (s) => {
    s.m.ball.owner = null;
    Object.assign(s.m.ball, { x: 200, y: 40, vx: 0, vy: 0 });
  };
  const own = (s) => give(s.m, s.mates[0]);

  // ------------------------------------------------------------ keepers
  const goal = (id, more) => () => {
    const setup = () => stage(id, 0, 0);
    more(id, setup);
    keeperCommon(id, setup);
  };
  CASES['arana.web'] = goal('arana.web', (id, setup) => {
    let s = setup();
    shotAt(s, { z: 8, vz: 40, v: 700 });
    check(run(s.m, 1.2, () => s.m.ball.owner === s.keeper), id + ': a low one sticks, no rebound');
    s = setup();
    shotAt(s, { z: 140, vz: 120, v: 800 });
    check(!run(s.m, 0.8, () => s.m.ball.owner === s.keeper), id + ': a high one is out of its reach');
  });
  CASES['arana.thread'] = goal('arana.thread', (id, setup) => {
    const s = setup();
    shotAt(s, { y: 340, v: 560 });
    run(s.m, 1.2, () => !!effect(s.m, 'drop'));
    const e = effect(s.m, 'drop');
    check(e && Math.abs(e.y - FS.PITCH.h / 2) < 30 && e.x < 320, id + ': swings across and leaves it in the middle');
  });
  CASES['arana.dome'] = goal('arana.dome', (id, setup) => {
    let s = setup();
    s.m.aiKeeper = () => {};
    shotAt(s, { y: 340, v: 420 });
    s.keeper.ai.shotId = -1;
    s.m.keeperSignature(s.keeper);
    run(s.m, 0.8);
    check(s.m.ball.vx > 0 && s.m.score[1] === 0, id + ': the web throws it back');
    s = setup();
    s.m.aiKeeper = () => {};
    shotAt(s, { y: 340, v: 420 });
    s.m.ball.x = 900;
    s.m.ball.vx = 0;
    s.m.keeperSignature(s.keeper);
    run(s.m, 1.6);
    Object.assign(s.m.ball, { x: 200, y: 330, z: 20, vx: -420, vz: 100 });
    run(s.m, 0.8);
    check(s.m.score[1] === 1, id + ': and late, it is gone');
  });
  CASES['dibu.fake'] = goal('dibu.fake', (id, setup) => {
    const s = setup();
    shotAt(s, { x: 500, v: 500, y: 330 });
    run(s.m, 0.12);
    check(s.keeper.mvGrip < 1 && s.keeper.mvPose === 'fakeout', id + ': first a hop the wrong way, short arms');
    run(s.m, 0.35);
    check(!effect(s.m, 'fake') || s.keeper.mvGrip > 1.5 || s.m.ball.owner === s.keeper, id + ': then he springs back, long arms');
  });
  CASES['dibu.stare'] = goal('dibu.stare', (id, setup) => {
    let s = setup();
    shotAt(s, { z: 100, vz: 180, v: 800 });
    check(run(s.m, 1, () => s.m.ball.owner === s.keeper), id + ': anything lifted is his');
    s = setup();
    shotAt(s, { y: 340, z: 6, vz: 0, v: 800 });
    run(s.m, 0.25);
    check(s.keeper.mvGrip < 1, id + ': shorter arms along the floor');
  });
  CASES['dibu.mirror'] = goal('dibu.mirror', (id, setup) => {
    const s = setup();
    shotAt(s);
    run(s.m, 0.3);
    check(effect(s.m, 'mirror'), id + ': two more of him');
    check(Mv.aimErr(s.m, s.foes[0]) !== 0 && Mv.aimErr(s.m, s.mates[0]) === 0, id + ': only their aim strays');
  });

  // ------------------------------------------------------------ defenders
  CASES['capitano.lockdown'] = () => {
    const id = 'capitano.lockdown';
    const setup = at(id, 520, 300, { foes: [[700, 284], [380, 200], [700, 100]], ball: 'foe' });
    let s = setup();
    fire(s, 0, 0, id);
    run(s.m, 0.5);
    s.m.pass(s.foes[0], s.foes[1]);
    check(run(s.m, 1.5, () => s.m.ball.owner) && s.m.ball.owner === s.p, id + ': cuts out the pass through it');
    s = setup();
    fire(s, 0, 0, id);
    run(s.m, 0.5);
    s.m.pass(s.foes[0], s.foes[2]);
    run(s.m, 1.5, () => s.m.ball.owner);
    check(s.m.ball.owner === s.foes[2], id + ': the other man is free');
    basics(id, setup, (q) => place(q.p, 1100, 500), 'nowhere near a lane');
  };
  const slides = (id, taken) => () => {
    const setup = at(id, 440, 284, { foes: [[600, 284]], ball: 'foe' });
    let s = setup();
    fire(s, 0, 0, id);
    run(s.m, 0.25);
    check(Math.abs(s.p.x - 440) < 4 && effect(s.m, 'charge'), id + ': a warning first, going nowhere');
    run(s.m, 1.2, () => down(s.foes[0]));
    taken(s, id);
    s = setup();
    fire(s, 0, 0, id);
    run(s.m, 0.1);
    place(s.foes[0], 600, 390);
    give(s.m, s.foes[0]);
    run(s.m, 1.1);
    check(!down(s.foes[0]) && s.m.ball.owner === s.foes[0], id + ': stepping out of the lane beats it');
    check(Mv.locked(s.p), id + ': and he is stuck for a while after');
    basics(id, setup, own, 'while his own side has it');
  };
  CASES['capitano.sweep'] = slides('capitano.sweep', (s, id) => check(down(s.foes[0]) && !s.m.ball.owner && s.m.ball.lastTeam === 0 && Math.abs(s.m.ball.vy) > 100, id + ': brushes it out towards the side, loose'));
  CASES['capitano.rampart'] = slides('capitano.rampart', (s, id) => check(down(s.foes[0]) && run(s.m, 1, () => s.p.x > 800), id + ': goes right through and on'));
  CASES['bala.ricochet'] = () => {
    const id = 'bala.ricochet';
    const setup = at(id, 780, 170, { ball: 'me' });
    const s = setup();
    fire(s, 0, 0, id);
    run(s.m, 0.6);
    const e = effect(s.m, 'flight');
    check(e && e.wy < 10, id + ': off a marked spot on the wall');
    basics(id, setup, (q) => (place(q.p, 300, 170), give(q.m, q.p)), 'from too far');
  };
  CASES['bala.fuse'] = () => {
    const id = 'bala.fuse';
    const setup = at(id, 860, 284, { ball: 'me' });
    let s = setup();
    s.m.aiKeeper = () => {};
    fire(s, 0, 0, id);
    run(s.m, 0.6);
    check(Math.hypot(s.m.ball.vx, s.m.ball.vy) < 340 && effect(s.m, 'fuse'), id + ': it dawdles');
    run(s.m, 0.55);
    check(s.m.score[0] === 1 || Math.hypot(s.m.ball.vx, s.m.ball.vy) > 700, id + ': then it goes');
    s = setup();
    fire(s, 0, 0, id);
    run(s.m, 0.6);
    place(s.foes[0], s.m.ball.x + 30, s.m.ball.y);
    check(run(s.m, 0.5, () => s.m.ball.owner === s.foes[0]), id + ': step in while it is slow and it is yours');
    basics(id, setup, noBall, 'without the ball');
  };
  CASES['bala.corkscrew'] = () => {
    const id = 'bala.corkscrew';
    const setup = at(id, 800, 284, { ball: 'me' });
    const s = setup();
    s.m.aiKeeper = () => {};
    fire(s, 0, 0, id);
    run(s.m, 0.6);
    let lo = 999;
    let hi = 0;
    run(s.m, 1.2, () => {
      if (effect(s.m, 'screw')) {
        lo = Math.min(lo, s.m.ball.y);
        hi = Math.max(hi, s.m.ball.y);
      }
      return false;
    });
    check(hi - lo > 110, id + ': out one way and back the other (' + Math.round(hi - lo) + ')');
    basics(id, setup, noBall, 'without the ball');
  };
  CASES['tarzan.leap'] = () => {
    const id = 'tarzan.leap';
    const setup = at(id, 440, 284, { foes: [[660, 284], [690, 310]], ball: 'foe' });
    let s = setup();
    fire(s, 0, 0, id);
    let high = 0;
    run(s.m, 1.1, () => ((high = Math.max(high, s.p.z)), false));
    check(high > 60 && s.m.ball.owner === s.p && down(s.foes[1]), id + ': comes down on the lot of them');
    s = setup();
    fire(s, 0, 0, id);
    run(s.m, 0.1);
    place(s.foes[0], 660, 420);
    place(s.foes[1], 690, 450);
    give(s.m, s.foes[0]);
    run(s.m, 0.95);
    check(!down(s.foes[0]) && s.m.ball.owner === s.foes[0] && Mv.locked(s.p), id + ': walk out of the circle and he lands behind the play');
    basics(id, setup, (q) => (q.p.z = 30), 'in mid-air');
  };
  const shout = (id, out, wait) => () => {
    const setup = at(id, 440, 284, { foes: [[660, 284]], ball: 'foe' });
    let s = setup();
    fire(s, 0, 0, id);
    run(s.m, 0.3);
    check(!down(s.foes[0]), id + ': a warning first');
    run(s.m, wait);
    check(down(s.foes[0]), id + ': then it gets him');
    s = setup();
    fire(s, 0, 0, id);
    run(s.m, 0.1);
    out(s);
    run(s.m, wait + 0.4);
    check(!down(s.foes[0]), id + ': and can be got out of');
    basics(id, setup, noBall, 'with nobody carrying it');
  };
  CASES['tarzan.call'] = shout('tarzan.call', (s) => place(s.foes[0], 660, 380), 0.6);
  CASES['tarzan.king'] = shout('tarzan.king', (s) => {
    send(s.m, null, () => null);
    s.m.aiOutfield = (p) => {
      p.ix = p.iy = 0;
      if (p === s.foes[0] && p.z === 0 && s.m.mvs.some((e) => e.k === 'quake' && Math.abs(p.x - e.x0 - e.way * Math.max(0, e.t - e.wind) * e.sp) < 50 && e.t > e.wind)) p.vz = 470;
    };
  }, 1);
  CASES['juancho.haunted'] = () => {
    const id = 'juancho.haunted';
    const setup = at(id, 940, 284, { ball: 'me' });
    const s = setup();
    fire(s, 0, 0, id);
    run(s.m, 0.45);
    const e = effect(s.m, 'ghost');
    check(e && (e.y1 - 284) * s.m.ball.vy < 0, id + ': the ghost goes one way, the ball the other');
    check(Mv.fog(s.m, s.theirs) > 0, id + ': and their keeper is a moment late');
    basics(id, setup, noBall, 'without the ball');
  };
  CASES['juancho.boo'] = () => {
    const id = 'juancho.boo';
    const setup = at(id, 480, 440, { foes: [[760, 284], [420, 200], [760, 90]], ball: 'foe' });
    let s = setup();
    fire(s, 0, 0, id);
    const e = effect(s.m, 'boo');
    run(s.m, 0.4);
    check(e && Math.abs(s.p.y - 440) < 5, id + ': the shadow first');
    run(s.m, 0.3);
    check(e && Math.hypot(s.p.x - e.x, s.p.y - e.y) < 30 && effect(s.m, 'guard'), id + ': then he is there');
    check(s.m.mvs.filter((o) => o.k === 'guard').length === 1, id + ': standing there once');
    s.m.pass(s.foes[0], s.m.players[e.to]);
    run(s.m, 1.2, () => s.m.ball.owner);
    check(s.m.ball.owner === s.p, id + ': and has the pass through it');
    s = setup();
    fire(s, 0, 0, id);
    const q = effect(s.m, 'boo');
    run(s.m, 0.8);
    s.m.pass(s.foes[0], s.foes.find((o) => o !== s.foes[0] && s.m.players.indexOf(o) !== q.to));
    run(s.m, 1.2, () => s.m.ball.owner);
    check(s.m.ball.owner !== s.p, id + ': pass somewhere else');
    basics(id, setup, noBall, 'with no lane to haunt');
  };
  CASES['juancho.midnight'] = () => {
    const id = 'juancho.midnight';
    const setup = at(id, 900, 284, { ball: 'mate' });
    const s = setup();
    fire(s, 0, 0, id);
    check(Mv.fog(s.m, s.theirs) >= 0.2 && Mv.fog(s.m, s.keeper) === 0 && !(s.theirs.frozen > 0), id + ': their keeper is late, not frozen');
    run(s.m, 3.6);
    check(Mv.fog(s.m, s.theirs) === 0, id + ': dawn');
    const q = setup();
    q.m.meter[0] = 0.5;
    refused(q, id + ' without a full meter');
    whistles(id, setup);
  };
  CASES['caroloca.rewind'] = () => {
    const id = 'caroloca.rewind';
    const setup = () => {
      const s = stage(id, 400, 284);
      send(s.m, s.p, () => ({ x: 900, y: 284 }));
      run(s.m, 1.5);
      send(s.m, null, () => null);
      s.p.vx = 0;
      place(s.foes[0], s.p.x + 250, 100);
      give(s.m, s.foes[0]);
      return s;
    };
    const s = setup();
    const x = s.p.x;
    const ball = [s.m.ball.x, s.m.ball.y];
    const others = s.foes.map((o) => o.x);
    const clock = s.m.clock;
    fire(s, 0, 0, id);
    check(x - s.p.x > 70, id + ': she is back where she was (' + Math.round(x - s.p.x) + ')');
    check(s.m.ball.x === ball[0] && s.m.ball.y === ball[1] && s.m.clock === clock && s.foes.every((o, i) => o.x === others[i]), id + ': and nothing else has moved');
    const q = stage(id, 400, 284);
    refused(q, id + ' standing still');
    whistles(id, setup);
  };
  CASES['caroloca.rush'] = () => {
    const id = 'caroloca.rush';
    const setup = at(id, 500, 284, { mates: [[760, 250]], ball: 'me' });
    const s = setup();
    fire(s, 1, -0.1, id);
    check(run(s.m, 1.5, () => s.m.ball.owner === s.mates[0]), id + ': the pass gets there');
    run(s.m, 0.1);
    check(s.mates[0].mvK > 1.3, id + ': and he is off');
    s.m.shoot(s.mates[0], 0.7, 0, 0);
    run(s.m, 0.1);
    check(!s.mates[0].mvK, id + ': a shot ends the ride');
    basics(id, setup, noBall, 'without the ball');
  };
  CASES['caroloca.tunnel'] = () => {
    const id = 'caroloca.tunnel';
    const setup = at(id, 500, 284, { foes: [[700, 284]], mates: [[640, 284]], ball: 'foe' });
    const s = setup();
    fire(s, 1, 0, id);
    run(s.m, 0.2);
    check(s.foes[0].slowT > 0 && s.mates[0].slowT > 0 && s.p.slowT > 0, id + ': everybody in it wades, her side too');
    check(!(s.foes[1].slowT > 0), id + ': outside it nobody does');
    run(s.m, 5.6);
    check(!effect(s.m, 'tunnel'), id + ': it closes');
    const q = setup();
    q.m.meter[0] = 0.5;
    refused(q, id + ' without a full meter');
    whistles(id, setup);
  };

  // ------------------------------------------------------------ forwards
  CASES['rei.royal'] = () => {
    const id = 'rei.royal';
    const cross = () => {
      const s = stage(id, 960, 300);
      place(s.mates[0], 960, 80);
      s.mates[0].noBallT = 3;
      Object.assign(s.m.ball, { owner: null, x: 990, y: 90, z: 60, vx: 0, vy: 330, vz: 260, lastTeam: 0, lastKicker: s.mates[0], passTo: s.p, passAt: s.m.time });
      s.m.ball.kickId++;
      return s;
    };
    let s = cross();
    s.m.aiKeeper = () => {};
    fire(s, 0, 0, id);
    let shot = false;
    run(s.m, 1.2, () => ((shot = shot || (s.m.ball.shot && s.m.ball.lastKicker === s.p)), false));
    check(shot, id + ': meets it early and volleys');
    s = cross();
    fire(s, 0, 0, id);
    s.m.ball.kickId++;
    Object.assign(s.m.ball, { x: 100, y: 100, z: 0, vx: 0, vy: 0, vz: 0 });
    run(s.m, 1);
    check(Mv.locked(s.p) && s.p.mvPose === 'flop', id + ': no ball, and he is in a heap');
    basics(id, cross, (q) => noBall(q), 'with nothing coming');
  };
  const flick = (id) => () => {
    const setup = at(id, 620, 284, { mates: [[840, 260]], foes: [[720, 275]], ball: 'me' });
    const s = setup();
    fire(s, 1, -0.1, id);
    run(s.m, 0.55);
    const e = effect(s.m, 'drop');
    check(e && s.m.ball.z > 80, id + ': up over the man in the way');
    basics(id, setup, noBall, 'without the ball');
  };
  CASES['rei.crown'] = flick('rei.crown');
  CASES['rei.solar'] = () => {
    const id = 'rei.solar';
    const setup = at(id, 830, 284, { ball: 'me' });
    let s = setup();
    fire(s, 0, 0, id);
    run(s.m, 0.8);
    check(s.m.ball.owner === s.p && s.p.mvPose === 'hang', id + ': he hangs there with the line showing');
    run(s.m, 0.3);
    check(s.m.isSpecial() && effect(s.m, 'flight'), id + ': then the sun comes down');
    s = setup();
    fire(s, 0, 0, id);
    run(s.m, 0.3);
    const q = effect(s.m, 'wind').plan;
    place(s.foes[0], q.x0 + (q.x1 - q.x0) * 0.3, q.y0 + (q.y1 - q.y0) * 0.3);
    run(s.m, 1.1);
    check(s.m.score[0] === 0 && !s.m.ball.shot, id + ': a body on the line stops it');
    basics(id, setup, noBall, 'without the ball');
  };
  CASES['diez.switch'] = () => {
    const id = 'diez.switch';
    const setup = at(id, 700, 284, { mates: [[560, 320]], foes: [[780, 284]], ball: 'me' });
    const s = setup();
    fire(s, 0, 0, id);
    run(s.m, 0.45);
    check(s.foes[0].dizzy > 0 && s.m.ball.vx < 0, id + ': he bites, the ball goes back');
    check(run(s.m, 1.2, () => s.m.ball.owner === s.mates[0]), id + ': to the man behind');
    basics(id, setup, (q) => place(q.mates[0], 1000, 100), 'with nobody behind');
  };
  CASES['diez.lawyer'] = () => {
    const id = 'diez.lawyer';
    const setup = at(id, 600, 284, { foes: [[668, 290]], ball: 'me' });
    let fouls = 0;
    let past = 0;
    for (let i = 0; i < 40; i++) {
      const s = setup();
      for (let k = 0; k < i * 7; k++) Math.random();
      s.m.signature(s.p, 0, -1);
      send(s.m, s.p, () => ({ x: 1100, y: s.p.y }));
      run(s.m, 1);
      if (s.m.ball.owner === s.foes[0]) fouls++;
      else if (s.p.x > s.foes[0].x - 10) past++;
      FS.CareerMatch.end();
    }
    check(past > 20 && fouls < 20, id + ': gets past most times (' + past + '/40, ' + fouls + ' given against him)');
    basics(id, setup, (q) => place(q.foes[0], 900, 290), 'with nobody close');
  };
  CASES['diez.divine'] = () => {
    const id = 'diez.divine';
    const setup = at(id, 850, 284, { ball: 'me' });
    const s = setup();
    fire(s, 0, 0, id);
    let high = 0;
    run(s.m, 1.5, () => ((high = Math.max(high, s.m.ball.z)), false));
    check(high > 250 && effect(s.m, 'divine'), id + ': out of the clouds (' + Math.round(high) + ')');
    basics(id, setup, (q) => (place(q.p, 300, 284), give(q.m, q.p)), 'from too far');
  };
  CASES['pulga.nutmeg'] = () => {
    const id = 'pulga.nutmeg';
    const setup = at(id, 600, 284, { foes: [[668, 286]], ball: 'me' });
    let s = setup();
    fire(s, 0, 0, id);
    check(effect(s.m, 'wind') && s.m.ball.owner === s.p, id + ': he looks down at the feet first');
    run(s.m, 0.65);
    check(s.m.ball.x > s.foes[0].x + 30 && !s.m.ball.owner, id + ': through, and loose beyond him');
    s = setup();
    fire(s, 0, 0, id);
    run(s.m, 0.24);
    place(s.foes[1], 765, 288);
    run(s.m, 0.05); // off it goes
    run(s.m, 1, () => s.m.ball.owner);
    check(s.m.ball.owner === s.foes[1], id + ': a second man behind has it');
    basics(id, setup, (q) => place(q.foes[0], 900, 290), 'with no legs close');
  };
  CASES['pulga.dime'] = () => {
    const id = 'pulga.dime';
    const setup = () => {
      const s = at(id, 640, 284, { foes: [[730, 284]], ball: 'me' })();
      s.m.startSlide(s.foes[0], -1, 0);
      run(s.m, 0.05);
      return s;
    };
    const s = setup();
    fire(s, 0, 0, id);
    run(s.m, 0.45);
    check(s.m.ball.owner === s.p && s.foes[0].dizzy > 0, id + ': the slide goes by');
    basics(id, setup, (q) => place(q.foes[0], 900, 290), 'with nobody diving in');
  };
  CASES['pulga.firefly'] = () => {
    const id = 'pulga.firefly';
    const setup = at(id, 600, 284, { foes: [[660, 290]], ball: 'me' });
    const s = setup();
    fire(s, 0, 0, id);
    run(s.m, 0.2);
    check(s.foes[0].dizzy > 0 && s.p.mvK > 1, id + ': a lit cut past him');
    s.m.pass(s.p, s.mates[0]);
    run(s.m, 0.1);
    check(!effect(s.m, 'firefly') && !s.p.mvK, id + ': over at the first pass');
    basics(id, setup, noBall, 'without the ball');
  };
  // ------------------------------------------------------------ feats
  const lineOf = (s, p) => FS.MoveTrack.report(s.m)[s.m.players.indexOf(p)];
  // p shoots from close in at an empty goal; true when it has gone in.
  const tapIn = (s, p) => {
    const g = s.m.goal(1 - p.team);
    s.m.aiKeeper = () => {};
    place(s.theirs, 300, 40);
    s.foes.forEach((q, i) => place(q, 150 + i * 60, 520));
    p.state = 'free';
    p.noBallT = 0;
    place(p, g.x - 150, g.cy);
    give(s.m, p);
    s.m.shoot(p, 0.8, 0, 0);
    return run(s.m, 1.5, () => s.m.score[p.team] > 0);
  };
  const also = (id, more) => {
    const was = CASES[id];
    CASES[id] = () => {
      was();
      more(id);
      FS.CareerMatch.end();
    };
  };
  also('becks.corner', (id) => {
    const s = stage(id, 800, 440);
    place(s.mates[0], 1000, 200);
    s.foes.forEach((q, i) => place(q, 200 + i * 60, 60));
    give(s.m, s.p);
    fire(s, 0.55, -0.8, id);
    check(run(s.m, 2.5, () => s.m.ball.owner === s.mates[0]), 'feat ' + id + ': the cross arrives');
    check(tapIn(s, s.mates[0]) && lineOf(s, s.p).feat === 1, 'feat ' + id + ': a goal set up counts ' + JSON.stringify(lineOf(s, s.p)));
  });
  also('loco.pinball', (id) => {
    const s = stage(id, 0, 0);
    place(s.mates[0], 700, 300);
    place(s.mates[1], 420, 380);
    shotAt(s);
    run(s.m, 1.2, () => !!effect(s.m, 'drop'));
    const e = effect(s.m, 'drop');
    s.foes.forEach((q, i) => place(q, 1100, 60 + i * 440));
    send(s.m, s.mates[0], () => (s.m.ball.z > 60 ? e : s.m.ball));
    check(run(s.m, 3, () => s.m.ball.owner === s.mates[0]), 'feat ' + id + ': his side gets it');
    run(s.m, 0.2);
    check(lineOf(s, s.keeper).feat === 1, 'feat ' + id + ': the bounced ball counts');
  });
  also('c.charge', (id) => {
    const s = stage(id, 440, 284);
    place(s.foes[0], 600, 284);
    give(s.m, s.foes[0]);
    fire(s, 0, 0, id);
    run(s.m, 2);
    check(tapIn(s, s.p) && lineOf(s, s.p).feat === 1, 'feat captain: a quick goal after the special counts ' + JSON.stringify(lineOf(s, s.p)));
  });
  also('oscar.freight', () => {
    const s = stage('oscar.freight', 500, 284);
    // The original again, on the same man.
    s.p.sig = Object.assign({}, FS.STARS.find((q) => q.id === 'oscar').sig);
    s.p.cdSig = 0;
    give(s.m, s.mates[0]);
    check(s.m.signature(s.p, 1, 0), 'feat oscar: OSCARZILLA goes off');
    for (let i = 0; i < 2; i++) {
      place(s.foes[i], s.p.x + 34, s.p.y + i * 12);
      run(s.m, 0.3);
    }
    check(lineOf(s, s.p).feat === 1, 'feat oscar: two sent flying in one counts ' + JSON.stringify(lineOf(s, s.p)));
  });
};
