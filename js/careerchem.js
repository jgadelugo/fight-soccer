'use strict';
// Fight Soccer — Road to Legend: chemistry in one career, yours and the rival's.
// docs/legends/chemistry.md. js/career.js calls this once and hands over the helpers it
// needs, so saving and awarding stay in one place.
(function () {
  const FS = window.FS;
  FS.CareerChem = function () {
    return {
      yours: () => [], theirs: () => [], dress() {}, worth: () => 0, why: () => '', finish: () => null, view: () => null, facts: () => null,
      api: () => ({ news: () => [], tell() {}, view: () => null, pair: () => null, preview: () => null, lead: () => false, facts: () => null }),
    };
  };
})();
