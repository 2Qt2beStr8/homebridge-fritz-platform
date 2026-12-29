'use strict';

// A command that does not reach the FRITZ!Box: HomeKit gets an error and does not show the new state

const test = require('node:test');
const assert = require('node:assert');
const http = require('node:http');

const installed = (() => {
  try {
    ['xml2js', 'xmlbuilder', 'form-data', 'debug', 'fs-extra'].forEach((name) => require.resolve(name));
    return true;
  } catch {
    return false;
  }
})();
const skip = !installed && 'dependencies not installed (run npm ci)';

const { createApi } = require('./helpers/hap');

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const setup = async (t, { subtype, service, ain = '1' }) => {
  const { constructor: Handler } = require('../src/accessories/smarthome/smarthome.handler');
  require('../src/utils/logger').configure({ info() {}, warn() {}, error() {} }, {});

  const box = { works: false, calls: [], delay: 0 };
  const server = http.createServer(async (req, res) => {
    const works = box.works;
    box.calls.push(new URL(req.url, 'http://box').searchParams);
    if (box.delay) await wait(box.delay);
    res.writeHead(works ? 200 : 403);
    res.end('1');
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  t.after(() => server.close());

  const { api, problems } = createApi('/tmp');
  const accessory = new api.platformAccessory('Test', 'uuid');
  accessory.context.config = { subtype, ain };
  accessory.addService(api.hap.Service[service], 'Test');

  const handler = new Handler();
  Object.assign(handler, {
    api,
    configured: true,
    fritzbox: { getSid: async () => 'x', getWebOrigin: async () => `http://127.0.0.1:${server.address().port}` },
  });

  const char = (name) => accessory.getService(api.hap.Service[service]).getCharacteristic(api.hap.Characteristic[name]);
  // like HAP-NodeJS: the new value is only stored if the handler did not throw
  const write = async (name, value, target) => {
    await handler.set(value, accessory, null, null, target);
    char(name).value = value;
  };

  return { api, accessory, box, char, handler, problems, write };
};

const communicationError = (err) => err.hapStatus === -70402;

test('commands that fail are reported to HomeKit', { skip }, async (t) => {
  const cases = [
    ['smarthome-thermostat', 'HeaterCooler', 'Active', 1, 0, 'state'],
    ['smarthome-switch', 'Switch', 'On', true, false],
    ['smarthome-window-switch', 'Switch', 'On', true, false],
    ['smarthome-lightbulb', 'Lightbulb', 'On', true, false, 'on'],
    ['smarthome-switch-lightbulb', 'Lightbulb', 'On', true, false, 'on'],
    ['smarthome-blind', 'WindowCovering', 'TargetPosition', 100, 0],
  ];

  for (const [subtype, service, name, before, after, target] of cases) {
    await t.test(subtype, async (t) => {
      const { box, char, write } = await setup(t, { subtype, service });
      char(name).updateValue(before);
      if (subtype === 'smarthome-blind') char('CurrentPosition').updateValue(before);

      await assert.rejects(write(name, after, target), communicationError);
      assert.strictEqual(char(name).value, before);
      if (subtype === 'smarthome-blind') assert.strictEqual(char('PositionState').value, 2, 'it does not move');

      box.works = true;
      await write(name, after, target);
      assert.strictEqual(char(name).value, after);
    });

    await t.test(`${subtype} without AIN`, async (t) => {
      const { box, char, write } = await setup(t, { subtype, service, ain: null });
      char(name).updateValue(before);
      if (subtype === 'smarthome-blind') char('CurrentPosition').updateValue(before);
      await assert.rejects(write(name, after, target), communicationError);
      assert.strictEqual(box.calls.length, 0);
    });
  }
});

test('temperature: the old value comes back if the delayed command fails', { skip }, async (t) => {
  const { box, char, handler, problems, write } = await setup(t, {
    subtype: 'smarthome-thermostat',
    service: 'HeaterCooler',
  });
  const heating = char('HeatingThresholdTemperature').updateValue(20);
  char('CoolingThresholdTemperature').updateValue(20);

  // the slider: only the last value is sent
  await write('HeatingThresholdTemperature', 21, 'temperature');
  await write('HeatingThresholdTemperature', 22, 'temperature');
  assert.strictEqual(heating.value, 22);
  await wait(300);
  assert.strictEqual(box.calls.length, 1);
  assert.strictEqual(heating.value, 20);

  box.works = true;
  await write('HeatingThresholdTemperature', 23, 'temperature');
  await wait(300);
  assert.strictEqual(heating.value, 23);

  // the first command is still on its way when the next one comes
  box.delay = 200;
  await write('HeatingThresholdTemperature', 24, 'temperature');
  await wait(250);
  await write('HeatingThresholdTemperature', 25, 'temperature');
  box.works = false;
  await wait(600);
  assert.strictEqual(heating.value, 24, 'the last one the thermostat got');

  assert.strictEqual(handler.lastTemperatures.size, 0);
  assert.deepStrictEqual(problems, []);
});

test('an unknown alarm state keeps the last one', { skip }, async (t) => {
  for (const [subtype, service, name] of [
    ['smarthome-smoke', 'SmokeSensor', 'SmokeDetected'],
    ['smarthome-contact', 'ContactSensor', 'ContactSensorState'],
  ]) {
    const { accessory, char, handler } = await setup(t, { subtype, service });
    const poll = async (state) => {
      handler.smarthomeList.devices = [{ ain: '1', online: 1, alert: { state } }];
      await handler.get(accessory);
      return char(name).value;
    };

    assert.strictEqual(await poll(1), 1);
    assert.strictEqual(await poll(null), 1);
    assert.strictEqual(await poll(0), 0);
    assert.strictEqual(await poll(null), 0);
  }
});

test('child lock: a failed command is reported', { skip }, async () => {
  const { constructor: Handler } = require('../src/accessories/childlock/childlock.handler');
  const { api } = createApi('/tmp');
  const accessory = new api.platformAccessory('Kids', 'uuid');
  accessory.context.config = { subtype: 'childlock', ips: ['192.168.178.20'] };

  const handler = new Handler();
  Object.assign(handler, { api, configured: true, fritzbox: { exec: async () => Promise.reject(new Error('no')) } });
  await assert.rejects(handler.set(true, accessory), communicationError);

  handler.fritzbox.exec = async () => ({});
  await handler.set(true, accessory);
});
