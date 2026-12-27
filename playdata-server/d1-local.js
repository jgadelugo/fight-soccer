'use strict';
// A small stand-in for Cloudflare's D1 on Node's own SQLite, for dev.js and check.js.
// It gives what worker.mjs uses, and refuses some of what D1 refuses. It is not D1:
// only `wrangler dev` runs the real thing.
const fs = require('fs');
const path = require('path');
const { DatabaseSync } = require('node:sqlite'); // Node 24

const MAX_PARAMS = 100;

function value(v) {
  if (v === null || typeof v === 'string' || (typeof v === 'number' && Number.isFinite(v))) return v;
  if (typeof v === 'boolean') return v ? 1 : 0;
  throw new Error('D1_TYPE_ERROR: cannot bind a ' + typeof v);
}

function open(file) {
  const sql = new DatabaseSync(file || ':memory:');
  const changed = () => sql.prepare('SELECT total_changes() AS n').get().n;

  function runNow(text, args) {
    const before = changed();
    const results = sql
      .prepare(text)
      .all(...args)
      .map((row) => ({ ...row }));
    // Like D1's, the count takes in what triggers changed.
    return { success: true, results, meta: { changes: changed() - before } };
  }

  function statement(text, args) {
    return {
      text,
      args,
      bind(...values) {
        if (values.length > MAX_PARAMS) throw new Error('D1_ERROR: too many SQL variables');
        return statement(text, values.map(value));
      },
      async all() {
        return runNow(text, args);
      },
      async run() {
        return runNow(text, args);
      },
      async first(column) {
        const row = runNow(text, args).results[0];
        if (!row) return null;
        return column === undefined ? row : row[column];
      },
    };
  }

  return {
    prepare: (text) => statement(text, []),
    // A transaction, as in D1: all of it happens or none of it.
    async batch(statements) {
      sql.exec('BEGIN');
      try {
        const out = statements.map((s) => runNow(s.text, s.args));
        sql.exec('COMMIT');
        return out;
      } catch (e) {
        sql.exec('ROLLBACK');
        throw e;
      }
    },
    // The real migration files, each once, as `wrangler d1 migrations apply` does.
    migrate(dir = path.join(__dirname, 'migrations')) {
      sql.exec('CREATE TABLE IF NOT EXISTS d1_migrations (name TEXT PRIMARY KEY)');
      for (const name of fs.readdirSync(dir).filter((f) => f.endsWith('.sql')).sort()) {
        if (sql.prepare('SELECT 1 FROM d1_migrations WHERE name = ?').get(name)) continue;
        sql.exec(fs.readFileSync(path.join(dir, name), 'utf8'));
        sql.prepare('INSERT INTO d1_migrations (name) VALUES (?)').run(name);
      }
    },
    // For checks: rows as they are.
    rows: (text, ...args) =>
      sql
        .prepare(text)
        .all(...args)
        .map((row) => ({ ...row })),
    close: () => sql.close(),
  };
}

module.exports = { open };
