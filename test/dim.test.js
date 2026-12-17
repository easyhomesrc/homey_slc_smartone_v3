'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { makeDevice } = require('./helpers/device-harness');

for (const [d, level] of [[0.001, 1], [0.5, 127], [0.6, 152], [0.75, 191], [1, 254]]) {
  test(`dim ${d} sends moveToLevelWithOnOff level ${level}`, async () => {
    const h = makeDevice({ onoff: true, dim: 0.3 });
    await h.fromHomey('dim', d);
    assert.deepEqual(h.calls, [['moveToLevelWithOnOff', { level, transitionTime: 0 }]]);
  });
}

test('dim > 0 on an OFF lamp: no moveToLevel, onoff true only after the command', async () => {
  const h = makeDevice({ onoff: false, dim: 0 });
  h.script('moveToLevelWithOnOff', h.DEFERRED);
  const p = h.fromHomey('dim', 0.6);
  await h.settle();
  assert.equal(h.store.onoff, false);
  h.resolve('moveToLevelWithOnOff');
  await p;
  assert.equal(h.calls.some(c => c[0] === 'moveToLevel'), false);
  assert.deepEqual(h.store, { onoff: true, dim: 0.6 });
});

for (const onoff of [true, false]) {
  test(`dim 0 on an ${onoff ? 'ON' : 'OFF'} lamp sends setOff only`, async () => {
    const h = makeDevice({ onoff, dim: onoff ? 0.5 : 0 });
    await h.fromHomey('dim', 0);
    assert.deepEqual(h.calls.map(c => c[0]), ['setOff']);
    assert.deepEqual(h.store, { onoff: false, dim: 0 });
  });
}

for (const [d, cmd] of [[0.6, 'moveToLevelWithOnOff'], [0, 'setOff']]) {
  test(`dim ${d}: ${cmd} failure rejects and writes nothing`, async () => {
    const h = makeDevice({ onoff: false, dim: 0 });
    const err = new Error('timeout'); h.script(cmd, err);
    await assert.rejects(h.fromHomey('dim', d), err);
    assert.deepEqual(h.setCalls, []);
  });
}

test('dim: local onoff write fails after the command: listener resolves, error logged', async () => {
  const h = makeDevice({ onoff: false, dim: 0 });
  h.failSet = true;
  await h.fromHomey('dim', 0.6);
  assert.deepEqual(h.calls.map(c => c[0]), ['moveToLevelWithOnOff']);
  assert.equal(h.store.dim, 0.6);
  assert.ok(h.logs.some(l => l[0] === 'error'));
});
