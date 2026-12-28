'use strict';

const test = require('node:test');
const assert = require('node:assert');

const installed = (() => {
  try {
    ['ping', 'form-data', 'fs-extra'].forEach((name) => require.resolve(name));
    return true;
  } catch {
    return false;
  }
})();
const skip = !installed && 'dependencies not installed (run npm ci)';

const hap = {
  Service: { MotionSensor: 'motion', OccupancySensor: 'occupancy' },
  Characteristic: { MotionDetected: 'motion', OccupancyDetected: 'occupancy' },
};

const user = (name, config) => {
  const characteristic = { value: 0, updateValue: (value) => (characteristic.value = value) };
  return {
    displayName: name,
    characteristic,
    context: { config: { type: 'presence', subtype: 'occupancy', onDelay: 0, offDelay: 0, threshold: 0, ...config } },
    getService: () => ({ getCharacteristic: () => characteristic }),
  };
};

const createHandler = (accessories, fritzbox) => {
  const { constructor: Handler } = require('../src/accessories/presence/presence.handler');
  const handler = new Handler();
  Object.assign(handler, { api: { hap }, accessories, fritzbox, polling: { timer: 1e6 }, configured: true });
  return handler;
};

// one check now and one after the waiting time
const pollTwice = async (handler) => {
  const realSetTimeout = global.setTimeout;
  const realNow = Date.now;
  global.setTimeout = () => {};
  try {
    await handler.poll();
    Date.now = () => realNow() + 2000;
    await handler.poll();
  } finally {
    Date.now = realNow;
    global.setTimeout = realSetTimeout;
  }
};

test('presence: a device that is not in the host list is looked up by its address', { skip }, async () => {
  const byMac = user('By MAC', { address: 'AA:BB:CC:DD:EE:01' });
  const byIp = user('By IP', { address: '192.168.178.21' });
  const broken = user('Broken', { address: 'AA:BB:CC:DD:EE:99' });

  const handler = createHandler([broken, byMac, byIp], {
    getAllHostsV2: async () => [{ mac: '11:11:11:11:11:11', ip: '192.168.178.2', active: true }],
    exec: async (service, action, input) => {
      if (input.NewMACAddress === 'AA:BB:CC:DD:EE:99') throw new Error('timeout');
      // like the FRITZ!Box: the address that was asked for is not part of the answer
      return action === 'GetSpecificHostEntry'
        ? { NewIPAddress: '192.168.178.20', NewActive: '1', NewHostName: 'a' }
        : { NewMACAddress: 'AA:BB:CC:DD:EE:02', NewActive: '1', NewHostName: 'b' };
    },
  });

  await pollTwice(handler);
  assert.strictEqual(byMac.characteristic.value, 1, 'found by MAC address');
  assert.strictEqual(byIp.characteristic.value, 1, 'found by IP address');
  assert.strictEqual(broken.characteristic.value, 0, 'an error only concerns this user');
});

test('presence: a device that only answers a ping stays detected', { skip }, async () => {
  const ping = require('ping');
  const realProbe = ping.promise.probe;
  let alive = true;
  const probed = [];
  ping.promise.probe = async (address) => {
    probed.push(address);
    return { alive };
  };

  try {
    const phone = user('Phone', { address: 'AA:BB:CC:DD:EE:01', ping: true, threshold: 15 });
    const handler = createHandler([phone], {
      getAllHostsV2: async () => [{ mac: 'AA:BB:CC:DD:EE:01', ip: '192.168.178.20', active: false }],
    });

    for (let i = 0; i < 3; i++) {
      await pollTwice(handler);
      assert.strictEqual(phone.characteristic.value, 1, `check ${i}: answers the ping`);
    }

    alive = false;
    await pollTwice(handler);
    assert.strictEqual(phone.characteristic.value, 1, 'within the threshold');

    phone.context.lastSeen -= 16 * 60 * 1000;
    await pollTwice(handler);
    assert.strictEqual(phone.characteristic.value, 0, 'after the threshold');
    assert.deepStrictEqual([...new Set(probed)], ['192.168.178.20']);
  } finally {
    ping.promise.probe = realProbe;
  }
});

test('presence: an empty list of the FRITZ!Box does not make everybody leave', { skip }, async () => {
  const phone = user('Phone', { address: 'AA:BB:CC:DD:EE:01' });
  const anyone = user('Anyone', {});
  let hosts = [{ mac: 'AA:BB:CC:DD:EE:01', ip: '192.168.178.20', active: true }];
  const handler = createHandler([phone, anyone], { getAllHostsV2: async () => [...hosts] });
  const states = () => [phone.characteristic.value, anyone.characteristic.value];

  await pollTwice(handler);
  await pollTwice(handler);
  assert.deepStrictEqual(states(), [1, 1], 'at home');

  hosts = [];
  await pollTwice(handler);
  await pollTwice(handler);
  assert.deepStrictEqual(states(), [1, 1], 'the last state is kept');

  hosts = [{ mac: 'AA:BB:CC:DD:EE:01', ip: '192.168.178.20', active: false }];
  await pollTwice(handler);
  await pollTwice(handler);
  assert.deepStrictEqual(states(), [0, 0], 'really gone');
});
