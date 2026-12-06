// -----------------------------------------------------------------------------
// Device type: PIT BOSS GRILL (pellet smoker), reached on the local network.
//
// One grill = one Gladys device: chamber temperature, setpoint (command),
// meat probes, power (command) and two alert flags. The device external id is
// built from the hardware identifier the grill reports (`Sys.GetInfo`), never
// from its IP address: it stays the same when the router hands out a new one.
// -----------------------------------------------------------------------------

import {
  createLogger,
  DEVICE_FEATURE_CATEGORIES,
  DEVICE_FEATURE_TYPES,
  DEVICE_FEATURE_UNITS,
  DEVICE_POLL_FREQUENCIES,
} from '@gladysassistant/integration-sdk';
import {
  COMMANDS,
  convertTemperature,
  normalizeHost,
  readGrill,
  readGrillId,
  sendCommand,
  setpointCommand,
} from '../pitboss.js';

const DEVICE_TYPE = 'grill';
const logger = createLogger({ name: DEVICE_TYPE });

// Scene trigger keys, as declared in the manifest. Keys are forever.
export const TRIGGERS = {
  STATE_CHANGED: 'grill_state_changed',
  ERROR: 'grill_error',
  PROBE_TARGET_REACHED: 'probe_target_reached',
};

// Feature keys, kept in one place so discovery, polling and commands agree.
export const FEATURE = {
  TEMPERATURE: 'temperature',
  SETPOINT: 'setpoint',
  PROBE_1: 'probe-1',
  PROBE_2: 'probe-2',
  POWER: 'power',
  NO_PELLETS: 'no-pellets',
  ERROR: 'error',
};

// Setpoint range accepted by the control boards, per unit. The board ignores
// anything outside its own list: the value is snapped to a 5 degree step.
const SETPOINT_RANGE = {
  fahrenheit: { min: 130, max: 500 },
  celsius: { min: 55, max: 260 },
};
const SETPOINT_STEP = 5;

// Hardware identifier of the grill, learnt from the grill itself.
let platformId = null;

// Last reading, for the widget and for edge detection between two polls.
let lastReading = null;

export function setPlatformId(id) {
  platformId = id;
}

export function getLastReading() {
  return lastReading;
}

export function resetReading() {
  lastReading = null;
}

/**
 * Learn the grill identifier. Resolves `false` (and keeps the previous id)
 * when the grill is not configured or unreachable.
 */
export async function resolvePlatformId(config) {
  if (!config.grill_host) {
    return false;
  }
  try {
    platformId = await readGrillId(config.grill_host);
    return true;
  } catch (err) {
    logger.warn(`Cannot identify the grill: ${err.message}`);
    return false;
  }
}

const isFahrenheitUnit = (config) => config.unit !== 'celsius';

/**
 * Compare two readings and list the scene events to fire. Pure: the first
 * reading (no previous one) fires nothing, so a restart is not an event.
 */
export function detectEvents(previous, next) {
  if (!previous) {
    return [];
  }
  const events = [];
  if (previous.isOn !== next.isOn) {
    events.push({ key: TRIGGERS.STATE_CHANGED, data: { state: next.isOn ? 'on' : 'off' } });
  }
  for (const [error, active] of Object.entries(next.errors)) {
    if (active && !previous.errors[error]) {
      events.push({ key: TRIGGERS.ERROR, data: { error } });
    }
  }
  const reached = (reading) =>
    reading.probe1 !== null &&
    reading.probe1Target !== null &&
    reading.probe1Target > 0 &&
    reading.probe1 >= reading.probe1Target;
  if (reached(next) && !reached(previous)) {
    events.push({
      key: TRIGGERS.PROBE_TARGET_REACHED,
      data: { temperature: next.probe1, target: next.probe1Target },
    });
  }
  return events;
}

export const grill = {
  key: DEVICE_TYPE,

  // Scene triggers this device fires (checked against the manifest by the tests).
  sceneTriggers: Object.values(TRIGGERS),

  // `null` until the grill has been identified: nothing is published before.
  deviceExternalId(gladys) {
    return platformId ? gladys.externalIds(DEVICE_TYPE, platformId).device : null;
  },

  isAvailable() {
    return platformId !== null;
  },

  featureExternalId(gladys, featureKey) {
    return platformId ? gladys.externalIds(DEVICE_TYPE, platformId).feature(featureKey) : null;
  },

  buildDevice(gladys, config) {
    const ids = gladys.externalIds(DEVICE_TYPE, platformId);
    const fahrenheit = isFahrenheitUnit(config);
    const unit = fahrenheit ? DEVICE_FEATURE_UNITS.FAHRENHEIT : DEVICE_FEATURE_UNITS.CELSIUS;
    const range = fahrenheit ? SETPOINT_RANGE.fahrenheit : SETPOINT_RANGE.celsius;
    const sensor = (key, name, max) => ({
      name,
      external_id: ids.feature(key),
      category: DEVICE_FEATURE_CATEGORIES.TEMPERATURE_SENSOR,
      type: DEVICE_FEATURE_TYPES.SENSOR.DECIMAL,
      unit,
      min: 0,
      max,
      read_only: true,
      has_feedback: false,
      keep_history: true,
    });
    const flag = (key, name) => ({
      name,
      external_id: ids.feature(key),
      category: DEVICE_FEATURE_CATEGORIES.INPUT,
      type: DEVICE_FEATURE_TYPES.INPUT.BINARY,
      min: 0,
      max: 1,
      read_only: true,
      has_feedback: false,
      keep_history: true,
    });
    const maxTemperature = fahrenheit ? 700 : 370;
    return {
      name: 'Pit Boss grill',
      external_id: ids.device,
      // The poll dispatcher applies the user's own interval (createPoller).
      should_poll: true,
      poll_frequency: DEVICE_POLL_FREQUENCIES.EVERY_MINUTES,
      features: [
        sensor(FEATURE.TEMPERATURE, 'Grill temperature', maxTemperature),
        {
          name: 'Setpoint',
          external_id: ids.feature(FEATURE.SETPOINT),
          category: DEVICE_FEATURE_CATEGORIES.THERMOSTAT,
          type: DEVICE_FEATURE_TYPES.THERMOSTAT.TARGET_TEMPERATURE,
          unit,
          min: range.min,
          max: range.max,
          read_only: false,
          has_feedback: true,
          keep_history: true,
        },
        sensor(FEATURE.PROBE_1, 'Meat probe 1', maxTemperature),
        sensor(FEATURE.PROBE_2, 'Meat probe 2', maxTemperature),
        {
          name: 'Power',
          external_id: ids.feature(FEATURE.POWER),
          category: DEVICE_FEATURE_CATEGORIES.SWITCH,
          type: DEVICE_FEATURE_TYPES.SWITCH.BINARY,
          min: 0,
          max: 1,
          read_only: false,
          has_feedback: true,
          keep_history: true,
        },
        flag(FEATURE.NO_PELLETS, 'Out of pellets'),
        flag(FEATURE.ERROR, 'Error'),
      ],
    };
  },

  // Manifest action: the button of the Configuration screen.
  actions: {
    async test_connection(gladys, { config }) {
      logger.info('Action test_connection');
      const reading = await readGrill(normalizeHost(config.grill_host));
      const fahrenheit = isFahrenheitUnit(config);
      const temperature = convertTemperature(
        reading.grillTemperature,
        reading.isFahrenheit,
        fahrenheit,
      );
      const symbol = fahrenheit ? '°F' : '°C';
      return {
        en: `Grill reached: ${temperature}${symbol}, ${reading.isOn ? 'on' : 'off'}.`,
        fr: `Grill joint : ${temperature}${symbol}, ${reading.isOn ? 'allumé' : 'éteint'}.`,
        de: `Grill erreicht: ${temperature}${symbol}, ${reading.isOn ? 'an' : 'aus'}.`,
        es: `Parrilla alcanzada: ${temperature}${symbol}, ${reading.isOn ? 'encendida' : 'apagada'}.`,
      };
    },
  },

  /**
   * Read the grill, publish its states and fire the scene events.
   */
  async onPoll(gladys, config) {
    const reading = await readGrill(config.grill_host);
    const events = detectEvents(lastReading, reading);
    lastReading = reading;

    const fahrenheit = isFahrenheitUnit(config);
    const convert = (value) => convertTemperature(value, reading.isFahrenheit, fahrenheit);
    const device = this.deviceExternalId(gladys);
    const states = [
      [FEATURE.TEMPERATURE, convert(reading.grillTemperature)],
      [FEATURE.SETPOINT, convert(reading.grillSetpoint)],
      [FEATURE.PROBE_1, convert(reading.probe1)],
      [FEATURE.PROBE_2, convert(reading.probe2)],
      [FEATURE.POWER, reading.isOn ? 1 : 0],
      [FEATURE.NO_PELLETS, reading.errors.no_pellets ? 1 : 0],
      [FEATURE.ERROR, Object.values(reading.errors).some(Boolean) ? 1 : 0],
    ]
      // A disconnected probe has no value: publish nothing rather than a zero.
      .filter(([, state]) => state !== null)
      .map(([key, state]) => ({
        device_feature_external_id: this.featureExternalId(gladys, key),
        state,
      }));
    await gladys.publishStates(states);

    // One event per transition, never one per poll.
    for (const { key, data } of events) {
      await gladys.publishSceneEvent(key, { device, ...data });
    }
  },

  async onSetValue(gladys, { feature, value, config }) {
    const key = feature.external_id.split(':').pop();
    if (key === FEATURE.SETPOINT) {
      await grill.setSetpoint(config, Number(value));
    } else if (key === FEATURE.POWER) {
      await (Number(value) === 1 ? grill.turnOn(config) : grill.turnOff(config));
    } else {
      throw new Error(`The feature ${key} is read-only`);
    }
  },

  /** Last grill temperature, in the configured unit (null before any read). */
  lastTemperature(config) {
    return lastReading
      ? convertTemperature(
          lastReading.grillTemperature,
          lastReading.isFahrenheit,
          isFahrenheitUnit(config),
        )
      : null;
  },

  /** Set the setpoint, `temperature` being in the configured unit. */
  async setSetpoint(config, temperature) {
    if (!Number.isFinite(temperature)) {
      throw new Error('Invalid temperature');
    }
    const fahrenheit = isFahrenheitUnit(config);
    const range = fahrenheit ? SETPOINT_RANGE.fahrenheit : SETPOINT_RANGE.celsius;
    const snapped = Math.round(temperature / SETPOINT_STEP) * SETPOINT_STEP;
    const clamped = Math.min(range.max, Math.max(range.min, snapped));
    // The command takes the grill's own unit, which the panel decides.
    const reading = await readGrill(config.grill_host);
    const target = Math.round(convertTemperature(clamped, fahrenheit, reading.isFahrenheit));
    logger.info(`Setpoint -> ${target}`);
    await sendCommand(config.grill_host, setpointCommand(target));
    return clamped;
  },

  async turnOff(config) {
    logger.info('Power -> off');
    await sendCommand(config.grill_host, COMMANDS.TURN_OFF);
  },

  /** Ignition: refused unless the user opted in (`allow_ignition`). */
  async turnOn(config) {
    if (!config.allow_ignition) {
      throw new Error('Remote ignition is disabled in the integration configuration');
    }
    logger.info('Power -> on (ignition)');
    await sendCommand(config.grill_host, COMMANDS.TURN_ON);
  },
};
