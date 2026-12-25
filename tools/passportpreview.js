'use strict';
// Screenshots of the Passport and everything it links to, with careers that were really
// played (tools/passportkit.js), to look at. Not a check.
//   node tools/passportpreview.js <folder> [case ...] [--size 844x390] [--keys] [--t 1.2]
// A case is <career>/<screen>[/<button>...], e.g. done/passport/tab:trophies. Careers are
// passportkit's names. Screens: passport, rivalry, hub, profile=<key>, result.
// Needs an installed Chrome or Edge (CHROME=path to use another). No server, no packages.
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawn } = require('child_process');
const { pathToFileURL } = require('url');
const kit = require('./passportkit.js');

const args = process.argv.slice(2);
const opt = (name) => {
  const i = args.indexOf(name);
  return i < 0 ? null : args.splice(i, 2)[1];
};
const keys = args.includes('--keys') && !!args.splice(args.indexOf('--keys'), 1);
const sizes = (opt('--size') || '1280x720,844x390,667x375').split(',').map((s) => s.split('x').map(Number));
const t = Number(opt('--t') || 3);
const folder = args.shift();
if (!folder) {
  console.log('node tools/passportpreview.js <folder> [career/screen/button ...] [--size 844x390] [--keys] [--t 1.2]');
  process.exit(1);
}
const CASES = args.length ? args : ['fresh/passport', 'done/passport', 'long/passport', 'old1done/passport', 'custom/passport', 'long/profile=dibu/flip', 'long/rivalry', 'done/result'];
const CHROME = process.env.CHROME || [
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome',
].find((p) => fs.existsSync(p));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const store = {};
function data(spec) {
  const [career, screen, ...taps] = spec.split('/');
  const p = kit.player((store[career] = store[career] || kit.store(career)));
  const vm = p.c.view();
  const [name, key] = screen.split('=');
  if (name === 'result') {
    // A made-up pair of milestones over a full-time screen.
    return { name, list: [{ id: 'a', icon: '🔥', title: 'FIRST DERBY WIN', text: 'Tell everybody. Twice.', key: null }, { id: 'b', icon: '🧤', title: '100 SAVES FOR THE CREW', text: 'Goalkeepers of the world salute you.', key: null }], taps };
  }
  const extra = name === 'passport' ? { passport: p.c.passport() } : name === 'rivalry' ? { rivalry: p.c.rivalry() } : name === 'profile' ? { profile: p.c.profile(key || vm.team.gk.key) } : {};
  if (name === 'profile' && !extra.profile) throw new Error('nobody called ' + key + ' in ' + career);
  return { name, vm, extra, taps };
}

// Runs in the page.
function shoot(d, o) {
  const FS = window.FS;
  const V = FS.CareerView;
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  const k = Math.min(innerWidth / 1280, innerHeight / 720);
  canvas.style.width = 1280 * k + 'px';
  canvas.style.height = 720 * k + 'px';
  const idle = { up: false, down: false, left: false, right: false, ok: false, back: false };
  const wait = (sec) => {
    for (let i = 0; i < sec * 60; i++) V.step(idle, 1 / 60);
  };
  ctx.clearRect(0, 0, 1280, 720);
  V.open('none');
  if (d.name === 'result') {
    ctx.drawImage(FS.Venues.get('rio'), 0, 0, 1280, 720);
    ctx.fillStyle = 'rgba(8,6,16,0.78)';
    ctx.fillRect(0, 0, 1280, 720);
    FS.Render.txt(ctx, 'FULL TIME', 640, 70, 64, '#fff', { italic: true });
    for (const [x, c] of [[250, '#12b5a6'], [700, '#7a3ff2']]) {
      ctx.fillStyle = c;
      ctx.fillRect(x, 180, 330, 150);
    }
    ctx.fillStyle = '#0e0c1c';
    ctx.fillRect(250, 344, 780, 262);
    V.drawMilestones(ctx, o.t, d.list);
    return 'ok';
  }
  V.open(d.name, d.vm, d.extra);
  wait(0.4);
  for (const id of d.taps) {
    const b = V.items().find((i) => i.id === id) || (id === '*' && V.items().find((i) => /^(row|m|moment|cup|trophy):/.test(i.id)));
    if (!b) return 'no ' + id + ' among ' + V.items().map((i) => i.id).join(' ');
    V.tap(b.x + b.w / 2, b.y + b.h / 2);
    wait(0.4);
  }
  wait(o.t);
  if (o.keys) V.step(Object.assign({}, idle, { right: true }), 1 / 60);
  V.draw(ctx);
  return 'ok';
}

async function run() {
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'passportpreview-'));
  const chrome = spawn(CHROME, ['--headless=new', '--remote-debugging-port=0', '--user-data-dir=' + profile, '--no-first-run', '--hide-scrollbars', '--allow-file-access-from-files', 'about:blank'], { stdio: 'ignore' });
  let bad = 0;
  try {
    const portFile = path.join(profile, 'DevToolsActivePort');
    for (let i = 0; i < 100 && !(fs.existsSync(portFile) && fs.readFileSync(portFile, 'utf8').includes('\n')); i++) await sleep(100);
    const port = fs.readFileSync(portFile, 'utf8').split('\n')[0];
    const pages = await (await fetch('http://127.0.0.1:' + port + '/json/list')).json();
    const ws = new WebSocket(pages.find((p) => p.type === 'page').webSocketDebuggerUrl);
    await new Promise((r, j) => {
      ws.onopen = r;
      ws.onerror = j;
    });
    let id = 0;
    const waiting = new Map();
    ws.onmessage = (e) => {
      const m = JSON.parse(e.data);
      if (waiting.has(m.id)) waiting.get(m.id)(m);
    };
    const call = (method, params) =>
      new Promise((r, j) => {
        waiting.set(++id, (m) => (m.error ? j(new Error(m.error.message)) : r(m.result)));
        ws.send(JSON.stringify({ id, method, params }));
      });
    const evaluate = async (expression) => {
      const r = await call('Runtime.evaluate', { expression, returnByValue: true });
      if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception.description);
      return r.result.value;
    };
    await call('Page.enable');
    await call('Page.navigate', { url: pathToFileURL(path.join(__dirname, 'careerpreview.html')).href });
    for (let i = 0; i < 100 && !(await evaluate('typeof FS === "object" && !!FS.CareerView && !!window.show')); i++) await sleep(100);
    fs.mkdirSync(folder, { recursive: true });
    for (const [width, height] of sizes) {
      await call('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
      for (const spec of CASES) {
        const said = await evaluate('(' + shoot + ')(' + JSON.stringify(data(spec)) + ',' + JSON.stringify({ t, keys }) + ')');
        if (said !== 'ok') {
          bad++;
          console.log(spec + ': ' + said);
          continue;
        }
        const shot = await call('Page.captureScreenshot', { format: 'png' });
        const file = path.join(folder, spec.replace(/[^\w=]+/g, '-') + '-' + width + '.png');
        fs.writeFileSync(file, Buffer.from(shot.data, 'base64'));
        console.log(file);
      }
    }
    ws.close();
  } finally {
    chrome.kill();
    await sleep(300);
    try {
      fs.rmSync(profile, { recursive: true, force: true });
    } catch (e) {} // Chrome can hold it a moment longer
  }
  process.exitCode = bad ? 1 : 0;
}
run();
