'use strict';
// Fight Soccer — keeps a whole copy of the game for when there is no internet.
// With internet the game always comes from the web, so an update shows at once and
// two friends online have the same version. The copy is only ever one version, whole:
// the page is never made of old and new files together.
// The list of files is read from index.html, so a new script needs nothing here.
const NAME = 'fightsoccer-game-'; // other games share this address and its storage
const HOME = new URL('./', self.registration.scope).href;
const PATIENCE = 4000; // ms to wait for the web before using the copy
const fromCopy = new Set(); // pages that were served from the copy, by client id
const GRAPHICS = /^js\/(comic\/.*|personaart)\.js([?]|$)/;

// The newest whole copy, or null. HOME goes in last, so a copy without it is not whole.
async function copy() {
  const names = (await caches.keys()).filter((n) => n.startsWith(NAME)).sort().reverse();
  for (const n of names) {
    const c = await caches.open(n);
    if (await c.match(HOME)) return { name: n, cache: c };
  }
  return null;
}

// A file, read to its end: answers left unread hold on to the browser's few
// connections, and the rest would wait for ever.
const get = async (url) => {
  const r = await fetch(url, { cache: 'no-cache', signal: AbortSignal.timeout(30000) });
  if (!r.ok) throw new Error(url + ' ' + r.status);
  const headers = {};
  for (const h of ['content-type', 'etag']) if (r.headers.get(h)) headers[h] = r.headers.get(h);
  return new Response(await r.blob(), { headers });
};
let busy = null;
const keep = () => (busy = busy || makeCopy().catch(() => {}).then(() => (busy = null)));
async function makeCopy() {
  const page = await get(HOME);
  const html = await page.clone().text();
  const files = [];
  for (const m of html.matchAll(/<(?:script|link)\b[^>]*?\b(?:src|href)="([^":]+)"/g)) files.push(new URL(m[1], HOME).href);
  files.push(new URL('icons/icon-512.png', HOME).href);
  const urls = [...new Set(files)];
  const got = await Promise.all(urls.map(get));
  // An update that landed in between: leave it for the next time.
  if ((await (await get(HOME)).text()) !== html) return;
  const now = await copy();
  if (now && (await same(now.cache, [HOME, ...urls], [page, ...got]))) return;
  const name = NAME + String(Date.now()).padStart(15, '0');
  const c = await caches.open(name);
  try {
    await Promise.all(urls.map((u, i) => c.put(u, got[i])));
    await c.put(HOME, page);
  } catch (e) {
    await caches.delete(name); // no room: the old copy stays
    throw e;
  }
  for (const n of await caches.keys()) if (n.startsWith(NAME) && n !== name) await caches.delete(n);
}
async function same(cache, urls, got) {
  if ((await cache.keys()).length !== urls.length) return false;
  for (let i = 0; i < urls.length; i++) {
    const old = await cache.match(urls[i]);
    const tag = got[i].headers.get('etag');
    if (!old || !tag || old.headers.get('etag') !== tag) return false;
  }
  return true;
}

self.addEventListener('install', (e) => {
  self.skipWaiting();
  e.waitUntil(keep());
});
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('message', (e) => e.data === 'keep' && e.waitUntil(keep()));

// The page: the web, unless it fails or is too slow and there is a copy.
async function page(e) {
  // Always asks the server: the browser may still hold the page of an update that was cut off
  // while it was being copied, and its scripts would be missing.
  const web = fetch(e.request.url, { cache: 'no-cache' });
  web.catch(() => {}); // it may fail after the copy was used
  let timer;
  const slow = new Promise((r) => (timer = setTimeout(r, PATIENCE)));
  const r = await Promise.race([web, slow]).catch(() => null);
  clearTimeout(timer);
  if (r && r.ok) return r;
  const c = await copy();
  if (!c) return web;
  if (e.resultingClientId) fromCopy.add(e.resultingClientId);
  return c.cache.match(HOME);
}
// Its files: from the same place as the page.
async function file(e) {
  // By its whole address, version and all: a page from the web never gets an old script. One
  // that is lost on the way is missing, and a reload brings it.
  const kept = async () => {
    const c = await copy();
    return c && c.cache.match(e.request);
  };
  // The player graphics, and what their worker draws with, are asked for when somebody turns them on:
  // perhaps long after the page, with an update on the web by then, and this worker stopped in between
  // and no longer knowing who came from the copy. So the copy goes first, if it has this very address.
  if (GRAPHICS.test(e.request.url.slice(HOME.length)) || fromCopy.has(e.clientId)) return (await kept()) || fetch(e.request);
  try {
    return await fetch(e.request);
  } catch (err) {
    const r = await kept();
    if (r) return r;
    throw err;
  }
}
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || !u.href.startsWith(HOME)) return;
  if (e.request.mode === 'navigate') {
    const path = u.origin + u.pathname;
    if (path === HOME || path === HOME + 'index.html') e.respondWith(page(e));
    return;
  }
  // A worker that a page from the copy starts is part of that page: its files come from there too.
  if (e.request.destination === 'worker' && fromCopy.has(e.clientId) && e.resultingClientId) fromCopy.add(e.resultingClientId);
  e.respondWith(file(e));
});
