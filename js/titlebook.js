'use strict';
// Fight Soccer — Rookie careers: every nickname ever earned on this device. Part C of Wave 3B
// writes this file: docs/legends/wave-3b-interface.md. Until then it holds nothing.
(function () {
  const FS = window.FS;
  const B = (FS.TitleBook = { KEY: 'fightsoccer.titles.v1', VERSION: 1 });
  B.merge = () => ({ v: 1, people: {} });
  B.read = (raw) => B.merge(raw, null);
  B.count = () => 0;
  B.open = () => ({ saved: true, load() {}, add() {}, take: () => true, of: () => [], data: () => JSON.stringify(B.read(null)) });
})();
