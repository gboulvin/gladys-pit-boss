// -----------------------------------------------------------------------------
// Scene actions (SDK v0.14+, Gladys 5.1+): operations a scene author places in
// a scene. Each one is declared in the manifest `scene_actions` field and
// handled here, keyed by that same `key`; index.js registers every entry with
// `gladys.onSceneAction(key, ...)`.
//
// Scene TRIGGERS go the other way ("this happened"): the grill device fires
// them from its poll, see src/devices/grill.js.
//
// Rules: `fields` arrive resolved and validated by the core; resolve an object
// of the declared scalar `outputs`; throwing fails this action only; never fire
// a scene event as a consequence of a received action (a scene bound to it
// would loop).
// -----------------------------------------------------------------------------

import { createLogger } from '@gladysassistant/integration-sdk';
import { grill } from './devices/grill.js';

const logger = createLogger({ name: 'scenes' });

export const SCENE_ACTIONS = {
  async set_grill_temperature(gladys, { fields, config }) {
    logger.info(`Scene action set_grill_temperature <- ${fields.temperature}`);
    const temperature = await grill.setSetpoint(config, Number(fields.temperature));
    return { temperature };
  },

  async turn_grill_off(gladys, { config }) {
    logger.info('Scene action turn_grill_off');
    await grill.turnOff(config);
    return { sent: true };
  },

  // Refused (the action fails) unless the user enabled remote ignition.
  async turn_grill_on(gladys, { config }) {
    logger.info('Scene action turn_grill_on');
    await grill.turnOn(config);
    return { sent: true };
  },

  async refresh_grill(gladys, { config }) {
    logger.info('Scene action refresh_grill');
    await grill.onPoll(gladys, config);
    return { temperature: grill.lastTemperature(config) };
  },
};
