'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { makeDevice } = require('./helpers/device-harness');

test('onoff true sends setOn once', async () => {
  const h = makeDevice({ onoff: false });
  await h.fromHomey('onoff', true);
  assert.equal(h.calls.filter(c => c[0] === 'setOn').length, 1);
  assert.equal(h.store.onoff, true);
});

test('onoff false sends setOff once', async () => {
  const h = makeDevice({ onoff: true, dim: 0.5 });
  await h.fromHomey('onoff', false);
  assert.deepEqual(h.calls.map(c => c[0]), ['setOff']);
  assert.equal(h.store.onoff, false);
});

for (const value of [false, true]) {
  test(`attr.onOff report ${value} writes onoff only, never dim`, async () => {
    const h = makeDevice({ onoff: !value, dim: 0.5 });
    await h.handlers['attr.onOff'](value);
    assert.deepEqual(h.setCalls, [['onoff', value]]);
    assert.deepEqual(h.store, { onoff: value, dim: 0.5 });
  });
}

for (const [cmd, value] of [['setOn', true], ['setOff', false]]) {
  test(`${cmd} failure rejects the listener and writes nothing`, async () => {
    const h = makeDevice({ onoff: !value, dim: 0.5 });
    const err = new Error('timeout');
    h.script(cmd, err);
    await assert.rejects(h.fromHomey('onoff', value), err);
    assert.deepEqual(h.setCalls, []);
    assert.deepEqual(h.store, { onoff: !value, dim: 0.5 });
  });
}
