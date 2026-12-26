'use strict';
// Fight Soccer — Rookie careers: the screen where a nickname is chosen. Part C of Wave 3B writes
// this file: docs/legends/wave-3b-interface.md.
(function () {
  const { SCREENS, backItem, backdrop } = window.FS.CareerView.kit;
  SCREENS.titles = { items: () => [backItem()], bg: backdrop };
})();
