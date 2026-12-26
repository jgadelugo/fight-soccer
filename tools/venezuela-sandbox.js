'use strict';
// The Venezuela preview keeps everything in memory. The preview server puts this file in
// front of every other script, so the game never reaches the browser's own storage: no
// real career is read, and nothing is left behind when the page closes. Development only.
(function () {
  const mem = new Map();
  const store = {
    getItem: (k) => (mem.has(String(k)) ? mem.get(String(k)) : null),
    setItem: (k, v) => void mem.set(String(k), String(v)),
    removeItem: (k) => void mem.delete(String(k)),
    clear: () => mem.clear(),
    key: (i) => Array.from(mem.keys())[i] || null,
    get length() {
      return mem.size;
    },
  };
  Object.defineProperty(window, 'localStorage', { configurable: false, get: () => store });
  window.VenezuelaSandbox = { memory: true, keys: () => Array.from(mem.keys()), get: store.getItem };
})();
