'use strict';
// Fight Soccer — starts sw.js, which keeps a copy of the game for playing with no
// internet. Not from a family server: a room needs that server's own version.
(function () {
  const web = location.protocol === 'https:' || /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
  if (!('serviceWorker' in navigator) || !web || document.body.dataset.room === '1') return;
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then(
      () => navigator.serviceWorker.ready.then((r) => setTimeout(() => r.active.postMessage('keep'), 4000)),
      () => {} // no copy this time: the game plays the same
    );
  });
})();
