'use strict';

const test = require('node:test');
const assert = require('node:assert');
const { parseInternetStatus, parseUpdateInfo, toContactState } = require('../src/accessories/status/status.utils');
const Config = require('../src/accessories/status/status.config');

test('parseInternetStatus', () => {
  assert.strictEqual(parseInternetStatus({ NewConnectionStatus: 'Connected' }), true);
  assert.strictEqual(parseInternetStatus({ NewConnectionStatus: 'Disconnected' }), false);
  assert.strictEqual(parseInternetStatus({ NewConnectionStatus: 'Connecting' }), false);
  assert.strictEqual(parseInternetStatus({}), null);
  assert.strictEqual(parseInternetStatus(null), null);
});

test('parseUpdateInfo', () => {
  assert.deepStrictEqual(parseUpdateInfo({ NewUpgradeAvailable: '1', 'NewX_AVM-DE_Version': '7.90' }), {
    available: true,
    version: '7.90',
  });
  assert.deepStrictEqual(parseUpdateInfo({ NewUpgradeAvailable: '0' }), { available: false, version: '' });
  assert.deepStrictEqual(parseUpdateInfo({ NewUpgradeAvailable: true }), { available: true, version: '' });
  assert.strictEqual(parseUpdateInfo({}), null);
});

test('contact state: 0 = fine, 1 = alert', () => {
  assert.strictEqual(toContactState(true), 0);
  assert.strictEqual(toContactState(false), 1);
});

test('config names', () => {
  assert.strictEqual(Config('internet', 'FritzBox').name, 'FritzBox Internet');
  assert.strictEqual(Config('update', 'FritzBox').subtype, 'update');
});

test('handler: publishes states, keeps last value on errors, announces update once', async () => {
  const logs = [];
  const loggerPath = require.resolve('../src/utils/logger');
  const logger = require(loggerPath);
  const origInfo = logger.info;
  logger.info = (m) => logs.push(m);

  const Handler = require('../src/accessories/status/status.handler');
  const values = {};
  const makeAcc = (subtype) => ({
    context: { config: { type: 'status', subtype } },
    getService: () => ({
      getCharacteristic: () => ({ updateValue: (v) => (values[subtype] = v) }),
    }),
  });

  let wan = { NewConnectionStatus: 'Connected' };
  let ui = { NewUpgradeAvailable: '1', 'NewX_AVM-DE_Version': '7.90' };
  let fail = false;

  Handler.api = { hap: { Service: { ContactSensor: 1 }, Characteristic: { ContactSensorState: 1 } } };
  Handler.accessories = [makeAcc('internet'), makeAcc('update')];
  Handler.polling = { timer: 15 };
  Handler.fritzbox = {
    exec: async (service) => {
      if (fail) throw new Error('down');
      return service.includes('WAN') ? wan : ui;
    },
  };

  try {
    await Handler.checkInternet();
    await Handler.checkUpdate();
    assert.strictEqual(values.internet, 0);
    assert.strictEqual(values.update, 1);
    assert.strictEqual(logs.filter((l) => l.includes('update is available')).length, 1);

    Handler.lastUpdateCheck = 0;
    await Handler.checkUpdate();
    assert.strictEqual(logs.filter((l) => l.includes('update is available')).length, 1);

    wan = { NewConnectionStatus: 'Disconnected' };
    await Handler.checkInternet();
    assert.strictEqual(values.internet, 1);

    fail = true;
    await Handler.checkInternet();
    assert.strictEqual(values.internet, 1, 'keeps last value when the box cannot be reached');
    assert.strictEqual(await Handler.get(makeAcc('internet')), 1);
  } finally {
    logger.info = origInfo;
  }
});
