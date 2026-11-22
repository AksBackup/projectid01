/**
 * Shared, short-lived copy of the "every login with its plan and usage" list.
 *
 * Building it costs about two Firestore reads per login (profile + AI usage, and more for employees), and both
 * the Dashboard (/api/users/stats) and the Users page (/api/users) used to build it from scratch on every visit.
 * Now it is built once, shared by both, and reused for TTL_MS. Changes made through this panel update just the
 * row they touch (see routes/users.js); a plan bought through the payment server shows up after the TTL, or
 * straight away with "Refresh" (?fresh=1).
 */
'use strict';

const TTL_MS = 10 * 60 * 1000;

let cache = null;      // { at, rows }
let inflight = null;   // a build already running — concurrent requests wait for it instead of starting another
let generation = 0;    // bumped by invalidate() so a build that started before it can't be stored

async function get(build, { fresh = false } = {}) {
  if (!fresh && cache && Date.now() - cache.at < TTL_MS) return cache;
  if (!inflight) {
    const gen = generation;
    inflight = build()
      .then((rows) => {
        const entry = { at: Date.now(), rows };
        if (gen === generation) cache = entry;
        return entry;
      })
      .finally(() => { inflight = null; });
  }
  return inflight;
}

/** Is there a cached list at all? (No point refreshing one row of nothing.) */
function has() { return !!cache; }

/** Forget everything — the next request rebuilds. */
function invalidate() {
  generation += 1;
  cache = null;
}

/** Swap (or, with a null row, drop) one login's row without rebuilding the rest. */
function setRow(uid, row) {
  if (!cache) return;
  const rest = cache.rows.filter((r) => r.uid !== uid);
  cache = { at: cache.at, rows: row ? [...rest, row] : rest };
}

module.exports = { get, has, invalidate, setRow, TTL_MS };
