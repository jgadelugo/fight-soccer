'use strict';
// Fight Soccer — data: crews, street venues, power-ups. All names are made up.
(function () {
  const FS = window.FS;

  FS.SKIN = ['#f7d7b5', '#eabf94', '#cf9762', '#a9713f', '#7d4e2c', '#5c3620'];

  // players[0] is the keeper, then defender, then two forwards.
  FS.TEAMS = [
    {
      id: 'rio', name: 'RELÂMPAGOS', full: 'Relâmpagos do Morro', short: 'RIO',
      c1: '#ffd60a', c2: '#128a3e', shorts: '#1c49c9', socks: '#ffffff', gk: '#8e44ec',
      players: [
        { n: 'Muralha', skin: 4, hair: 'bald', hc: '#111111' },
        { n: 'Trovão', skin: 5, hair: 'afro', hc: '#1a1208' },
        { n: 'Pipoca', skin: 2, hair: 'mohawk', hc: '#f5e642' },
        { n: 'Zezinho', skin: 3, hair: 'band', hc: '#20140a' },
      ],
    },
    {
      id: 'bue', name: 'LOS BRAVOS', full: 'Los Bravos del Potrero', short: 'BUE',
      c1: '#74c8f5', c2: '#ffffff', shorts: '#14233f', socks: '#ffffff', gk: '#ff7a1a', stripes: true,
      players: [
        { n: 'El Pulpo', skin: 1, hair: 'long', hc: '#2b1a0e' },
        { n: 'Tanque', skin: 2, hair: 'short', hc: '#1c1109' },
        { n: 'El Pibe', skin: 1, hair: 'long', hc: '#3a2412' },
        { n: 'Flaco', skin: 0, hair: 'band', hc: '#5a3a1a' },
      ],
    },
    {
      id: 'par', name: 'PANTHÈRES', full: 'Panthères de Paname', short: 'PAR',
      c1: '#1b2a6b', c2: '#e63946', shorts: '#1b2a6b', socks: '#e63946', gk: '#c7f000',
      players: [
        { n: 'Le Mur', skin: 5, hair: 'short', hc: '#0f0b08' },
        { n: 'Éclair', skin: 4, hair: 'dreads', hc: '#1a1208' },
        { n: 'Titi', skin: 0, hair: 'bun', hc: '#c79a4b' },
        { n: 'Maestro', skin: 3, hair: 'short', hc: '#17100a' },
      ],
    },
    {
      id: 'lag', name: 'THUNDER', full: 'Lagos Thunder', short: 'LAG',
      c1: '#0aa64a', c2: '#ffffff', shorts: '#ffffff', socks: '#0aa64a', gk: '#ffb703',
      players: [
        { n: 'Big Wall', skin: 5, hair: 'bald', hc: '#111111' },
        { n: 'Bolt', skin: 5, hair: 'short', hc: '#0f0b08' },
        { n: 'Skillz', skin: 4, hair: 'dreads', hc: '#2a1a0c' },
        { n: 'Prince', skin: 5, hair: 'afro', hc: '#120c06' },
      ],
    },
    {
      id: 'tyo', name: 'NEON', full: 'Tokyo Neon', short: 'TYO',
      c1: '#18181f', c2: '#ff2bd6', shorts: '#18181f', socks: '#19e6ff', gk: '#19e6ff',
      players: [
        { n: 'Kabe', skin: 1, hair: 'short', hc: '#0d0d0d' },
        { n: 'Raiden', skin: 0, hair: 'mohawk', hc: '#19e6ff' },
        { n: 'Kiko', skin: 1, hair: 'bun', hc: '#ff2bd6' },
        { n: 'Jet', skin: 0, hair: 'long', hc: '#0d0d0d' },
      ],
    },
    {
      id: 'bkn', name: 'BRAWLERS', full: 'Brooklyn Brawlers', short: 'BKN',
      c1: '#ff6b1a', c2: '#18181f', shorts: '#18181f', socks: '#ff6b1a', gk: '#3ddc97',
      players: [
        { n: 'Brick', skin: 3, hair: 'bald', hc: '#111111' },
        { n: 'Knuckles', skin: 0, hair: 'mohawk', hc: '#d43b2a' },
        { n: 'Dash', skin: 4, hair: 'band', hc: '#17100a' },
        { n: 'Smooth', skin: 2, hair: 'afro', hc: '#1a1208' },
      ],
    },
  ];

  // friction: how fast a rolling ball dies. bounce: 0..1. grip: how fast players change direction.
  FS.VENUES = {
    rio: {
      key: 'rio', name: 'RIO DE JANEIRO', sub: 'Quadra do Morro', blurb: 'Hillside favela court at sunset',
      surface: 'Painted concrete: fast and bouncy', friction: 0.85, bounce: 0.62, grip: 12, dust: '#e3dccb', crowdY: 250, wallTop: 250,
    },
    bue: {
      key: 'bue', name: 'BUENOS AIRES', sub: 'Potrero La Chapa', blurb: 'Barrio dirt pitch, tin houses',
      surface: 'Dirt: heavy ball, dusty slides', friction: 1.6, bounce: 0.42, grip: 11, dust: '#c9a372', crowdY: 250, wallTop: 250,
    },
    par: {
      key: 'par', name: 'PARIS', sub: 'La Cage de Belleville', blurb: 'Night cage under the tower',
      surface: 'Wet asphalt: slippery turns', friction: 0.62, bounce: 0.55, grip: 6.5, dust: '#a9bde0', crowdY: 290, wallTop: 236,
    },
  };
  FS.VENUE_ORDER = ['rio', 'bue', 'par'];

  FS.ITEMS = {
    fuego: { icon: '🔥', name: 'FUEGO SHOT', color: '#ff6a1f', tip: 'Shoot from close within 8s: a fireball' },
    turbo: { icon: '⚡', name: 'TURBO', color: '#ffe94a', tip: 'Run like lightning for 8s' },
    giant: { icon: '💪', name: 'GIGANTE', color: '#7cff6b', tip: 'Huge for 8s: bowl people over' },
    hielo: { icon: '🧊', name: 'FREEZE', color: '#8fe3ff', tip: 'Other team frozen solid' },
    gallina: { icon: '🐔', name: 'CHICKEN BALL', color: '#ffffff', tip: 'The ball becomes a chicken. Good luck.' },
    gol: { icon: '🥅', name: 'BIG GOAL', color: '#ff7ad9', tip: 'Their goal grows for 10s' },
    fist: { icon: '🥊', name: 'IRON FIST', color: '#ff4b4b', tip: 'Huge head start in your next fight' },
    // New ones go last: which are on is saved as a bit for each, in this order.
    shield: { icon: '🛡️', name: 'BUBBLE SHIELD', color: '#7fe9ff', tip: 'The next hit pops the bubble, not you' },
    playa: { icon: '🏖️', name: 'BEACH BALL', color: '#ffd60a', tip: 'A huge, slow, floaty ball for 8s' },
    banana: { icon: '🍌', name: 'BANANA TRAIL', color: '#ffe135', tip: 'You drop 3 peels. The other team slips on them' },
    kenta: { icon: '🦮', name: 'KENTA', color: '#f2cf8a', tip: 'He fetches the ball and brings it to your team' },
    // ask: she only turns up where somebody has switched her on, never in a match told nothing.
    chocochita: { icon: '🐈', name: 'CHOCOCHITA', color: '#c6cedb', tip: 'Asleep on the pitch. Touch her and the other team gets the ball', ask: true },
  };
  FS.ITEM_KEYS = Object.keys(FS.ITEMS);
  // The ones that drop unless somebody chooses, a bit for each.
  FS.ITEMS_ON = ['fuego', 'turbo', 'gol', 'shield', 'playa', 'banana', 'kenta'].reduce((a, k) => a | (1 << FS.ITEM_KEYS.indexOf(k)), 0);
})();
