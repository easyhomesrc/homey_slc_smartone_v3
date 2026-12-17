'use strict';

// Minimal stand-in for the `homey` module, enough for homey-zigbeedriver to load.
class SimpleClass {}
class Device extends SimpleClass {}
class Driver extends SimpleClass {}

module.exports = { SimpleClass, Device, Driver };
