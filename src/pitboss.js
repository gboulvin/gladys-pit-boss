// -----------------------------------------------------------------------------
// Pit Boss driver: local JSON-RPC over HTTP (Mongoose OS firmware).
//
// WiFi Pit Boss grills (Dansons firmware) serve `POST http://<ip>/rpc` when
// `http.enable` is set on the grill. The protocol is the one the Home Assistant
// integration's library (pytboss) uses. A status read (`PB.GetState`) answers
// two hexadecimal frames from the control board: `sc_11` (FE0B, flags) and
// `sc_12` (FE0C, temperatures); a command (`PB.SendMCUCommand`) is a hex string
// sent to the board. Frame offsets below are those of the "PBL" board family
// (most recent WiFi grills). Password-protected grills and the ESP-IDF 16.x
// firmware (no HTTP server) are not supported.
// -----------------------------------------------------------------------------

const RPC_TIMEOUT_MS = 8000;

// A temperature the board reports with this value has no probe plugged in.
const NO_PROBE = 960;

export class PitBossError extends Error {}

/**
 * Normalize the host typed by the user: no scheme, no path, optional port.
 * @param {string} raw
 */
export function normalizeHost(raw) {
  const host = String(raw ?? '')
    .trim()
    .replace(/^https?:\/\//i, '')
    .replace(/\/.*$/, '');
  if (!/^[A-Za-z0-9._-]+(:\d{1,5})?$/.test(host)) {
    throw new PitBossError('Invalid grill address');
  }
  return host;
}

let requestId = 0;

/**
 * Call one RPC method of the grill and resolve its `result`.
 * @param {string} host grill address, `ip` or `ip:port`
 * @param {string} method e.g. `PB.GetState`
 * @param {Record<string, unknown>} [params]
 */
export async function rpc(host, method, params = {}) {
  requestId += 1;
  let response;
  try {
    response = await fetch(`http://${normalizeHost(host)}/rpc`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ id: requestId, method, params }),
      signal: AbortSignal.timeout(RPC_TIMEOUT_MS),
    });
  } catch (err) {
    if (err instanceof PitBossError) {
      throw err;
    }
    throw new PitBossError(`Grill unreachable (${err.message})`);
  }
  if (!response.ok) {
    throw new PitBossError(`The grill answered HTTP ${response.status}`);
  }
  let payload;
  try {
    // Mongoose does not always set the content type: parse the text ourselves.
    payload = JSON.parse(await response.text());
  } catch {
    throw new PitBossError('The grill answered something that is not JSON');
  }
  if (payload?.error) {
    throw new PitBossError(`${method}: ${payload.error.message ?? payload.error.code}`);
  }
  return payload?.result ?? {};
}

const toBytes = (hex) => (hex.match(/../g) ?? []).map((pair) => Number.parseInt(pair, 16));

// Temperatures are three bytes: hundreds, tens, ones.
function temperatureAt(bytes, index) {
  const value = bytes[index] * 100 + bytes[index + 1] * 10 + bytes[index + 2];
  return Number.isNaN(value) || value === NO_PROBE ? null : value;
}

/**
 * Parse the FE0C frame (temperatures), or null when it is not one.
 * @param {string} hex
 */
export function parseTemperatures(hex) {
  if (typeof hex !== 'string' || !hex.toUpperCase().startsWith('FE0C')) {
    return null;
  }
  const bytes = toBytes(hex);
  if (bytes.length < 27) {
    return null;
  }
  return {
    probe1Target: temperatureAt(bytes, 2),
    probe1: temperatureAt(bytes, 5),
    probe2: temperatureAt(bytes, 8),
    grillSetpoint: temperatureAt(bytes, 20),
    grillTemperature: temperatureAt(bytes, 23),
    isFahrenheit: bytes[26] === 1,
  };
}

/**
 * Parse the FE0B frame (flags), or null when it is not one.
 * @param {string} hex
 */
export function parseStatus(hex) {
  if (typeof hex !== 'string' || !hex.toUpperCase().startsWith('FE0B')) {
    return null;
  }
  const bytes = toBytes(hex);
  if (bytes.length < 39) {
    return null;
  }
  const flag = (index) => bytes[index] === 1;
  return {
    isOn: flag(24),
    errors: {
      generic: flag(25) || flag(26) || flag(27) || flag(33),
      high_temp: flag(28),
      fan: flag(29),
      igniter: flag(30),
      auger: flag(31),
      no_pellets: flag(32),
    },
    fanOn: flag(34),
    igniterOn: flag(35),
    augerOn: flag(36),
  };
}

/**
 * Read the grill: both frames merged, `null` when a frame is missing (the
 * firmware blanks them for a moment after a command).
 * @param {string} host
 */
export async function readGrill(host) {
  const result = await rpc(host, 'PB.GetState');
  const status = parseStatus(result.sc_11);
  const temperatures = parseTemperatures(result.sc_12);
  if (!status || !temperatures) {
    throw new PitBossError('The grill sent an incomplete state, retry in a moment');
  }
  return { ...status, ...temperatures };
}

/**
 * Identify the grill: the MAC address (or id) reported by the Mongoose OS
 * `Sys.GetInfo` call, stable for the hardware whatever its IP address.
 * @param {string} host
 */
export async function readGrillId(host) {
  const info = await rpc(host, 'Sys.GetInfo');
  const raw = String(info.mac ?? info.id ?? '');
  const id = raw.toLowerCase().replace(/[^a-z0-9]/g, '');
  if (!id) {
    throw new PitBossError('The grill did not report an identifier');
  }
  return id;
}

const hex2 = (n) => n.toString(16).padStart(2, '0');

/**
 * Hex command setting the grill setpoint (digits hundreds/tens/ones).
 * @param {number} temperature in the grill's own unit
 */
export function setpointCommand(temperature) {
  const t = Math.round(temperature);
  return `FE0501${hex2(Math.floor(t / 100))}${hex2(Math.floor((t % 100) / 10))}${hex2(t % 10)}FF`.toUpperCase();
}

export const COMMANDS = { TURN_ON: 'FE0101FF', TURN_OFF: 'FE0102FF' };

/**
 * Send a hex command to the control board.
 * @param {string} host
 * @param {string} command
 */
export async function sendCommand(host, command) {
  await rpc(host, 'PB.SendMCUCommand', { command });
}

/** Convert a temperature between units (one decimal). */
export function convertTemperature(value, fromFahrenheit, toFahrenheit) {
  if (value === null || fromFahrenheit === toFahrenheit) {
    return value;
  }
  const converted = toFahrenheit ? (value * 9) / 5 + 32 : ((value - 32) * 5) / 9;
  return Math.round(converted * 10) / 10;
}
