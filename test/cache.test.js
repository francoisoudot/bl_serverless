'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const cache = require('../src/lib/cache');

test('memoize calls producer once within TTL', async () => {
  cache.clear();
  let calls = 0;
  const producer = async () => { calls += 1; return { hello: 'world' }; };

  const a = await cache.memoize('k', 60, producer);
  const b = await cache.memoize('k', 60, producer);

  assert.deepEqual(a, { hello: 'world' });
  assert.deepEqual(b, { hello: 'world' });
  assert.equal(calls, 1);
});

test('memoize re-runs producer once entry expired', async () => {
  cache.clear();
  let calls = 0;
  const producer = async () => { calls += 1; return calls; };

  const a = await cache.memoize('k2', 0.05, producer); // 50ms
  await new Promise((r) => setTimeout(r, 80));
  const b = await cache.memoize('k2', 0.05, producer);

  assert.equal(a, 1);
  assert.equal(b, 2);
});

test('memoize with ttl=0 still returns value but does not cache', async () => {
  cache.clear();
  let calls = 0;
  const producer = async () => { calls += 1; return 'x'; };

  await cache.memoize('k3', 0, producer);
  await cache.memoize('k3', 0, producer);
  assert.equal(calls, 2);
});
