'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { makeDevice } = require('./helpers/device-harness');

for (const [name, read, dim] of [
  ['fresh join: dim from onLevel', { onLevel: 254, currentLevel: 0 }, 1],
  ['onLevel 0xFF: dim from currentLevel', { onLevel: 0xFF, currentLevel: 127 }, 127 / 254],
  ['onLevel unsupported: dim from currentLevel', { currentLevel: 127 }, 127 / 254],
  ['onLevel 0: dim from currentLevel', { onLevel: 0, currentLevel: 127 }, 127 / 254],
]) {
  test(`ON reads onLevel and currentLevel once, ${name}`, async () => {
    const h = makeDevice({ onoff: false, dim: 0 });
    h.script('readAttributes', read);
    await h.fromHomey('onoff', true); await h.settle();
    assert.deepEqual(h.calls, [['setOn'], ['readAttributes', 'onLevel', 'currentLevel']]);
    assert.deepEqual(h.store, { onoff: true, dim });
  });
}

test('failed read: listener resolves, dim unchanged, error logged', async () => {
  const h = makeDevice({ onoff: false, dim: 0 });
  h.script('readAttributes', new Error('t'));
  await h.fromHomey('onoff', true); await h.settle();
  assert.equal(h.store.dim, 0);
  assert.ok(h.logs.some(l => l[0] === 'error'));
});

test('newer dim wins while setOn is in flight', async () => {
  const h = makeDevice({ onoff: false, dim: 0 });
  h.script('setOn', h.DEFERRED);
  const on = h.fromHomey('onoff', true);
  await h.fromHomey('dim', 0.6);
  h.resolve('setOn'); await on; await h.settle();
  assert.deepEqual(h.store, { onoff: true, dim: 0.6 });
});

test('newer dim wins while the read is in flight', async () => {
  const h = makeDevice({ onoff: false, dim: 0 });
  h.script('readAttributes', h.DEFERRED);
  await h.fromHomey('onoff', true);
  await h.fromHomey('dim', 0.6);
  h.resolve('readAttributes', { onLevel: 127, currentLevel: 127 }); await h.settle();
  assert.equal(h.store.dim, 0.6);
});

test('OFF before the read resolves: read value not written', async () => {
  const h = makeDevice({ onoff: false, dim: 0 });
  h.script('readAttributes', h.DEFERRED);
  await h.fromHomey('onoff', true);
  await h.fromHomey('onoff', false);
  h.resolve('readAttributes', { onLevel: 127, currentLevel: 127 }); await h.settle();
  assert.equal(h.store.dim, 0);
});

test('write failure in the read is logged, no unhandled rejection', async () => {
  const h = makeDevice({ onoff: false, dim: 0 });
  h.failSet = true;
  await h.fromHomey('onoff', true); await h.settle();
  assert.ok(h.logs.some(l => l[0] === 'error'));
});
