'use strict';
// A picture of a drawing: headless Chrome on the stage (or any page of the preview).
//   node tools/comic/shot.js out.png script.js [WxH[@scale]] [path]
// The script runs in the page (await is fine): Stage, FS.Comic. Development only.
const fs = require('fs');
const { browser, wait } = require('../venezuela-shot.js');
const { serve } = require('./preview.js');

async function stage(fn) {
  const b = await browser((port) => serve(port));
  try {
    return await fn(b);
  } finally {
    await b.close();
  }
}
module.exports = { stage, wait };
if (require.main === module) {
  const [out, script, size, where] = process.argv.slice(2);
  const m = /^(\d+)x(\d+)(?:@([\d.]+))?$/.exec(size || '1200x800');
  stage(async (b) => {
    const p = await b.page(where || 'stage', { w: +m[1], h: +m[2], scale: +(m[3] || 1) });
    const r = await p.run('(async () => {' + fs.readFileSync(script, 'utf8') + '\n})()');
    if (r !== undefined) console.log(typeof r === 'string' ? r : JSON.stringify(r));
    console.log(await p.shot(out));
    for (const l of p.logs.slice(-20)) console.log('log   ' + l);
    for (const e of p.errors) console.log('ERROR ' + e);
    if (p.errors.length) process.exitCode = 1;
  }).catch((e) => {
    console.error(e);
    process.exit(1);
  });
}
