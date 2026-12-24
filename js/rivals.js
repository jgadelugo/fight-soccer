'use strict';
// Fight Soccer — the ready-made Legends the CPU brings to a Legends draft. All
// made up. Written out whole, so each one passes FS.Legends.clean unchanged
// (tools/draftcheck.js checks) and spends the full budget.
(function () {
  window.FS.Rivals = [
    {
      n: 'Tía Chancla', num: 7, pos: 'def',
      look: { skin: 3, hair: 'bun', hc: '#6b3f1d', beard: '', stache: false, acc: 'chain', ac: '#ffd60a' },
      stats: { spd: 85, sho: 90, pas: 78, skl: 78, str: 98 }, perk: 'tough',
      power: { act: 'throw', fx: 'knock', size: 3, cost: 'tired', name: 'FLYING SLIPPER', shout: '¡TOMA!', color: '#ff7ad9', icon: '🩴', by: '' },
    },
    {
      n: 'DJ Mareo', num: 33, pos: 'fwd',
      look: { skin: 2, hair: 'mohawk', hc: '#19e6ff', beard: '', stache: false, acc: 'shades', ac: '#111111' },
      stats: { spd: 91, sho: 82, pas: 91, skl: 86, str: 81 }, perk: 'quick',
      power: { act: 'blast', fx: 'dizzy', size: 2, cost: 'none', name: 'BASS DROP', shout: 'DROP IT!', color: '#c79bff', icon: '🎧', by: '' },
    },
    {
      n: 'Profe Siesta', num: 40, pos: 'def',
      look: { skin: 1, hair: 'ring', hc: '#f2f2f2', beard: '#f2f2f2', stache: true, acc: 'none', ac: '#ffd60a' },
      stats: { spd: 92, sho: 82, pas: 92, skl: 87, str: 82 }, perk: 'lungs',
      power: { act: 'wave', fx: 'freeze', size: 1, cost: 'slow', name: 'NAP TIME', shout: 'SHHH...', color: '#7fe9ff', icon: '😴', by: '' },
    },
    {
      n: 'Yeti Beto', num: 88, pos: 'def',
      look: { skin: 0, hair: 'mane', hc: '#f2f2f2', beard: '#f2f2f2', stache: false, acc: 'none', ac: '#ffd60a' },
      stats: { spd: 85, sho: 92, pas: 79, skl: 79, str: 98 }, perk: 'brawn',
      power: { act: 'grow', fx: 'push', size: 2, cost: 'slow', name: 'BIG CHILL', shout: 'RAAAH!', color: '#ffffff', icon: '❄️', by: '' },
    },
    {
      n: 'Don Imán', num: 11, pos: 'fwd',
      look: { skin: 4, hair: 'quiff', hc: '#111111', beard: '', stache: true, acc: 'cape', ac: '#ff4b4b' },
      stats: { spd: 87, sho: 96, pas: 77, skl: 91, str: 77 }, perk: 'speed',
      power: { act: 'pull', fx: 'fool', size: 3, cost: 'none', name: 'COME TO PAPA', shout: 'MINE!', color: '#ff4b4b', icon: '🧲', by: '' },
    },
    {
      n: 'Nonna Cañón', num: 9, pos: 'fwd',
      look: { skin: 1, hair: 'curls', hc: '#f2f2f2', beard: '', stache: false, acc: 'none', ac: '#ffd60a' },
      stats: { spd: 85, sho: 94, pas: 77, skl: 89, str: 77 }, perk: 'power',
      power: { act: 'shot', fx: 'knock', size: 3, cost: 'miss', name: 'MEATBALL CANNON', shout: 'MANGIA!', color: '#ff6a1f', icon: '💣', by: '' },
    },
  ];
})();
