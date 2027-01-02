'use strict';
// A real picture of the Venezuela preview: headless Chrome on the preview page.
//   node tools/venezuela-shot.js out.png '?match=salto&auto' 8 1280x720 "VenezuelaHost.go({a:'map'})"
//   seconds (default 2) after the page has loaded, or after the script given last has run.
//   mobile: a size like 844x390@2 is a phone, with touch. still: add &reduce to ask for less movement.
// As a module: const b = await browser(); const p = await b.page(query, { w, h, phone, reduce });
//   await p.run('js'); await p.wait(1); await p.shot('out.png'); p.errors; await b.close();
// Development only.
const { spawn } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { serve } = require('./venezuela-preview.js');

const CHROME = [process.env.CHROME, 'C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', '/usr/bin/google-chrome', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].filter(Boolean);
const wait = (s) => new Promise((go) => setTimeout(go, s * 1000));

// door: another server than the preview's, (port) => Promise of a listening one.
async function browser(door0) {
  const exe = CHROME.find((f) => fs.existsSync(f));
  if (!exe) throw new Error('no Chrome found: set CHROME');
  const server = await (door0 || serve)(0); // any free port, so several of these can run at once
  const base = 'http://localhost:' + server.address().port + '/';
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ven-shot-'));
  const proc = spawn(exe, ['--headless=new', '--remote-debugging-port=0', '--user-data-dir=' + dir, '--no-first-run', '--mute-audio', '--hide-scrollbars', '--force-color-profile=srgb', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', 'about:blank'], { stdio: 'ignore' });
  const note = path.join(dir, 'DevToolsActivePort');
  for (let i = 0; i < 100 && !(fs.existsSync(note) && fs.readFileSync(note, 'utf8').includes('\n')); i++) await wait(0.1);
  const [port, door] = fs.readFileSync(note, 'utf8').trim().split('\n');
  // A window of its own for every page: a tab behind another one stands still.
  const boss = new WebSocket('ws://127.0.0.1:' + port + door);
  await new Promise((go, no) => ((boss.onopen = go), (boss.onerror = no)));
  let asked = 0;
  const target = () =>
    new Promise((go) => {
      const id = ++asked;
      const hear = (e) => {
        const m = JSON.parse(e.data);
        if (m.id !== id) return;
        boss.removeEventListener('message', hear);
        go(m.result.targetId);
      };
      boss.addEventListener('message', hear);
      boss.send(JSON.stringify({ id, method: 'Target.createTarget', params: { url: 'about:blank', newWindow: true } }));
    });

  async function page(query, o) {
    o = Object.assign({ w: 1280, h: 720, scale: 1, phone: false, reduce: false }, o);
    const ws = new WebSocket('ws://127.0.0.1:' + port + '/devtools/page/' + (await target()));
    await new Promise((go, no) => ((ws.onopen = go), (ws.onerror = no)));
    let n = 0;
    const open = {};
    const p = { errors: [], logs: [] };
    ws.onmessage = (e) => {
      const m = JSON.parse(e.data);
      if (m.id && open[m.id]) {
        const [go, no] = open[m.id];
        delete open[m.id];
        return m.error ? no(new Error(m.error.message)) : go(m.result);
      }
      if (m.method === 'Runtime.exceptionThrown') p.errors.push(((m.params.exceptionDetails.exception || {}).description || m.params.exceptionDetails.text).slice(0, 600));
      if (m.method === 'Runtime.consoleAPICalled') {
        const text = m.params.args.map((a) => (a.value !== undefined ? a.value : a.description)).join(' ');
        (m.params.type === 'error' ? p.errors : p.logs).push(String(text).slice(0, 600));
      }
      if (m.method === 'Network.requestWillBeSent' && !m.params.request.url.startsWith(base) && !/^(data|blob|about):/.test(m.params.request.url)) p.errors.push('asked the network for ' + m.params.request.url);
    };
    // A line that closes answers nobody any more, not even the word that closed it. Whoever
    // still waits is told, or the check would wait for ever.
    const gone = () => new Error('the page is gone');
    ws.onclose = () => {
      for (const id of Object.keys(open)) {
        open[id][1](gone());
        delete open[id];
      }
    };
    const say = (method, params) => new Promise((go, no) => {
      if (ws.readyState !== WebSocket.OPEN) return no(gone());
      open[++n] = [go, no];
      ws.send(JSON.stringify({ id: n, method, params: params || {} }));
    });
    await say('Page.enable');
    await say('Runtime.enable');
    await say('Network.enable');
    await say('Emulation.setDeviceMetricsOverride', { width: o.w, height: o.h, deviceScaleFactor: o.scale, mobile: o.phone });
    if (o.phone) await say('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
    if (o.reduce) await say('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
    await say('Page.navigate', { url: base + query });
    p.say = say;
    p.wait = wait;
    p.run = async (js) => {
      const r = await say('Runtime.evaluate', { expression: js, returnByValue: true, awaitPromise: true });
      if (r.exceptionDetails) throw new Error((r.exceptionDetails.exception || {}).description || r.exceptionDetails.text);
      return r.result.value;
    };
    // Waits until js is true, at most so many seconds. false when it never was.
    p.until = async (js, secs) => {
      for (let i = 0; i < (secs || 20) * 10; i++) {
        if (await p.run('(async () => !!(await (' + js + ')))()').catch(() => false)) return true; // js may be a promise
        await wait(0.1);
      }
      return false;
    };
    // Real key presses and real fingers. x, y are in the page's own pixels.
    p.key = async (code, ms) => {
      const key = { Enter: 'Enter', Escape: 'Escape', Space: ' ' }[code] || (code.startsWith('Arrow') ? code : code.replace(/^Key|^Digit/, '').toLowerCase());
      await say('Input.dispatchKeyEvent', { type: 'keyDown', code, key });
      await wait((ms || 60) / 1000);
      await say('Input.dispatchKeyEvent', { type: 'keyUp', code, key });
      await wait(0.06);
    };
    p.touch = async (x, y, ms) => {
      await say('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
      await wait((ms || 60) / 1000);
      await say('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      await wait(0.06);
    };
    p.shot = async (file) => {
      const r = await say('Page.captureScreenshot', { format: /jpe?g$/.test(file) ? 'jpeg' : 'png', quality: /jpe?g$/.test(file) ? 88 : undefined });
      fs.mkdirSync(path.dirname(path.resolve(file)), { recursive: true });
      fs.writeFileSync(file, Buffer.from(r.data, 'base64'));
      return file;
    };
    p.close = () => say('Page.close').catch(() => {});
    await p.until("document.readyState === 'complete' && window.FS && window.FS.App", 30);
    return p;
  }
  async function close() {
    proc.kill();
    server.close();
    if (server.closeAllConnections) server.closeAllConnections();
    await wait(0.6);
    // Its own profile folder in the temporary folder, made above.
    try {
      fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
    } catch (e) {
      // Windows still holds a file: the temporary folder gets cleaned some day
    }
  }
  // The graphics process dies, as on a phone that is short of memory: every canvas it held is empty.
  const crash = () => boss.send(JSON.stringify({ id: ++asked, method: 'Browser.crashGpuProcess' }));
  return { page, close, crash, base };
}
module.exports = { browser, wait };

if (require.main === module) {
  (async () => {
    const [file, query, secs, size, js] = process.argv.slice(2);
    if (!file) return console.log('node tools/venezuela-shot.js <out.png> <query> [seconds] [WxH[@scale]] [js]');
    const m = /^(\d+)x(\d+)(?:@(\d+(?:\.\d+)?))?$/.exec(size || '1280x720');
    const b = await browser();
    try {
      const q = (query || '?new').replace(/&?reduce\b/, '');
      const p = await b.page(q, { w: +m[1], h: +m[2], scale: +(m[3] || 1), phone: !!m[3], reduce: /reduce\b/.test(query || '') });
      if (js) console.log(JSON.stringify(await p.run(js)));
      await wait(Number(secs) || 2);
      console.log(await p.shot(file));
      for (const l of p.logs.slice(-10)) console.log('log   ' + l);
      for (const e of p.errors) console.log('ERROR ' + e);
      if (p.errors.length) process.exitCode = 1;
    } finally {
      await b.close();
    }
  })().catch((e) => {
    console.error(e);
    process.exit(1);
  });
}
