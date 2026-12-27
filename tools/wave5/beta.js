'use strict';
// Wave 5B.5: the family beta on this computer alone: the game, the server its matches go to and
// the dashboard that reads them. No account, no internet, nothing stored after it stops.
//   node tools/wave5/beta.js [--seed]      --seed: with invented matches in the dashboard too
// Play at the first address: nothing to turn on, nothing to export. Then look at the second.
const play = require('./play.js');
const central = require('./central.js');
const server = require('../../playdata-server/dev.js');

const PORTS = { game: 8987, data: 8792, report: 8986 };

// ports: numbers, 0 for any that is free. o.data goes to the match server, o.game to play.js.
async function start(ports, o = {}) {
  const opened = [];
  const keep = async (server) => (opened.push(await server), opened[opened.length - 1]);
  const at = (s) => 'http://127.0.0.1:' + s.address().port;
  const close = () => {
    for (const s of opened) {
      s.closeAllConnections();
      s.close();
    }
  };
  try {
    const data = await keep(server.serve(ports.data, o.data));
    const game = Object.assign({ share: at(data), family: true, public: true }, o.game); // may be changed while it runs
    const gameServer = await keep(play.serve(ports.game, game));
    const report = await keep(central.serve(ports.report, { url: at(data), token: data.token }));
    return { data, game, gameServer, urls: { game: at(gameServer), data: at(data), report: at(report) }, close };
  } catch (e) {
    close();
    throw e;
  }
}

module.exports = { start };
if (require.main === module) {
  start(PORTS, { data: { seed: process.argv.includes('--seed') } }).then(
    (b) => console.log('Play:       ' + b.urls.game + '/\nDashboard:  ' + b.urls.report + '/\n\nMatches you play go to the dashboard by themselves, some seconds after each one. Press Refresh there.\nAll of it is on this computer and is gone after Ctrl+C.'),
    (e) => {
      console.error(e.code === 'EADDRINUSE' ? 'Port ' + e.port + ' is taken: is this running already?' : String(e));
      process.exitCode = 1;
    }
  );
}
