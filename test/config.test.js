'use strict';

const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const {
  normalizeCountryPrefix,
  normalizeCityPrefix,
  phoneNumberVariants,
} = require('../src/accessories/extras/extras.utils');
const { findDevice, findGroup } = require('../src/accessories/smarthome/smarthome.find');

const installed = (() => {
  try {
    require.resolve('fs-extra');
    return true;
  } catch {
    return false;
  }
})();
const skip = !installed && 'dependencies not installed (run npm ci)';

test('country and city prefix accept the documented spellings', () => {
  ['49', '0049', '+49'].forEach((prefix) => assert.strictEqual(normalizeCountryPrefix(prefix), '49'));
  ['0941', '941'].forEach((prefix) => assert.strictEqual(normalizeCityPrefix(prefix), '941'));
});

test('phone number variants', () => {
  assert.deepStrictEqual(phoneNumberVariants('0941/123', '49', '941'), ['0941123', '123']);
  assert.deepStrictEqual(phoneNumberVariants('+1 555 1', '49', '941'), ['0015551', '+15551']);
  assert.deepStrictEqual(phoneNumberVariants(undefined, '49', '941'), []);
});

test('an exact device or group match wins over a partial one', () => {
  const list = [
    { ain: '123-1', name: 'Kitchen light' },
    { ain: '123', name: 'Kitchen' },
  ];
  assert.strictEqual(findDevice(list, '123'), list[1]);
  assert.strictEqual(findDevice(list, '23-1'), list[0]);
  assert.strictEqual(findDevice(list, false), undefined);
  assert.strictEqual(findGroup(list, 'Kitchen'), list[1]);
});

test('watch network: a missing polling value must not flood the FRITZ!Box', { skip }, () => {
  const Config = require('../src/accessories/network/network.config');
  assert.strictEqual(Config({}).polling, 30);
  assert.strictEqual(Config({ polling: 5 }).polling, 10);
  assert.strictEqual(Config({ polling: 60 }).polling, 60);
});

test('call monitor starts without a configured port', { skip }, () => {
  const lib = require('../src/lib/callmonitor');
  const Setup = require('../src/accessories/callmonitor/callmonitor.setup');
  const original = lib.configure;
  let options;
  lib.configure = (value) => (options = value);
  Setup(new Map(), { active: true, ip: '192.168.178.1' });
  lib.configure = original;
  assert.strictEqual(options.port, 1012);
});

test('the host may be entered like a web address', { skip }, () => {
  const Config = require('../src/accessories/router/router.config');
  const host = (value) => Config({ host: value }, {}, {}).host;
  assert.strictEqual(host('192.168.178.1'), '192.168.178.1');
  assert.strictEqual(host(' http://fritz.box/ '), 'fritz.box');
  assert.strictEqual(host('http://user:pass@192.168.178.1/?x#y'), '192.168.178.1');
  assert.strictEqual(host('fritz.box?x'), 'fritz.box');
  assert.strictEqual(host(undefined), '');
});

test('reboot scripts: every failure is reported', { skip }, async () => {
  const { initReboot } = require('../src/accessories/router/router.utils');
  const file = path.join(os.tmpdir(), `fritz-reboot-${process.pid}.sh`);
  try {
    fs.writeFileSync(file, 'echo done');
    assert.strictEqual((await initReboot(file)).trim(), 'done');
    fs.writeFileSync(file, 'exit 3');
    await assert.rejects(initReboot(file));
    fs.writeFileSync(file, 'kill -9 $$');
    await assert.rejects(initReboot(file));
  } finally {
    fs.rmSync(file, { force: true });
  }
  await assert.rejects(initReboot(file), /does not exist/);
});

test('MAC addresses are accepted in every common spelling', { skip }, () => {
  const { validMAC } = require('../src/utils/utils');
  assert.strictEqual(validMAC('aa-bb-cc-dd-ee-ff'), 'AA:BB:CC:DD:EE:FF');
  assert.strictEqual(validMAC('nonsense'), false);
});

test('the ping package still offers what presence detection uses', { skip }, async () => {
  const result = await require('ping').promise.probe('127.0.0.1');
  assert.strictEqual(typeof result.alive, 'boolean');
});
