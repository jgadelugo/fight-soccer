// The game's files hang everything on window.FS. A Worker has no window, so this
// makes one before they load. Only what legends.js needs while loading is here.
globalThis.window = globalThis;
globalThis.FS = globalThis.FS || {};
globalThis.FS.clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
