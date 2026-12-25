'use strict';
// Screenshots of the career screens with sample data, to look at. Not a check.
//   node tools/careerpreview.js <folder> [case ...] [--size 844x390] [--keys] [--t 1.2]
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
const t = opt('--t');
const folder = args.shift();
if (!folder) {
  console.log('node tools/careerpreview.js <folder> [case ...] [--size 844x390] [--keys] [--t 1.2]');
  process.exit(1);
}
const CHROME = process.env.CHROME || [
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome',
].find((p) => fs.existsSync(p));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function run() {
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'careerpreview-'));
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
    for (const [w, h] of sizes) {
      await call('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: false });
      await call('Page.navigate', { url: pathToFileURL(path.join(__dirname, 'careerpreview.html')).href });
      for (let i = 0; i < 100; i++) {
        await sleep(100);
        if (await evaluate('!!window.CASES')) break;
      }
      for (const name of args.length ? args : await evaluate('window.CASES')) {
        await evaluate('show(' + JSON.stringify(name) + ', ' + JSON.stringify({ keys, t: t === null ? undefined : +t }) + ')');
        await sleep(60);
        const shot = await call('Page.captureScreenshot', { format: 'png' });
        fs.writeFileSync(path.join(folder, 'b-' + name.replace(':', '-') + '-' + w + '.png'), Buffer.from(shot.data, 'base64'));
      }
    }
    ws.close();
  } finally {
    chrome.kill(); // only the one started here
    await sleep(300);
    fs.rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  }
}
run().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
