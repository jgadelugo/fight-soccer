'use strict';
// Limits wrong room codes. A tunnel can make strangers and family look alike, so
// there is a limit for each address and one for everybody, and neither is built
// so that someone else's guessing easily shuts a clean address out. The code has
// six of 22 letters and numbers and lasts one evening: even at the ceiling for all of
// three hours, a guesser has about 1 chance in 1,000 of finding a given game.
const MINUTE = 60;
const MEMORY = 600; // seconds an address's wrong guess is remembered
const EACH = 5; // wrong codes a minute from one address
const CROWD = 200; // past this many in all, only addresses with a clean record are heard
const CEILING = 600; // past this many, nobody new is heard until the minute has passed
const MOST_ADDRESSES = 4000;

class CodeGate {
  constructor() {
    this.all = []; // times of wrong codes from outside the home network
    this.by = new Map(); // address -> times
    this.said = { n: 0, from: new Set(), t: 0 }; // wrong codes since the last report
  }

  // Guesses are reported once a minute, however many there are.
  note(addr, now) {
    const g = this.said;
    if (!g.n++) g.t = now;
    if (g.from.size < 1000) g.from.add(addr);
  }

  report(now) {
    const g = this.said;
    if (!g.n || now - g.t <= MINUTE) return '';
    this.said = { n: 0, from: new Set(), t: 0 };
    return 'WRONG CODES: ' + g.n + ' in a minute, from ' + g.from.size + (g.from.size > 1 ? ' addresses, such as ' : ' address: ') + [...g.from].slice(0, 3).join(', ');
  }

  // May this address try a code now? Home network addresses answer only for themselves.
  open(addr, home, now) {
    const mine = (this.by.get(addr) || []).filter((t) => now - t < MEMORY);
    if (mine.filter((t) => now - t < MINUTE).length >= EACH) return false;
    if (home) return true;
    this.all = this.all.filter((t) => now - t < MINUTE);
    if (this.all.length >= CEILING) return false;
    return this.all.length < CROWD || mine.length === 0;
  }

  wrong(addr, home, now) {
    const mine = (this.by.get(addr) || []).filter((t) => now - t < MEMORY).slice(-EACH);
    mine.push(now);
    this.by.delete(addr);
    this.by.set(addr, mine);
    if (this.by.size > MOST_ADDRESSES) this.by.delete(this.by.keys().next().value);
    if (!home) this.all.push(now);
  }
}

// Page requests: a burst big enough for a whole family opening the game from one
// home, then a few a second. Keeps one machine from running up the data bill.
const PAGE_BURST = 400;
const PAGE_RATE = 5;
class PageGate {
  constructor() {
    this.by = new Map(); // address -> [requests left, when]
  }

  ok(addr, now) {
    const q = this.by.get(addr) || [PAGE_BURST, now];
    q[0] = Math.min(PAGE_BURST, q[0] + (now - q[1]) * PAGE_RATE);
    q[1] = now;
    this.by.delete(addr); // the one heard from last goes to the back
    this.by.set(addr, q);
    if (this.by.size > MOST_ADDRESSES) this.by.delete(this.by.keys().next().value);
    if (q[0] < 1) return false;
    q[0]--;
    return true;
  }
}

module.exports = { CodeGate, PageGate };
