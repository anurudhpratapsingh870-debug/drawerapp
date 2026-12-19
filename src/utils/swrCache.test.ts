import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { SwrRequestCache } from './swrCache';

describe('SwrRequestCache', () => {
  it('deduplicates concurrent in-flight calls and caches within TTL', async () => {
    const cache = new SwrRequestCache();
    let calls = 0;

    const fetcher = async () => {
      calls += 1;
      await new Promise((r) => setTimeout(r, 20));
      return { ok: true, count: calls };
    };

    const [a, b, c] = await Promise.all([
      cache.fetch('workspace:state', fetcher, { ttlMs: 5_000 }),
      cache.fetch('workspace:state', fetcher, { ttlMs: 5_000 }),
      cache.fetch('workspace:state', fetcher, { ttlMs: 5_000 }),
    ]);

    assert.equal(calls, 1, 'concurrent requests must collapse to 1 fetch');
    assert.deepEqual(a, b);
    assert.deepEqual(b, c);

    // Subsequent call within TTL returns cached value with 0 extra fetches
    const cached = await cache.fetch('workspace:state', fetcher, { ttlMs: 5_000 });
    assert.equal(calls, 1);
    assert.deepEqual(cached, { ok: true, count: 1 });
    assert.deepEqual(cache.peek('workspace:state'), { ok: true, count: 1 });
  });

  it('invalidates by exact key or prefix and supports force refresh', async () => {
    const cache = new SwrRequestCache();
    let n = 0;
    const f = async () => ++n;

    assert.equal(await cache.fetch('workspace:state', f, { ttlMs: 60_000 }), 1);
    assert.equal(await cache.fetch('workspace:governance', f, { ttlMs: 60_000 }), 2);

    cache.invalidate('workspace:state');
    assert.equal(cache.peek('workspace:state'), undefined);
    assert.equal(cache.peek('workspace:governance'), 2);
    assert.equal(await cache.fetch('workspace:state', f, { ttlMs: 60_000 }), 3);

    assert.equal(await cache.fetch('workspace:governance', f, { ttlMs: 60_000, force: true }), 4);

    cache.invalidate('workspace:');
    assert.equal(cache.peek('workspace:state'), undefined);
    assert.equal(cache.peek('workspace:governance'), undefined);
  });

  it('does not cache null responses unless cacheNull is explicitly enabled', async () => {
    const cache = new SwrRequestCache();
    let calls = 0;
    const fetcher = async () => {
      calls += 1;
      return calls === 1 ? null : { ready: true };
    };

    assert.equal(await cache.fetch('item', fetcher, { ttlMs: 60_000 }), null);
    assert.deepEqual(await cache.fetch('item', fetcher, { ttlMs: 60_000 }), { ready: true });
    assert.equal(calls, 2);
  });
});
