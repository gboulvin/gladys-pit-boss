// Shared fixtures: frames of a PBL-board grill and a fake `fetch` standing in
// for the grill's HTTP RPC. Tests never touch the network.

const digits = (t) => [Math.floor(t / 100), Math.floor((t % 100) / 10), t % 10];
const hex = (bytes) =>
  bytes
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
    .toUpperCase();

/** FE0C frame: temperatures. 960 = probe not plugged. */
export function temperaturesFrame({
  target = 0,
  probe1 = 960,
  probe2 = 960,
  setpoint = 225,
  grill = 180,
  fahrenheit = true,
} = {}) {
  const bytes = new Array(27).fill(0);
  bytes[0] = 0xfe;
  bytes[1] = 0x0c;
  [target, probe1, probe2].forEach((t, i) => bytes.splice(2 + i * 3, 3, ...digits(t)));
  bytes.splice(20, 3, ...digits(setpoint));
  bytes.splice(23, 3, ...digits(grill));
  bytes[26] = fahrenheit ? 1 : 0;
  return hex(bytes);
}

/** FE0B frame: flags. */
export function statusFrame({ on = true, noPellets = false, fan = false } = {}) {
  const bytes = new Array(44).fill(0);
  bytes[0] = 0xfe;
  bytes[1] = 0x0b;
  bytes[24] = on ? 1 : 0;
  bytes[29] = fan ? 1 : 0;
  bytes[32] = noPellets ? 1 : 0;
  return hex(bytes);
}

/**
 * Replace `globalThis.fetch` with a fake grill. `handlers` maps a RPC method
 * to its result (or a function of the params). Returns the list of calls.
 */
export function fakeGrill(t, handlers) {
  const calls = [];
  t.mock.method(globalThis, 'fetch', async (url, init) => {
    const { method, params } = JSON.parse(init.body);
    calls.push({ url, method, params });
    const handler = handlers[method];
    if (handler === undefined) {
      return new Response(JSON.stringify({ error: { code: 404, message: 'no such method' } }));
    }
    const result = typeof handler === 'function' ? handler(params) : handler;
    return new Response(JSON.stringify({ id: 1, result }));
  });
  return calls;
}
