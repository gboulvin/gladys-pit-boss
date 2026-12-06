import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  PitBossError,
  convertTemperature,
  normalizeHost,
  parseStatus,
  parseTemperatures,
  readGrill,
  readGrillId,
  rpc,
  sendCommand,
  setpointCommand,
} from '../src/pitboss.js';
import { fakeGrill, statusFrame, temperaturesFrame } from './helpers.js';

test('parseTemperatures reads the digits and maps 960 to "no probe"', () => {
  const parsed = parseTemperatures(temperaturesFrame({ grill: 250, setpoint: 275, probe1: 130 }));
  assert.equal(parsed.grillTemperature, 250);
  assert.equal(parsed.grillSetpoint, 275);
  assert.equal(parsed.probe1, 130);
  assert.equal(parsed.probe2, null);
  assert.equal(parsed.isFahrenheit, true);
});

test('parseStatus reads the power and the error flags', () => {
  const parsed = parseStatus(statusFrame({ on: true, noPellets: true }));
  assert.equal(parsed.isOn, true);
  assert.equal(parsed.errors.no_pellets, true);
  assert.equal(parsed.errors.fan, false);
});

test('parsers refuse foreign or truncated frames', () => {
  assert.equal(parseTemperatures('FE0B00'), null);
  assert.equal(parseStatus('FE0C00'), null);
  assert.equal(parseStatus(undefined), null);
  assert.equal(parseTemperatures('FE0C0102'), null);
});

test('setpointCommand spells the temperature digit by digit', () => {
  assert.equal(setpointCommand(225), 'FE0501020205FF');
  assert.equal(setpointCommand(90), 'FE0501000900FF');
});

test('convertTemperature converts between units and keeps null', () => {
  assert.equal(convertTemperature(212, true, false), 100);
  assert.equal(convertTemperature(100, false, true), 212);
  assert.equal(convertTemperature(225, true, true), 225);
  assert.equal(convertTemperature(null, true, false), null);
});

test('normalizeHost strips the scheme and refuses odd characters', () => {
  assert.equal(normalizeHost('http://192.168.1.5/rpc'), '192.168.1.5');
  assert.equal(normalizeHost('grill.local:8080'), 'grill.local:8080');
  assert.throws(() => normalizeHost(''), PitBossError);
  assert.throws(() => normalizeHost('a b'), PitBossError);
});

test('readGrill merges both frames of PB.GetState', async (t) => {
  const calls = fakeGrill(t, {
    'PB.GetState': { sc_11: statusFrame(), sc_12: temperaturesFrame({ grill: 300 }) },
  });
  const reading = await readGrill('10.0.0.2');
  assert.equal(reading.grillTemperature, 300);
  assert.equal(reading.isOn, true);
  assert.equal(calls[0].url, 'http://10.0.0.2/rpc');
});

test('readGrill fails on the blank frames the firmware sends after a command', async (t) => {
  fakeGrill(t, { 'PB.GetState': { sc_11: '', sc_12: '' } });
  await assert.rejects(readGrill('10.0.0.2'), /incomplete/);
});

test('readGrillId normalizes the MAC address', async (t) => {
  fakeGrill(t, { 'Sys.GetInfo': { mac: 'AA:BB:CC:00:11:22' } });
  assert.equal(await readGrillId('10.0.0.2'), 'aabbcc001122');
});

test('sendCommand posts PB.SendMCUCommand', async (t) => {
  const calls = fakeGrill(t, { 'PB.SendMCUCommand': {} });
  await sendCommand('10.0.0.2', 'FE0102FF');
  assert.deepEqual(calls[0].params, { command: 'FE0102FF' });
});

test('RPC errors and network failures become PitBossError', async (t) => {
  fakeGrill(t, {});
  await assert.rejects(rpc('10.0.0.2', 'Nope'), /no such method/);
  t.mock.method(globalThis, 'fetch', async () => {
    throw new Error('ECONNREFUSED');
  });
  await assert.rejects(rpc('10.0.0.2', 'PB.GetState'), /unreachable/);
});
