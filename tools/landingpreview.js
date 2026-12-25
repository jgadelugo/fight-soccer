'use strict';
// Screenshots of the Legends screen with sample careers, to look at. Not a check.
//   node tools/landingpreview.js <folder> [case ...] [--size 844x390] [--keys]
// A case is <career>:<Legends on the shelf>, like signed:1 or long:6. Careers: none, broken,
// odd and the samples of tools/careerfixture.js.
// Needs an installed Chrome or Edge (CHROME=path to use another). No server, no packages.
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawn } = require('child_process');
const { pathToFileURL } = require('url');

const args = process.argv.slice(2);
const opt = (name) => {
  const i = args.indexOf(name);
  return i < 0 ? null : args.splice(i, 2)[1];
};
const keys = args.includes('--keys') && !!args.splice(args.indexOf('--keys'), 1);
const sizes = (opt('--size') || '1280x720,844x390,667x375').split(',').map((s) => s.split('x').map(Number));
const folder = args.shift();
if (!folder) {
  console.log('node tools/landingpreview.js <folder> [case ...] [--size 844x390] [--keys]');
  process.exit(1);
}
const CASES = ['none:0', 'none:1', 'broken:1', 'new:1', 'pack:2', 'signed:3', 'derby:5', 'captain:6', 'cleared:6', 'long:6', 'odd:0'];
const CHROME = process.env.CHROME || [
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome',
].find((p) => fs.existsSync(p));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Runs in the page: the sample career stands in for FS.Road.preview.
function show(name, keys) {
  const FS = window.FS;
  const fx = window.fixture(FS);
  const [career, n] = name.split(':');
  const L = FS.Legends;
  const names = ['Rocket', 'Abuela', 'WWWWWWWWWWWW', 'Mango', 'Pickle', 'Disco'];
  L.store = L.cleanStore({ streak: 2 });
  for (let i = 0; i < +n; i++) {
    const d = FS.Workshop.logic.surprise().d;
    d.n = names[i];
    L.store.list.push(L.clean(d));
  }
  let preview = { state: career === 'broken' ? 'broken' : 'none', news: '', vm: null };
  if (career === 'odd') preview = { state: 'ok', news: 'BUENOS AIRES', vm: { stage: 'match', chapter: { own: true, of: 0, done: 0, stars: null, place: 'Buenos Aires', name: 'NO RULES', n: 2 } } };
  else if (career !== 'none' && career !== 'broken') {
    const vm = fx.vm(career);
    const open = vm.chapters.find((q) => q.state === 'open');
    const news = vm.stage === 'pack' ? 'A PACK IS WAITING' : vm.stage === 'captain' ? 'PICK YOUR CAPTAIN' : vm.stage === 'cleared' ? (open ? 'NEXT STOP: ' + open.place.toUpperCase() : 'RIO IS YOURS') : 'MATCH ' + vm.fixture.n + ' OF ' + vm.fixtures.length + '  ·  ' + vm.fixture.title;
    if (career === 'long') {
      vm.team.captain.n = vm.rival.captain.n = 'WWWWWWWWWWWW';
      vm.origin = Object.assign({}, vm.origin, { crew: 'WWWWWWWWWWWWWWWWWW' });
      vm.chapter.stars = { got: 17, max: 24 };
    }
    preview = { state: 'ok', news, vm };
  }
  FS.Road.preview = () => preview;
  FS.Workshop.open();
  if (keys) FS.Workshop.step({ right: true }, 1 / 60);
}

async function run() {
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'landingpreview-'));
  const chrome = spawn(CHROME, ['--headless=new', '--remote-debugging-port=0', '--user-data-dir=' + profile, '--no-first-run', '--hide-scrollbars', '--allow-file-access-from-files', 'about:blank'], { stdio: 'ignore' });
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
    fs.mkdirSync(folder, { recursive: true });
    const sample = fs.readFileSync(path.join(__dirname, 'careerfixture.js'), 'utf8');
    for (const [w, h] of sizes) {
      await call('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: false });
      await call('Page.navigate', { url: pathToFileURL(path.join(__dirname, '..', 'index.html')).href });
      for (let i = 0; i < 100; i++) {
        await sleep(100);
        if (await evaluate('!!(window.FS && FS.Workshop && FS.Workshop.roadPanel && FS.App && FS.App.state)')) break;
      }
      await evaluate('(() => { const module = {}; ' + sample + '\nwindow.fixture = module.exports; })()');
      for (const name of args.length ? args : CASES) {
        await evaluate('(' + show + ')(' + JSON.stringify(name) + ', ' + keys + ')');
        await sleep(350);
        const shot = await call('Page.captureScreenshot', { format: 'png' });
        fs.writeFileSync(path.join(folder, name.replace(':', '-') + '-' + w + '.png'), Buffer.from(shot.data, 'base64'));
      }
    }
    ws.close();
  } finally {
    chrome.kill(); // only the one started here
    await sleep(300);
    try {
      fs.rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
    } catch (e) {
      // Chrome still holds a file: it is only a throwaway folder in temp
    }
  }
}
run().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
