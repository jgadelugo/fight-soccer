'use strict';
// The cases of js/moves/tricksters*.js for tools/movematchcheck.js. Not a check itself.
// Each move: it goes off, it is refused when it may not, its counter works, it is over
// after the whistles, and it notes what movetrack counts.
module.exports = function (t) {
  const { CASES, FS, Mv, stage, place, send, run, give, effect, clean, refused, whistles, check } = t;
  // Like the shared one, but a level 5 pick may have left some of the meter.
  const fire = (s, mx, my, what) => check(s.m.signature(s.p, mx || 0, my || 0) && s.m.meter[0] < 0.9, what + ' does not go off: ' + Mv.ready(s.m, s.p));

  // He is at (x, y) with the ball unless `mine` is false; a team mate has it then.
  const at = (id, x, y, more) => () => {
    const s = stage(id, x, y);
    place(s.theirs, 1224, 284);
    if (more) more(s);
    return s;
  };
  const own = (s) => give(s.m, s.p);
  // What the move told movetrack.
  const listen = (s) => {
    const notes = [];
    const note = s.m.mvNote;
    s.m.mvNote = function (p, type, data) {
      notes.push(type);
      return note.call(this, p, type, data);
    };
    return notes;
  };
  const loose = (s) => Object.assign(s.m.ball, { owner: null, x: 625, y: 40, z: 0, vx: 0, vy: 0, vz: 0 });
  const noBall = (id, setup) => {
    const s = setup();
    loose(s);
    refused(s, id + ' without the ball');
  };
  const noMeter = (id, setup) => {
    const s = setup();
    s.m.meter[0] = 0.9;
    refused(s, id + ' without a full meter');
  };
  const taken = (s) => () => s.m.ball.owner && s.m.ball.owner !== s.p;
  const usual = (id, setup, ball) => {
    if (ball !== false) noBall(id, setup);
    noMeter(id, setup);
    whistles(id, setup);
  };
  const special = (s) => s.m.isSpecial();

  // ------------------------------------------------------------ El Bicho
  CASES['bicho.meteor'] = () => {
    const id = 'bicho.meteor';
    const setup = at(id, 920, 284, own);
    let s = setup();
    const notes = listen(s);
    fire(s, 0, 0, id);
    run(s.m, 0.2);
    const w = effect(s.m, 'wind');
    check(w && w.plan.sx > 1100 && s.m.ball.owner === s.p, id + ': the spot it will hit is marked first');
    run(s.m, 0.3);
    const e = effect(s.m, 'meteor');
    check(e && !e.hit && special(s), id + ': then headed down at it');
    run(s.m, 0.5, () => e && e.hit);
    check(e && e.hit && s.m.ball.vz > 250, id + ': and it kicks up off the grass');
    check(notes.includes('shot') && notes.includes('feat:air'), id + ': a shot, met in the air');
    s = setup();
    fire(s, 0, 0, id);
    run(s.m, 0.55);
    const q = effect(s.m, 'meteor');
    if (q) place(s.foes[0], q.x, q.y);
    run(s.m, 0.6, () => s.m.ball.owner);
    check(s.m.ball.x < 1250 && (!s.m.ball.owner || s.m.ball.owner !== s.p), id + ': a man on the spot gets in the way');
    s = setup();
    place(s.p, 300, 284);
    give(s.m, s.p);
    refused(s, id + ' from too far');
    usual(id, setup);
  };

  CASES['bicho.hang'] = () => {
    const id = 'bicho.hang';
    const setup = at(id, 940, 300, (s) => {
      place(s.mates[0], 760, 140);
      give(s.m, s.mates[0]);
    });
    let s = setup();
    const notes = listen(s);
    fire(s, 0, 0, id);
    run(s.m, 0.25);
    check(s.p.z > 80 && s.p.mvPose === 'float' && effect(s.m, 'hang'), id + ': he goes up and stays');
    const got = run(s.m, 2, () => notes.includes('shot'));
    check(got && special(s) && notes.includes('feat:air'), id + ': the cross comes to him and he nods it');
    s = setup();
    fire(s, 0, 0, id);
    run(s.m, 3);
    check(s.p.z < 1 && clean(s.m), id + ': no cross, and he comes down');
    s = setup();
    fire(s, 0, 0, id);
    run(s.m, 0.2);
    loose(s);
    give(s.m, s.foes[0]);
    run(s.m, 0.1);
    check(!effect(s.m, 'hang') && effect(s.m, 'land') && Mv.locked(s.p), id + ': win the ball and he drifts down helpless');
    s = setup();
    give(s.m, s.p);
    refused(s, id + ' with the ball himself');
    s = setup();
    loose(s);
    refused(s, id + ' with nobody to cross it');
    s = setup();
    s.m.meter[0] = 0.9;
    refused(s, id + ' without a full meter');
    whistles(id, setup);
  };

  CASES['bicho.orbital'] = () => {
    const id = 'bicho.orbital';
    const setup = at(id, 820, 284, own);
    let s = setup();
    const notes = listen(s);
    fire(s, 0, 0, id);
    run(s.m, 0.2);
    const w = effect(s.m, 'wind');
    check(w && w.plan.x1 > 1000, id + ': the flight path is drawn first');
    run(s.m, 0.9);
    check(s.p.z > 150 && effect(s.m, 'orbit'), id + ': up into the sky (' + Math.round(s.p.z) + ')');
    const got = run(s.m, 1, () => notes.includes('shot'));
    check(got && special(s) && notes.includes('feat:air'), id + ': and a header at the far end');
    s = setup();
    fire(s, 0, 0, id);
    run(s.m, 0.75);
    const e = effect(s.m, 'orbit');
    if (e) place(s.foes[0], e.x1, e.y1);
    const notes2 = listen(s);
    run(s.m, 1.2);
    check(!notes2.includes('shot'), id + ': standing at the end of the path blocks it');
    s = setup();
    place(s.p, 1100, 284);
    give(s.m, s.p);
    refused(s, id + ' from too close');
    usual(id, setup);
  };

  // ------------------------------------------------------------ Dinho
  CASES['dinho.invisible'] = () => {
    const id = 'dinho.invisible';
    const setup = at(id, 600, 284, (s) => {
      place(s.mates[0], 800, 150);
      place(s.mates[1], 800, 430);
      own(s);
    });
    let s = setup();
    fire(s, 0.7, -0.7, id);
    run(s.m, 0.2);
    const w = effect(s.m, 'wind');
    check(w && w.plan.gy > 300, id + ': he shows the other team mate');
    run(s.m, 0.2);
    check(effect(s.m, 'decoy') && s.m.ball.vy < 0 && !s.m.ball.owner, id + ': and the ball, in plain sight, goes to the first');
    let got = run(s.m, 2, () => s.m.ball.owner);
    check(got && s.m.ball.owner === s.mates[0], id + ': it arrives');
    s = setup();
    fire(s, 0.7, -0.7, id);
    run(s.m, 0.4);
    place(s.foes[0], s.m.ball.x + s.m.ball.vx * 0.1, s.m.ball.y + s.m.ball.vy * 0.1);
    let far = 0;
    run(s.m, 1, () => ((far = Math.max(far, s.m.ball.x)), false));
    check(far < 760 && s.m.ball.owner !== s.mates[0], id + ': watch the ball and cut it out');
    s = setup();
    s.m.players.splice(s.m.players.indexOf(s.mates[1]), 1);
    refused(s, id + ' with one team mate');
    usual(id, setup);
  };

  CASES['dinho.samba'] = () => {
    const id = 'dinho.samba';
    const setup = at(id, 640, 284, (s) => {
      place(s.foes[0], 730, 284);
      own(s);
    });
    let s = setup();
    fire(s, 0, 0, id);
    run(s.m, 0.6);
    check(s.p.x < 540 && s.p.mvPose === 'moon' && s.m.ball.owner === s.p, id + ': backwards with the ball (' + Math.round(s.p.x) + ')');
    check(Mv.locked(s.p), id + ': no shooting while he dances');
    s = setup();
    fire(s, 0, 0, id);
    run(s.m, 0.1);
    s.m.ball.owner = null;
    give(s.m, s.foes[0]);
    run(s.m, 0.1);
    check(!effect(s.m, 'moon') && !s.p.mvDo, id + ': take the ball and the music stops');
    s = setup();
    place(s.foes[0], 1100, 540);
    refused(s, id + ' with nobody near');
    usual(id, setup);
  };

  CASES['dinho.carnival'] = () => {
    const id = 'dinho.carnival';
    const setup = at(id, 640, 284, (s) => {
      place(s.foes[0], 760, 284);
      own(s);
    });
    let s = setup();
    s.m.aiOutfield = Object.getPrototypeOf(s.m).aiOutfield;
    fire(s, 0, 0, id);
    check(effect(s.m, 'carnival').marks.length === 6, id + ': signs all over');
    check(!(s.p.fooled > 0) && !s.foes.some((o) => o.fooled > 0), id + ': nobody has the controls reversed');
    // Those who are not fooled carry on: the counter is to look at the ball.
    const e = effect(s.m, 'carnival');
    e.seen = {};
    e.seen[s.m.players.indexOf(s.foes[0])] = true;
    let mark = e.marks[s.m.players.indexOf(s.foes[0]) % 6];
    const d0 = Math.hypot(s.foes[0].x - mark.x, s.foes[0].y - mark.y);
    run(s.m, 0.5);
    check(Math.hypot(s.foes[0].x - mark.x, s.foes[0].y - mark.y) > d0 - 80, id + ': who keeps their eye on the ball is not led away');
    s = setup();
    s.m.aiOutfield = Object.getPrototypeOf(s.m).aiOutfield;
    place(s.foes[0], 760, 284);
    fire(s, 0, 0, id);
    const f = effect(s.m, 'carnival');
    f.seen = {};
    f.seen[s.m.players.indexOf(s.foes[0])] = false;
    mark = f.marks[s.m.players.indexOf(s.foes[0]) % 6];
    const d1 = Math.hypot(s.foes[0].x - mark.x, s.foes[0].y - mark.y);
    run(s.m, 0.5);
    check(Math.hypot(s.foes[0].x - mark.x, s.foes[0].y - mark.y) < d1 - 40, id + ': who believes it runs to the sign');
    usual(id, setup);
  };

  // ------------------------------------------------------------ Zizou
  CASES['zizou.counter'] = () => {
    const id = 'zizou.counter';
    const setup = at(id, 640, 284, (s) => {
      place(s.foes[0], 690, 284);
      own(s);
    });
    let s = setup();
    const notes = listen(s);
    fire(s, 0, 0, id);
    check(s.p.mvPose === 'karate', id + ': he raises his guard');
    run(s.m, 0.3);
    s.foes[0].dir = -1;
    s.m.startPunch(s.foes[0]);
    run(s.m, 0.3);
    check(s.foes[0].state === 'down' && s.p.state === 'free' && s.m.ball.owner === s.p && notes.includes('good'), id + ': punch him and you go down');
    s = setup();
    fire(s, 0, 0, id);
    run(s.m, 0.2);
    s.m.startSlide(s.foes[0], -1, 0);
    run(s.m, 0.4);
    check(s.foes[0].state === 'down' && s.p.state === 'free', id + ': a slide tackle the same');
    s = setup();
    fire(s, 0, 0, id);
    run(s.m, 3);
    check(clean(s.m), id + ': wait it out and it is wasted');
    s = setup();
    place(s.foes[0], 1100, 540);
    refused(s, id + ' with nobody near');
    usual(id, setup, false);
  };

  CASES['zizou.turn'] = () => {
    const id = 'zizou.turn';
    const setup = at(id, 640, 284, (s) => {
      place(s.foes[0], 690, 290);
      own(s);
    });
    let s = setup();
    fire(s, 0, 0, id);
    run(s.m, 0.2);
    check(s.p.mvPose === 'turn' && effect(s.m, 'vortex'), id + ': round he spins');
    run(s.m, 0.45);
    check(s.m.ball.owner === s.p && s.p.x > 690 && s.p.mvK > 1, id + ': past him and away');
    s = setup();
    fire(s, 0, 0, id);
    run(s.m, 0.15);
    place(s.foes[1], s.m.ball.x, s.m.ball.y);
    run(s.m, 0.05);
    check(s.m.ball.owner !== s.p, id + ': the ball is open behind him');
    s = setup();
    place(s.foes[0], 900, 290);
    refused(s, id + ' with nobody close');
    usual(id, setup);
  };

  CASES['zizou.bull'] = () => {
    const id = 'zizou.bull';
    const setup = at(id, 640, 284, (s) => {
      place(s.foes[0], 810, 284);
      give(s.m, s.foes[0]);
    });
    let s = setup();
    fire(s, 0, 0, id);
    check(effect(s.m, 'bull') && s.p.mvPose === 'matador' && !s.m.fight, id + ': the red ring first');
    const got = run(s.m, 1.6, () => s.m.fight);
    check(got && s.m.fight.a === s.p && s.m.fight.bar > 0.6 && s.m.fight.bar < 0.85, id + ': stay and he charges, a smaller edge than the headbutt');
    s.m.fight = null;
    s = setup();
    fire(s, 0, 0, id);
    run(s.m, 0.2);
    place(s.foes[0], 960, 420);
    give(s.m, s.foes[0]);
    run(s.m, 1.4);
    check(!s.m.fight && clean(s.m), id + ': step out of the ring and it is nothing');
    s = setup();
    place(s.foes[0], 1100, 540);
    refused(s, id + ' from too far');
    s = setup();
    loose(s);
    give(s.m, s.p);
    refused(s, id + ' with the ball');
    noMeter(id, setup);
    whistles(id, setup);
  };

  // ------------------------------------------------------------ Kyky
  CASES['kyky.after'] = () => {
    const id = 'kyky.after';
    const setup = at(id, 500, 284, (s) => {
      place(s.foes[0], 590, 290);
      own(s);
    });
    let s = setup();
    fire(s, 1, 0, id);
    run(s.m, 0.5);
    const e = effect(s.m, 'after');
    check(e && Math.abs(e.y - 284) < 2 && e.x > 600, id + ': the copy runs straight on');
    check(Math.abs(s.p.y - 284) > 60 && s.m.ball.owner === s.p, id + ': and the real one cuts away with the ball');
    s = setup();
    fire(s, 1, 0, id);
    run(s.m, 0.2);
    const f = effect(s.m, 'after');
    if (f) place(s.foes[1], f.x + 20, f.y);
    s.m.startSlide(s.foes[1], -1, 0);
    run(s.m, 0.2);
    check(!effect(s.m, 'after') && s.m.ball.owner === s.p, id + ': tackling the copy finds air');
    usual(id, setup);
  };

  CASES['kyky.sling'] = () => {
    const id = 'kyky.sling';
    const setup = at(id, 640, 284, (s) => {
      place(s.mates[0], 440, 200);
      give(s.m, s.mates[0]);
    });
    let s = setup();
    fire(s, 0, 0, id);
    check(s.p.mvPose === 'spring' && effect(s.m, 'spring'), id + ': drawn back');
    const got = run(s.m, 3, () => s.m.ball.owner === s.p);
    check(got && s.p.mvK > 1.4, id + ': the pass comes and off he goes');
    s = setup();
    fire(s, 0, 0, id);
    s.m.mvs = s.m.mvs.filter((v) => v.k !== 'cue');
    place(s.foes[0], 675, 284);
    run(s.m, 1.2);
    check(!effect(s.m, 'spring') && !s.p.mvK, id + ': stick to him and it never goes off');
    s = setup();
    give(s.m, s.p);
    refused(s, id + ' with the ball');
    noMeter(id, setup);
    whistles(id, setup);
  };

  CASES['kyky.sonic'] = () => {
    const id = 'kyky.sonic';
    const setup = at(id, 300, 284, (s) => {
      place(s.foes[0], 620, 290);
      own(s);
    });
    let s = setup();
    fire(s, 0, 0, id);
    run(s.m, 0.3);
    const w = effect(s.m, 'wind');
    check(w && w.plan.ex > 850 && Math.abs(s.p.x - 300) < 5, id + ': the lane is drawn before he moves');
    const x = w.plan.ex;
    s.p.iy = 1;
    run(s.m, 1.1);
    check(s.p.x > 800 && Math.abs(s.p.y - w.plan.ey) < 30 && s.m.ball.owner === s.p, id + ': dead straight, no turning (' + Math.round(s.p.x) + ' of ' + Math.round(x) + ')');
    check(s.foes[0].state === 'down', id + ': the boom knocks over who stands in it');
    check(s.p.mvPose === 'skid' && Mv.locked(s.p), id + ': and he cannot stop at once');
    s = setup();
    fire(s, 0, 0, id);
    run(s.m, 0.2);
    place(s.foes[1], s.p.x + 45, s.p.y);
    s.m.startSlide(s.foes[1], -1, 0);
    run(s.m, 0.8);
    check(!effect(s.m, 'sonic'), id + ': tackled while he winds up, there is no sprint');
    s = setup();
    place(s.p, 1050, 284);
    give(s.m, s.p);
    refused(s, id + ' with no room');
    usual(id, setup);
  };

  // ------------------------------------------------------------ A Rainha
  CASES['rainha.circle'] = () => {
    const id = 'rainha.circle';
    const setup = at(id, 640, 284, (s) => {
      place(s.foes[0], 480, 240);
      place(s.foes[1], 800, 284);
      own(s);
    });
    let s = setup();
    fire(s, 0, 0, id);
    const x0 = s.foes[0].x;
    const x1 = s.foes[1].x;
    run(s.m, 0.6);
    check(s.foes[0].x > x0 + 40, id + ': a marker is drawn in (' + Math.round(s.foes[0].x) + ')');
    check(Math.abs(s.foes[1].x - x1) < 3, id + ': not one on the open side');
    s = setup();
    send(s.m, s.foes[0], () => ({ x: 200, y: 240 }));
    fire(s, 0, 0, id);
    run(s.m, 0.6);
    check(s.foes[0].x < 480, id + ': and walking against it works');
    s = setup();
    place(s.foes[0], 1100, 540);
    place(s.foes[1], 1100, 500);
    refused(s, id + ' with nobody near');
    usual(id, setup);
  };

  CASES['rainha.offbeat'] = () => {
    const id = 'rainha.offbeat';
    const setup = at(id, 900, 284, own);
    let s = setup();
    const notes = listen(s);
    fire(s, 0, 0, id);
    run(s.m, 0.5);
    check(effect(s.m, 'wind') && s.m.ball.owner === s.p, id + ': she waits a beat');
    run(s.m, 0.4);
    check(notes.includes('shot') && s.m.ball.lob === s.m.ball.kickId && s.m.ball.vz > 200, id + ': then lifts it over');
    let bites = 0;
    for (let i = 0; i < 12; i++) {
      s = setup();
      s.m.puff('star', 0, 0, 0, i);
      fire(s, 0, 0, id);
      if (effect(s.m, 'bite')) bites++;
      FS.CareerMatch.end();
    }
    check(bites > 0 && bites < 12, id + ': their keeper sometimes comes out and sometimes waits (' + bites + ' of 12)');
    s = setup();
    fire(s, 0, 0, id);
    run(s.m, 0.2);
    place(s.foes[0], s.p.x + 50, s.p.y);
    s.m.startSlide(s.foes[0], -1, 0);
    const notes2 = listen(s);
    run(s.m, 1);
    check(!notes2.includes('shot'), id + ': get her during the beat');
    s = setup();
    place(s.p, 500, 284);
    give(s.m, s.p);
    refused(s, id + ' from too far');
    usual(id, setup);
  };

  CASES['rainha.parade'] = () => {
    const id = 'rainha.parade';
    const setup = at(id, 500, 284, own);
    let s = setup();
    send(s.m, s.p, () => ({ x: 1200, y: 284 }));
    fire(s, 0, 0, id);
    run(s.m, 0.8);
    const e = effect(s.m, 'parade');
    check(e && e.trail.length > 3, id + ': ribbons behind her');
    const q = e.trail[1];
    const spot = () => ({ x: q.x, y: q.y + 22 * Math.sin(e.t * 5 + q.born * 9) });
    place(s.foes[1], spot().x, spot().y);
    s.foes[1].z = 30;
    s.foes[1].vz = 200;
    run(s.m, 0.05);
    check(s.foes[1].state !== 'down', id + ': a jump clears it');
    place(s.foes[0], spot().x, spot().y);
    run(s.m, 0.03);
    check(s.foes[0].state === 'down', id + ': walk into it and you trip');
    s = setup();
    fire(s, 0, 0, id);
    loose(s);
    give(s.m, s.foes[0]);
    run(s.m, 0.1);
    check(!effect(s.m, 'parade'), id + ': win the ball and the parade is over');
    usual(id, setup);
  };

  // ------------------------------------------------------------ Josedelu
  CASES['josedelu.double'] = () => {
    const id = 'josedelu.double';
    const setup = at(id, 920, 284, own);
    let s = setup();
    const notes = listen(s);
    fire(s, 0, 0, id);
    run(s.m, 0.3);
    check(!s.m.ball.owner && s.m.ball.z > 60 && !notes.includes('shot'), id + ': first touch, up it goes');
    run(s.m, 0.6);
    check(notes.includes('shot') && special(s), id + ': second touch, bang');
    s = setup();
    fire(s, 0, 0, id);
    run(s.m, 0.3);
    place(s.foes[0], s.m.ball.x, s.m.ball.y);
    const notes2 = listen(s);
    run(s.m, 0.8, () => s.m.ball.owner);
    check(!notes2.includes('shot') && s.m.ball.owner === s.foes[0], id + ': between the touches it is anyone’s');
    s = setup();
    place(s.p, 400, 284);
    give(s.m, s.p);
    refused(s, id + ' from too far');
    usual(id, setup);
  };

  function crossed(id, fx, note) {
    const setup = at(id, 940, 330, (s) => {
      place(s.mates[0], 800, 130);
      give(s.m, s.mates[0]);
    });
    let s = setup();
    const notes = listen(s);
    fire(s, 0, 0, id);
    check(effect(s.m, fx), id + ': he sets himself');
    const got = run(s.m, 3, () => notes.includes('shot'));
    check(got && notes.includes(note), id + ': the cross comes and he hits it first time');
    s = setup();
    fire(s, 0, 0, id);
    run(s.m, 0.1);
    loose(s);
    give(s.m, s.foes[0]);
    run(s.m, 0.1);
    check(!effect(s.m, fx) && !s.p.mvDo, id + ': win the ball first and it is off');
    s = setup();
    give(s.m, s.p);
    refused(s, id + ' with the ball himself');
    s = setup();
    loose(s);
    refused(s, id + ' with nobody to cross it');
    s = setup();
    s.m.meter[0] = 0.9;
    refused(s, id + ' without a full meter');
    whistles(id, setup);
    return setup;
  }
  CASES['josedelu.crash'] = () => {
    const id = 'josedelu.crash';
    const setup = crossed(id, 'crash', 'feat:first');
    const s = setup();
    fire(s, 0, 0, id);
    const e = effect(s.m, 'crash');
    run(s.m, 0.15);
    check(e.x > 1100 && s.p.vx > 200, id + ': a dash to the near post');
    place(s.foes[0], e.x - 40, e.y);
    const got = run(s.m, 3, () => s.m.ball.owner && s.m.ball.owner.team === 1);
    check(got, id + ': get between him and the cross');
  };
  CASES['josedelu.thunder'] = () => {
    const id = 'josedelu.thunder';
    const setup = crossed(id, 'thunder', 'feat:first');
    const s = setup();
    const notes = listen(s);
    fire(s, 0, 0, id);
    s.m.mvs = s.m.mvs.filter((v) => v.k !== 'cue');
    run(s.m, 0.1);
    loose(s);
    // A cross that goes by a step away from his spot.
    s.mates[0].noBallT = 3;
    Object.assign(s.m.ball, { x: s.p.x - 260, y: s.p.y + 62, z: 30, vx: 520, vy: 0, vz: 100, passTo: null, lastTeam: 0, lastKicker: s.mates[0] });
    run(s.m, 1.2, () => s.p.state === 'down');
    check(!notes.includes('shot') && s.p.state === 'down', id + ': off the spot, he swings at air');
  };

  // ------------------------------------------------------------ Magic Juan
  CASES['magic.vanish'] = () => {
    const id = 'magic.vanish';
    const setup = at(id, 640, 284, (s) => {
      place(s.foes[0], 700, 290);
      own(s);
    });
    let s = setup();
    fire(s, 0, 0, id);
    run(s.m, 0.3);
    const e = effect(s.m, 'vanish');
    check(e && !e.out && s.m.ball.z > 100 && Math.hypot(s.m.ball.x - s.p.x, s.m.ball.y - s.p.y) < 20, id + ': into the hat, where it can be seen');
    check(e && Math.abs(e.y - s.p.y) > 80, id + ': the spot it will pop out is marked from the start');
    send(s.m, s.p, () => s.m.ball);
    run(s.m, 0.35);
    check(e.out && Math.hypot(s.m.ball.x - e.x, s.m.ball.y - e.y) < 30, id + ': out it pops');
    let got = run(s.m, 1.5, () => s.m.ball.owner);
    check(got && s.m.ball.owner === s.p, id + ': and he is first to it');
    s = setup();
    fire(s, 0, 0, id);
    const f = effect(s.m, 'vanish');
    place(s.foes[1], f.x, f.y);
    got = run(s.m, 1.5, () => s.m.ball.owner);
    check(got && s.m.ball.owner === s.foes[1], id + ': wait on the spot and it is yours');
    usual(id, setup);
  };

  CASES['magic.card'] = () => {
    const id = 'magic.card';
    const setup = at(id, 600, 284, (s) => {
      place(s.mates[0], 870, 130);
      place(s.mates[1], 870, 440);
      own(s);
    });
    let s = setup();
    fire(s, 0, -1, id);
    run(s.m, 0.2);
    const w = effect(s.m, 'wind');
    check(w && w.plan.pick === 0 && w.plan.ey < 200, id + ': the stick picks the card, and its lane glows');
    let got = run(s.m, 2.5, taken(s));
    check(got && s.m.ball.owner === s.mates[0], id + ': down that lane');
    s = setup();
    fire(s, 0, 1, id);
    got = run(s.m, 2.5, taken(s));
    check(got && s.m.ball.owner === s.mates[1], id + ': or the other one');
    s = setup();
    fire(s, 0, -1, id);
    run(s.m, 0.1);
    place(s.foes[0], 730, 195);
    got = run(s.m, 2.5, taken(s));
    check(got && s.m.ball.owner.team === 1, id + ': stand in the lit lane');
    s = setup();
    for (const o of s.mates) s.m.players.splice(s.m.players.indexOf(o), 1);
    refused(s, id + ' with nobody to pass to');
    usual(id, setup);
  };

  CASES['magic.finale'] = () => {
    const id = 'magic.finale';
    const setup = at(id, 880, 284, own);
    let s = setup();
    fire(s, 0, 0, id);
    check(s.m.magic && s.m.magic.p === s.p, id + ': HOCUS POCUS');
    const base = stage(id, 880, 284);
    give(base.m, base.p);
    base.p.sig = Object.assign({}, base.p.sig, { wide: 1 });
    base.m.startMagic(base.p);
    check(s.m.magic.tol < base.m.magic.tol * 0.85 && s.m.magic.hi - s.m.magic.lo < (base.m.magic.hi - base.m.magic.lo) * 0.85, id + ': with tighter taps');
    FS.CareerMatch.end();
    // Both taps right: the ball curls, and a keeper can still stop it.
    s = setup();
    fire(s, 0, 0, id);
    const n2 = listen(s);
    Object.assign(s.m.magic, { ag: 1, pg: 1, u: s.m.magic.tu, phase: 'outro', t: 9 });
    run(s.m, 0.05);
    check(!s.m.magic && s.m.ball.curve && special(s) && s.m.ball.sure !== s.m.ball.kickId && effect(s.m, 'fireworks') && n2.includes('shot'), id + ': fireworks, a corkscrew, and it is not unstoppable');
    let goals = 0;
    for (let i = 0; i < 12; i++) {
      s = setup();
      s.m.puff('star', 0, 0, 0, i);
      s.m.signature(s.p, 0, 0);
      Object.assign(s.m.magic, { ag: 1, pg: 1, u: s.m.magic.tu, phase: 'outro', t: 9 });
      place(s.theirs, 1224, 284);
      run(s.m, 1.5);
      if (s.m.score[0]) goals++;
      FS.CareerMatch.end();
    }
    check(goals > 0 && goals < 12, id + ': sometimes a goal, sometimes a save (' + goals + ' of 12)');
    s = setup();
    place(s.p, 200, 284);
    give(s.m, s.p);
    refused(s, id + ' from too far');
    usual(id, setup);
  };

  // ------------------------------------------------------------ Chipi
  CASES['chipi.false'] = () => {
    const id = 'chipi.false';
    const setup = at(id, 600, 284, (s) => {
      place(s.mates[0], 860, 284);
      own(s);
    });
    let s = setup();
    const notes = listen(s);
    fire(s, 1, 0, id);
    run(s.m, 0.35);
    const e = effect(s.m, 'shells');
    check(e && Math.abs(e.ay - e.by) > 200 && notes.includes('pass'), id + ': three lines, one ball');
    let got = run(s.m, 2.5, taken(s));
    check(got && s.m.ball.owner === s.mates[0] && notes.includes('good'), id + ': the real one arrives');
    s = setup();
    fire(s, 1, 0, id);
    run(s.m, 0.1);
    place(s.foes[0], 730, 284);
    got = run(s.m, 2.5, taken(s));
    check(got && s.m.ball.owner === s.foes[0], id + ': watch her foot and cut it out');
    s = setup();
    for (const o of s.mates) s.m.players.splice(s.m.players.indexOf(o), 1);
    refused(s, id + ' with nobody to pass to');
    usual(id, setup);
  };

  CASES['chipi.escape'] = () => {
    const id = 'chipi.escape';
    const setup = at(id, 500, 284, own);
    let s = setup();
    let to = { x: 1100, y: 284 };
    send(s.m, s.p, () => to);
    fire(s, 0, 0, id);
    run(s.m, 0.6);
    const e = effect(s.m, 'escape');
    const two = e ? Mv.tk.twins(s.p, e) : [];
    check(two.length === 2 && Math.abs(two[0].y - two[1].y) > 200, id + ': two more of her, out wide');
    to = { x: s.p.x, y: 560 };
    run(s.m, 0.5);
    check(!effect(s.m, 'escape') && s.m.ball.owner === s.p, id + ': her first sharp turn gives her away');
    s = setup();
    fire(s, 0, 0, id);
    run(s.m, 0.4);
    const f = effect(s.m, 'escape');
    const c = Mv.tk.twins(s.p, f)[0];
    place(s.foes[0], c.x, c.y);
    s.m.startSlide(s.foes[0], 1, 0);
    run(s.m, 0.1);
    check(effect(s.m, 'escape') && Mv.tk.twins(s.p, f).length === 1, id + ': a tackle on a copy bursts it');
    usual(id, setup);
  };

  CASES['chipi.verse'] = () => {
    const id = 'chipi.verse';
    const setup = at(id, 900, 284, own);
    let s = setup();
    const notes = listen(s);
    fire(s, 0, 0, id);
    run(s.m, 0.5);
    check(effect(s.m, 'wind') && s.m.ball.owner === s.p, id + ': a long gathering');
    run(s.m, 0.3);
    check(effect(s.m, 'verse') && effect(s.m, 'verse').fakes.length === 7 && notes.includes('shot'), id + ': then everybody shoots, and one is real');
    s = setup();
    fire(s, 0, 0, id);
    run(s.m, 0.5);
    place(s.foes[0], s.p.x + 50, s.p.y);
    s.m.startSlide(s.foes[0], -1, 0);
    const n2 = listen(s);
    run(s.m, 1.2);
    check(!n2.includes('shot'), id + ': get to the real one first');
    s = setup();
    place(s.p, 400, 284);
    give(s.m, s.p);
    refused(s, id + ' from too far');
    usual(id, setup);
  };

  // ------------------------------------------------------------ Migueldinho
  CASES['migue.chain'] = () => {
    const id = 'migue.chain';
    const setup = at(id, 640, 284, (s) => {
      place(s.foes[0], 780, 284);
      place(s.foes[1], 860, 340);
      own(s);
    });
    let s = setup();
    const notes = listen(s);
    fire(s, 0, 0, id);
    run(s.m, 0.2);
    check(s.foes[0].state === 'free', id + ': a moment before it goes');
    run(s.m, 0.25);
    check(s.foes[0].state === 'down' && s.foes[1].state === 'down' && notes.filter((n) => n === 'feat:zap').length === 2, id + ': it jumps from one to the next');
    check(s.foes[0].st !== undefined && s.m.ball.owner === s.p, id + ': and he keeps the ball');
    s = setup();
    place(s.foes[1], 1100, 300);
    fire(s, 0, 0, id);
    const n2 = listen(s);
    run(s.m, 0.5);
    check(s.foes[1].state === 'free' && n2.filter((n) => n === 'feat:zap').length < 2, id + ': spread out and it stops at one');
    s = setup();
    place(s.foes[0], 1100, 300);
    place(s.foes[1], 1100, 400);
    refused(s, id + ' with nobody in reach');
    usual(id, setup);
  };

  CASES['migue.wire'] = () => {
    const id = 'migue.wire';
    const setup = at(id, 800, 284, own);
    let s = setup();
    const notes = listen(s);
    fire(s, 0, 0, id);
    run(s.m, 0.3);
    check(effect(s.m, 'wind') && effect(s.m, 'wind').plan.ex === 1250, id + ': the lane lights up first');
    run(s.m, 0.3);
    check(notes.includes('shot') && s.m.ball.z < 4 && special(s), id + ': then a shot flat along it');
    const onLane = (o) => {
      const e = effect(s.m, 'wire');
      place(o, (e.sx + e.ex) / 2, (e.sy + e.ey) / 2);
      return e;
    };
    onLane(s.foes[0]);
    run(s.m, 0.5);
    check(s.m.ball.x < 1200 && !s.m.score[0], id + ': a body on the line stops it');
    s = setup();
    fire(s, 0, 0, id);
    run(s.m, 0.55);
    const e = onLane(s.foes[0]);
    s.foes[0].z = 60;
    s.foes[0].vz = 260;
    run(s.m, 0.3);
    check(e && s.m.ball.x > s.foes[0].x, id + ': and goes under a jump');
    s = setup();
    place(s.p, 300, 284);
    give(s.m, s.p);
    refused(s, id + ' from too far');
    usual(id, setup);
  };

  CASES['migue.thunderhead'] = () => {
    const id = 'migue.thunderhead';
    const setup = at(id, 850, 284, own);
    let s = setup();
    const notes = listen(s);
    fire(s, 0, 0, id);
    run(s.m, 0.45);
    check(effect(s.m, 'wind') && s.m.ball.owner === s.p, id + ': the storm grows, slowly');
    run(s.m, 0.35);
    check(notes.includes('shot') && effect(s.m, 'storm') && special(s), id + ': then out it comes');
    place(s.foes[0], s.m.ball.x + 90, s.m.ball.y + (s.m.ball.vy / s.m.ball.vx) * 90);
    run(s.m, 0.5);
    check(!s.m.ball.owner || s.m.ball.owner === s.foes[0], id + ': a block leaves a loose ball');
    check(s.m.ball.x < 1200 && !s.m.score[0], id + ': and no goal');
    s = setup();
    fire(s, 0, 0, id);
    run(s.m, 0.4);
    place(s.foes[0], s.p.x + 50, s.p.y);
    s.m.startSlide(s.foes[0], -1, 0);
    const n2 = listen(s);
    run(s.m, 1.2);
    check(!n2.includes('shot'), id + ': tackle him while it grows');
    s = setup();
    place(s.p, 400, 284);
    give(s.m, s.p);
    refused(s, id + ' from too far');
    usual(id, setup);
  };
};
