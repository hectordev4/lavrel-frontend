import assert from 'node:assert/strict';
import { test } from 'node:test';
import worker, { TARGET } from './index.mjs';

const old = (path) => worker.fetch(new Request(`https://lavrel.hectorvalverde.dev${path}`));

test('sends every page to the same path on lavrel.app, query included', () => {
  for (const [path, to] of [
    ['/', '/'],
    ['/games/elden-ring', '/games/elden-ring'],
    ['/privacy#delete-account', '/privacy'],
    ['/search/results?q=hades&sort=popular', '/search/results?q=hades&sort=popular'],
  ]) {
    const response = old(path);
    assert.equal(response.status, 307, path);
    assert.equal(response.headers.get('location'), `${TARGET}${to}`, path);
  }
});

test('hands old installs the safety worker instead of a redirect, never cached', async () => {
  const response = old('/ngsw-worker.js');
  assert.equal(response.status, 200);
  assert.match(response.headers.get('content-type'), /^text\/javascript/);
  assert.equal(response.headers.get('cache-control'), 'no-cache');
  const body = await response.text();
  assert.match(body, /registration\.unregister\(\)/);
  assert.match(body, /caches\.delete/);
});

test('only that exact path is the safety worker', () => {
  assert.equal(old('/ngsw-worker.js.map').status, 307);
  assert.equal(old('/assets/ngsw-worker.js').status, 307);
});
