'use strict';

const Module = require('module');
const path = require('path');

// `homey` only exists inside Homey; redirect it to a fake before loading the driver.
const fakeHomey = path.join(__dirname, 'fake-homey.js');
const resolveFilename = Module._resolveFilename;
Module._resolveFilename = function (request, ...rest) {
  return request === 'homey' ? fakeHomey : resolveFilename.call(this, request, ...rest);
};

const HzcDimmerZigBeeDevice = require('../../lib/HzcDimmerZigBeeDevice');

const DEFERRED = Symbol('deferred');

function makeDevice({ onoff = false, dim = 0 } = {}) {
  const listeners = {};
  const scripts = {};
  const pending = {};

  const h = {
    DEFERRED,
    store: { onoff, dim },
    calls: [],
    setCalls: [],
    logs: [],
    handlers: {},
    failSet: false,
    script(name, ...results) {
      (scripts[name] = scripts[name] || []).push(...results);
    },
    resolve(name, value) {
      pending[name].shift()(value);
    },
    // Calls the listener like Homey core: the value is stored only if the listener resolves.
    async fromHomey(id, value) {
      await listeners[id](value, {});
      h.store[id] = value;
    },
    settle: () => new Promise(setImmediate),
  };

  const command = (name, fallback) => (...args) => {
    h.calls.push([name, ...args]);
    const result = scripts[name] && scripts[name].length ? scripts[name].shift() : fallback;
    if (result === DEFERRED) return new Promise(res => (pending[name] = pending[name] || []).push(res));
    return result instanceof Error ? Promise.reject(result) : Promise.resolve(result);
  };
  const on = (event, fn) => { h.handlers[event] = fn; };

  h.onOff = { setOn: command('setOn'), setOff: command('setOff'), on };
  h.level = {
    moveToLevelWithOnOff: command('moveToLevelWithOnOff'),
    moveToLevel: command('moveToLevel'),
    readAttributes: command('readAttributes', { onLevel: 127, currentLevel: 127 }),
    on,
  };

  h.device = Object.assign(Object.create(HzcDimmerZigBeeDevice.prototype), {
    hasCapability: () => true,
    setCapabilityValue: async (id, value) => {
      if (h.failSet) throw new Error('setCapabilityValue failed');
      h.store[id] = value;
      h.setCalls.push([id, value]);
    },
    registerCapabilityListener: (id, fn) => { listeners[id] = fn; },
    onOffCluster: () => h.onOff,
    levelControlCluster: () => h.level,
    log: (...a) => h.logs.push(['log', ...a]),
    error: (...a) => h.logs.push(['error', ...a]),
  });
  h.device.registerSwitchOnoff();
  h.device.registerDim();

  return h;
}

module.exports = { makeDevice };
