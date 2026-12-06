// -----------------------------------------------------------------------------
// Integration configuration, filled in by the user from the `config_schema` of
// `gladys-assistant-integration.json`. This module provides the defaults and
// normalizes the received object, so the rest of the code never meets
// `undefined`.
// -----------------------------------------------------------------------------

// Defaults: they MUST stay consistent with the `default` values declared in the
// `config_schema` of the manifest.
export const DEFAULT_CONFIG = {
  grill_host: '',
  // Unit of the values published to Gladys. Readings are converted when the
  // grill panel works in the other one.
  unit: 'fahrenheit', // 'celsius' | 'fahrenheit'
  // Remote ignition starts a fire in an appliance nobody may be watching:
  // off unless the user opts in.
  allow_ignition: false,
  // Seconds between two reads. Gladys polls at most once a minute: slower
  // intervals are applied by skipping polls (see createPoller).
  poll_frequency: 60,
};

/**
 * Merge the user config with the defaults.
 * @param {Record<string, unknown>} raw config returned by the SDK
 */
export function normalizeConfig(raw = {}) {
  return {
    ...DEFAULT_CONFIG,
    ...raw,
    grill_host: String(raw.grill_host ?? DEFAULT_CONFIG.grill_host).trim(),
    unit: raw.unit === 'celsius' ? 'celsius' : 'fahrenheit',
    // A form may send the strings "true"/"false".
    allow_ignition: raw.allow_ignition === true || raw.allow_ignition === 'true',
    poll_frequency: Number(raw.poll_frequency ?? DEFAULT_CONFIG.poll_frequency),
  };
}
