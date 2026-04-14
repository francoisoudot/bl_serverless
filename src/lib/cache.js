'use strict';

/**
 * Tiny in-memory cache shared between warm Lambda invocations.
 * Not a substitute for a real cache, but it shaves Salesforce round-trips
 * for the dashboard's burst traffic.
 */

const store = new Map();

function get(key) {
  const entry = store.get(key);
  if (!entry) return null;
  if (entry.expiresAt < Date.now()) {
    store.delete(key);
    return null;
  }
  return entry.value;
}

function set(key, value, ttlSeconds) {
  const ttl = Number(ttlSeconds) > 0 ? Number(ttlSeconds) : 0;
  if (ttl === 0) return value;
  store.set(key, {
    value,
    expiresAt: Date.now() + ttl * 1000,
  });
  return value;
}

async function memoize(key, ttlSeconds, producer) {
  const cached = get(key);
  if (cached !== null) return cached;
  const value = await producer();
  set(key, value, ttlSeconds);
  return value;
}

function clear() {
  store.clear();
}

module.exports = { get, set, memoize, clear };
