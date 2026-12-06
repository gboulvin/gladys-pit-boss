import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalizeConfig, DEFAULT_CONFIG } from '../src/config.js';

test('normalizeConfig returns the defaults when called with no argument', () => {
  assert.deepEqual(normalizeConfig(), DEFAULT_CONFIG);
});

test('normalizeConfig keeps user values and trims the address', () => {
  const config = normalizeConfig({ grill_host: ' 192.168.1.50 ', unit: 'celsius' });
  assert.equal(config.grill_host, '192.168.1.50');
  assert.equal(config.unit, 'celsius');
});

test('an unknown unit falls back to fahrenheit', () => {
  assert.equal(normalizeConfig({ unit: 'kelvin' }).unit, 'fahrenheit');
});

test('remote ignition is off by default and only an explicit true enables it', () => {
  assert.equal(normalizeConfig().allow_ignition, false);
  assert.equal(normalizeConfig({ allow_ignition: true }).allow_ignition, true);
  assert.equal(normalizeConfig({ allow_ignition: 'true' }).allow_ignition, true);
  assert.equal(normalizeConfig({ allow_ignition: 'false' }).allow_ignition, false);
});

test('normalizeConfig coerces the refresh interval coming from a form', () => {
  assert.equal(normalizeConfig({ poll_frequency: '600' }).poll_frequency, 600);
});
