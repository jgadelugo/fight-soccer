'use strict';
// Fight Soccer — touch controls for phones: a floating thumb stick on the left,
// four buttons on the right. core.js reads this state into player 1's input.
(function () {
  const FS = window.FS;
  const T = (FS.Touch = {
    on: false, // true once a touch screen is in use
    mx: 0,
    my: 0,
    sprint: false,
    aim: null, // the shooting thumb: -1 slid up, 1 slid down, null before the first shot
    held: { shoot: false, pass: false, punch: false, jump: false },
    edge: { shoot: false, pass: false, punch: false, jump: false },
    at: 0, // when the last press happened
  });
  const root = document.getElementById('touch');
  if (!root) return;
  const zone = document.getElementById('stickZone');
  const base = document.getElementById('stick');
  const knob = document.getElementById('knob');

  function wake() {
    if (!T.on) {
      T.on = true;
      document.body.classList.add('touch');
    }
    if (FS.Audio) FS.Audio.unlock();
  }
  // In a fight, or Magic Juan's shot, a tap anywhere counts, except on the pause button. When the tap
  // also picks a move, only the three move buttons count.
  function fightTap(e) {
    const a = FS.App;
    const f = a && a.match && (a.match.fight || a.match.magic);
    // Behind the family room's own menu a tap is for the menu, not the fight.
    if (!f || a.menu || f.kind === 'moves' || (e.target && e.target.id === 'pauseBtn')) return;
    T.edge.jump = true;
    T.at = FS.stamp(e);
  }
  if (window.matchMedia && window.matchMedia('(pointer: coarse)').matches) wake();
  window.addEventListener('touchstart', (e) => { wake(); fightTap(e); }, { passive: true, capture: true });
  window.addEventListener('touchend', () => FS.Audio && FS.Audio.unlock(), { passive: true, capture: true });

  // ---------------------------------------------------------------- stick
  let id = null;
  let ox = 0;
  let oy = 0;
  const radius = () => Math.min(window.innerWidth, window.innerHeight, 470) * 0.11; // 470: see --u in index.html

  function setStick(x, y) {
    const r = radius();
    let dx = x - ox;
    let dy = y - oy;
    const d = Math.hypot(dx, dy);
    if (d > r) {
      // Drag the base along so reversing direction is instant.
      ox += (dx / d) * (d - r);
      oy += (dy / d) * (d - r);
      dx = x - ox;
      dy = y - oy;
    }
    const m = Math.min(1, d / r);
    if (m < 0.18) {
      T.mx = T.my = 0;
      T.sprint = false;
    } else {
      T.mx = (dx / (d || 1)) * m;
      T.my = (dy / (d || 1)) * m;
      T.sprint = m > 0.92; // pushing all the way sprints
    }
    base.style.transform = 'translate(' + ox + 'px,' + oy + 'px)';
    knob.style.transform = 'translate(' + dx + 'px,' + dy + 'px)';
  }
  function release() {
    id = null;
    T.mx = T.my = 0;
    T.sprint = false;
    base.style.display = 'none';
  }
  zone.addEventListener('touchstart', (e) => {
    e.preventDefault();
    if (id !== null) return;
    const t = e.changedTouches[0];
    id = t.identifier;
    ox = t.clientX;
    oy = t.clientY;
    base.style.display = 'block';
    setStick(ox, oy);
  }, { passive: false });
  zone.addEventListener('touchmove', (e) => {
    e.preventDefault();
    for (const t of e.changedTouches) if (t.identifier === id) setStick(t.clientX, t.clientY);
  }, { passive: false });
  const end = (e) => {
    for (const t of e.changedTouches) if (t.identifier === id) release();
  };
  zone.addEventListener('touchend', end);
  zone.addEventListener('touchcancel', end);

  // ---------------------------------------------------------------- buttons
  let shotId = null; // the finger that owns SHOOT
  let shotY = 0;
  let shotEl = null;
  const buttons = document.querySelectorAll('#touch [data-k], #moves [data-k]');
  buttons.forEach((el) => {
    const k = el.dataset.k;
    if (el.id === 'bShoot') return shootButton(el); // DODGE is the shoot key too, but an ordinary button
    el.addEventListener('touchstart', (e) => {
      e.preventDefault();
      T.held[k] = true;
      T.edge[k] = true;
      T.at = FS.stamp(e);
      el.classList.add('down');
    }, { passive: false });
    const up = (e) => {
      e.preventDefault();
      T.held[k] = false;
      el.classList.remove('down');
    };
    el.addEventListener('touchend', up, { passive: false });
    el.addEventListener('touchcancel', up, { passive: false });
  });

  // SHOOT belongs to the finger that pressed it until that finger lifts, wherever
  // it slides. Up and down from where it landed aims the shot.
  function aimThumb(y) {
    const r = radius();
    const low = Math.max(16, Math.min(r, (window.innerHeight - shotY) * 0.75)); // less room below the button
    let d = y - shotY;
    // Past full aim the starting point follows, so sliding back answers at once.
    if (d < -r) shotY = y + r;
    else if (d > r) shotY = y - r;
    d = y - shotY;
    const v = FS.clamp(d < 0 ? d / r : d / low, -1, 1);
    T.aim = Math.abs(v) < 0.1 ? 0 : v;
  }
  function endShot() {
    shotId = null;
    T.held.shoot = false;
    if (shotEl) shotEl.classList.remove('down');
  }
  function shootButton(el) {
    shotEl = el;
    const mine = (e) => {
      for (const t of e.changedTouches) if (t.identifier === shotId) return t;
      return null;
    };
    el.addEventListener('touchstart', (e) => {
      e.preventDefault();
      if (shotId !== null) return;
      const t = e.changedTouches[0];
      shotId = t.identifier;
      shotY = t.clientY;
      T.aim = 0;
      T.held.shoot = T.edge.shoot = true;
      T.at = FS.stamp(e);
      el.classList.add('down');
    }, { passive: false });
    el.addEventListener('touchmove', (e) => {
      e.preventDefault();
      const t = mine(e);
      if (t) aimThumb(t.clientY);
    }, { passive: false });
    const up = (e) => {
      e.preventDefault();
      if (mine(e)) endShot();
    };
    el.addEventListener('touchend', up, { passive: false });
    el.addEventListener('touchcancel', up, { passive: false });
  }

  const pause = document.getElementById('pauseBtn');
  pause.addEventListener('touchstart', (e) => {
    e.preventDefault();
    if (FS.App) FS.App.togglePause();
  }, { passive: false });

  // Practice: the two small buttons beside pause.
  document.querySelectorAll('#pracBtns [data-act]').forEach((el) => {
    el.addEventListener('touchstart', (e) => {
      e.preventDefault();
      el.classList.add('down');
      if (FS.App) FS.App.practiceAct(el.dataset.act);
    }, { passive: false });
    const up = () => el.classList.remove('down');
    el.addEventListener('touchend', up);
    el.addEventListener('touchcancel', up);
  });

  // Letting go of everything when the page is hidden avoids a stuck stick.
  T.reset = function () {
    release();
    endShot();
    for (const k in T.held) T.held[k] = false;
    buttons.forEach((el) => el.classList.remove('down'));
  };
  document.addEventListener('visibilitychange', () => document.hidden && T.reset());
})();
