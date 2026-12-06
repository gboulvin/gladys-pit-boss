import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateWidgetContent } from '@gladysassistant/integration-sdk';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { normalizeConfig } from '../src/config.js';
import {
  buildDiscoveredDevices,
  createPoller,
  findBlueprintByDevice,
} from '../src/devices/index.js';
import {
  FEATURE,
  TRIGGERS,
  detectEvents,
  grill,
  resetReading,
  resolvePlatformId,
  setPlatformId,
} from '../src/devices/grill.js';
import { SCENE_ACTIONS } from '../src/scenes.js';
import { GRILL_STATUS_WIDGET, WIDGETS } from '../src/widgets.js';
import { fakeGrill, statusFrame, temperaturesFrame } from './helpers.js';

const config = normalizeConfig({ grill_host: '10.0.0.2' });

function setup() {
  setPlatformId('aabbcc001122');
  resetReading();
  return createFakeGladys();
}

const reading = (over = {}) => ({
  isOn: true,
  errors: {
    generic: false,
    high_temp: false,
    fan: false,
    igniter: false,
    auger: false,
    no_pellets: false,
  },
  probe1: null,
  probe1Target: null,
  ...over,
});

test('nothing is published until the grill is identified', async () => {
  setPlatformId(null);
  const gladys = createFakeGladys();
  assert.deepEqual(buildDiscoveredDevices(gladys, config), []);
  assert.equal(grill.deviceExternalId(gladys), null);
  assert.equal(await resolvePlatformId(normalizeConfig()), false);
});

test('Gladys accepts the discovery payload, with the columns it stores NOT NULL', async () => {
  const gladys = setup();
  await gladys.publishDiscoveredDevices(buildDiscoveredDevices(gladys, config));
  const [device] = gladys.fake.discoveredDevices;
  assert.match(device.external_id, /grill:aabbcc001122$/);
  for (const feature of device.features) {
    for (const column of ['name', 'min', 'max', 'read_only', 'has_feedback']) {
      assert.notEqual(feature[column], undefined, `${feature.external_id} lacks ${column}`);
    }
    assert.ok(feature.min <= feature.max);
  }
});

test('the id comes from the grill hardware, not its address', async (t) => {
  setPlatformId(null);
  fakeGrill(t, { 'Sys.GetInfo': { mac: 'AA:BB:CC:00:11:22' } });
  assert.equal(await resolvePlatformId(config), true);
  const gladys = createFakeGladys();
  assert.match(grill.deviceExternalId(gladys), /aabbcc001122$/);
});

test('a poll publishes the states, converted to the configured unit', async (t) => {
  const gladys = setup();
  fakeGrill(t, {
    'PB.GetState': {
      sc_11: statusFrame(),
      sc_12: temperaturesFrame({ grill: 212, setpoint: 225, probe1: 160, fahrenheit: true }),
    },
  });
  await grill.onPoll(gladys, normalizeConfig({ grill_host: '10.0.0.2', unit: 'celsius' }));
  const byKey = Object.fromEntries(
    gladys.fake.states.map((s) => [s.device_feature_external_id.split(':').pop(), s.state]),
  );
  assert.equal(byKey[FEATURE.TEMPERATURE], 100);
  assert.equal(byKey[FEATURE.PROBE_1], 71.1);
  assert.equal(byKey[FEATURE.POWER], 1);
  assert.equal(byKey[FEATURE.ERROR], 0);
  assert.equal(FEATURE.PROBE_2 in byKey, false, 'an unplugged probe publishes nothing');
});

test('events fire on transitions only, never on the first reading', () => {
  assert.deepEqual(detectEvents(null, reading()), []);
  assert.deepEqual(detectEvents(reading(), reading()), []);
  const off = detectEvents(reading(), reading({ isOn: false }));
  assert.deepEqual(off, [{ key: TRIGGERS.STATE_CHANGED, data: { state: 'off' } }]);
  const error = detectEvents(
    reading(),
    reading({ errors: { ...reading().errors, no_pellets: true } }),
  );
  assert.deepEqual(error, [{ key: TRIGGERS.ERROR, data: { error: 'no_pellets' } }]);
  const reached = detectEvents(
    reading({ probe1: 150, probe1Target: 160 }),
    reading({ probe1: 160, probe1Target: 160 }),
  );
  assert.equal(reached[0].key, TRIGGERS.PROBE_TARGET_REACHED);
  assert.deepEqual(
    detectEvents(
      reading({ probe1: 165, probe1Target: 160 }),
      reading({ probe1: 166, probe1Target: 160 }),
    ),
    [],
  );
});

test('a poll fires the scene event of a transition with the device id', async (t) => {
  const gladys = setup();
  let on = true;
  fakeGrill(t, {
    'PB.GetState': () => ({ sc_11: statusFrame({ on }), sc_12: temperaturesFrame() }),
  });
  await grill.onPoll(gladys, config);
  assert.equal(gladys.fake.sceneEvents.length, 0);
  on = false;
  await grill.onPoll(gladys, config);
  assert.equal(gladys.fake.sceneEvents.length, 1);
  assert.equal(gladys.fake.sceneEvents[0].key, TRIGGERS.STATE_CHANGED);
  assert.equal(gladys.fake.sceneEvents[0].data.device, grill.deviceExternalId(gladys));
});

test('the poller applies the refresh interval of the config', async (t) => {
  const gladys = setup();
  fakeGrill(t, { 'PB.GetState': { sc_11: statusFrame(), sc_12: temperaturesFrame() } });
  const poll = createPoller();
  const device = { external_id: grill.deviceExternalId(gladys) };
  const slow = normalizeConfig({ grill_host: '10.0.0.2', poll_frequency: 600 });
  assert.equal(await poll(gladys, device, slow), true);
  assert.equal(await poll(gladys, device, slow), false);
  assert.equal(findBlueprintByDevice(gladys, device), grill);
});

test('setting the setpoint snaps it and sends it in the grill unit', async (t) => {
  const gladys = setup();
  const calls = fakeGrill(t, {
    'PB.GetState': { sc_11: statusFrame(), sc_12: temperaturesFrame({ fahrenheit: true }) },
    'PB.SendMCUCommand': {},
  });
  const feature = {
    external_id: gladys.externalIds('grill', 'aabbcc001122').feature(FEATURE.SETPOINT),
  };
  await grill.onSetValue(gladys, { feature, value: 227, config });
  assert.deepEqual(calls.at(-1).params, { command: 'FE0501020205FF' });
  // 120 is below the board range: clamped to 130.
  await grill.onSetValue(gladys, { feature, value: 120, config });
  assert.deepEqual(calls.at(-1).params, { command: 'FE0501010300FF' });
});

test('ignition is refused unless the user allowed it, shutdown never is', async (t) => {
  const gladys = setup();
  const calls = fakeGrill(t, { 'PB.SendMCUCommand': {} });
  const power = { external_id: gladys.externalIds('grill', 'aabbcc001122').feature(FEATURE.POWER) };
  await assert.rejects(grill.onSetValue(gladys, { feature: power, value: 1, config }), /disabled/);
  assert.equal(calls.length, 0, 'nothing reached the grill');
  await grill.onSetValue(gladys, {
    feature: power,
    value: 1,
    config: normalizeConfig({ grill_host: '10.0.0.2', allow_ignition: true }),
  });
  assert.equal(calls.at(-1).params.command, 'FE0101FF');
  await grill.onSetValue(gladys, { feature: power, value: 0, config });
  assert.equal(calls.at(-1).params.command, 'FE0102FF');
});

test('read-only features refuse commands', async () => {
  const gladys = setup();
  const feature = { external_id: gladys.externalIds('grill', 'x').feature(FEATURE.PROBE_1) };
  await assert.rejects(grill.onSetValue(gladys, { feature, value: 1, config }), /read-only/);
});

test('the test_connection action answers in four languages', async (t) => {
  const gladys = setup();
  fakeGrill(t, {
    'PB.GetState': { sc_11: statusFrame(), sc_12: temperaturesFrame({ grill: 200 }) },
  });
  const message = await grill.actions.test_connection(gladys, { config });
  for (const lang of ['en', 'fr', 'de', 'es']) {
    assert.match(message[lang], /200/);
  }
});

test('scene actions drive the grill and return their outputs', async (t) => {
  const gladys = setup();
  const calls = fakeGrill(t, {
    'PB.GetState': { sc_11: statusFrame(), sc_12: temperaturesFrame({ grill: 205 }) },
    'PB.SendMCUCommand': {},
  });
  assert.deepEqual(
    await SCENE_ACTIONS.set_grill_temperature(gladys, { fields: { temperature: 250 }, config }),
    { temperature: 250 },
  );
  assert.deepEqual(await SCENE_ACTIONS.turn_grill_off(gladys, { fields: {}, config }), {
    sent: true,
  });
  assert.equal(calls.at(-1).params.command, 'FE0102FF');
  await assert.rejects(SCENE_ACTIONS.turn_grill_on(gladys, { fields: {}, config }), /disabled/);
  assert.deepEqual(await SCENE_ACTIONS.refresh_grill(gladys, { fields: {}, config }), {
    temperature: 205,
  });
});

test('the widget content is valid and its live tiles reference published features', async (t) => {
  const gladys = setup();
  fakeGrill(t, { 'PB.GetState': { sc_11: statusFrame(), sc_12: temperaturesFrame() } });
  await grill.onPoll(gladys, config);
  const widget = WIDGETS[GRILL_STATUS_WIDGET];
  const content = await widget.get(gladys, {
    settings: {},
    language: 'en',
    units: 'metric',
    config,
  });
  assert.deepEqual(validateWidgetContent(content), []);
  const published = new Set(
    buildDiscoveredDevices(gladys, config).flatMap((d) => d.features.map((f) => f.external_id)),
  );
  const tiles = content.components.filter((c) => c.device_feature);
  assert.ok(tiles.length > 0);
  for (const tile of tiles) {
    assert.ok(published.has(tile.device_feature));
  }
});

test('the widget asks for the address while the grill is unknown, and its button works', async (t) => {
  const gladys = setup();
  const widget = WIDGETS[GRILL_STATUS_WIDGET];
  setPlatformId(null);
  const empty = await widget.get(gladys, { settings: {}, config });
  assert.deepEqual(validateWidgetContent(empty), []);
  setPlatformId('aabbcc001122');
  const calls = fakeGrill(t, { 'PB.SendMCUCommand': {} });
  const message = await widget.action(gladys, { actionKey: 'turn_off', params: {}, config });
  assert.ok(message.en.length <= 200);
  assert.equal(calls[0].params.command, 'FE0102FF');
  await assert.rejects(widget.action(gladys, { actionKey: 'nope', params: {}, config }), /Unknown/);
});
