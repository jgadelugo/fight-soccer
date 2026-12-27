'use strict';
// Fight Soccer — where match statistics are sent, and who sends them without being asked.
// Everybody can change it for his own device under SETTINGS. tools/wave5/share.md
(function () {
  window.FS.ShareConfig = {
    url: '', // the address of playdata-server, 'https://…'. Empty: nothing is ever sent
    family: true, // on the family server, and on a device that has opened the game once with ?family
    public: false, // everybody else
  };
})();
