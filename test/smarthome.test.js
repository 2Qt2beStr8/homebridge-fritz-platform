'use strict';

const test = require('node:test');
const assert = require('node:assert');

const installed = (() => {
  try {
    ['xml2js', 'xmlbuilder', 'form-data', 'debug'].forEach((name) => require.resolve(name));
    return true;
  } catch {
    return false;
  }
})();
const skip = !installed && 'dependencies not installed (run npm ci)';

const { nearestMired, readMeter } = require('../src/accessories/smarthome/smarthome.utils');

test('electricity meter: consumption and feed-in', () => {
  const list = (power) => [
    { ain: '152820000000', online: 1, powermeter: false, battery: { value: 90, low: 0 } },
    { ain: '152820000000-1', online: 1, powermeter: { power, energy: 16933.817 }, battery: false },
    { ain: '152820000000-2', online: 1, powermeter: { power, energy: 653.065 }, battery: false },
  ];
  const read = (power, ain) => readMeter(list(power), ain);
  const battery = { value: 90, low: 0 };

  assert.deepStrictEqual(read(350, '152820000000-1'), { online: 1, power: 350, energy: 16933.817, battery });
  assert.strictEqual(read(350, '152820000000-2').power, 0);
  assert.ok(read(-200, '152820000000-1').power === 0);
  assert.strictEqual(read(-200, '152820000000-2').power, 200);
  assert.strictEqual(read(-200, '152820000000-2').energy, 653.065);
  assert.strictEqual(read(350, '152820000000').power, 350, 'without suffix: consumption');
  assert.strictEqual(read(null, '152820000000-2').power, null, 'unknown is not 0');
  assert.strictEqual(read(350, '999'), null);
  assert.strictEqual(readMeter([{ ain: '1', online: 1, powermeter: false }], '1'), null);
});

test('color temperatures of the lamp', () => {
  assert.strictEqual(nearestMired(333), 333); // 3000 K
  assert.strictEqual(nearestMired(345), 333); // 2899 K is sent as 3000 K
  assert.strictEqual(nearestMired(454), 370); // 2203 K is sent as 2700 K
});

test('adaptive lighting only ends if the lamp was changed somewhere else', { skip }, () => {
  const { constructor: Handler } = require('../src/accessories/smarthome/smarthome.handler');
  const values = { ColorTemperature: 454, Hue: 0, Saturation: 0 };
  let active = true;

  const accessory = {
    UUID: 'lamp',
    getService: () => ({
      getCharacteristic: (name) => ({ value: values[name], updateValue: (value) => (values[name] = value) }),
    }),
    adaptiveLightingController: {
      isAdaptiveLightingActive: () => active,
      disableAdaptiveLighting: () => (active = false),
    },
  };
  const handler = new Handler();
  handler.api = {
    hap: {
      Service: {},
      Characteristic: { ColorTemperature: 'ColorTemperature', Hue: 'Hue', Saturation: 'Saturation' },
      ColorUtils: { colorTemperatureToHueAndSaturation: () => ({ hue: 30, saturation: 50 }) },
    },
  };

  handler.updateColor(accessory, 370, null, null); // the lamp shows the nearest value
  values.ColorTemperature = 300; // HomeKit goes on, but the lamp is off and gets no commands
  handler.updateColor(accessory, 370, null, null);
  handler.updateColor(accessory, undefined, undefined, undefined); // lamp offline
  handler.updateColor(accessory, 370, null, null);
  handler.updateColor(accessory, nearestMired(300), null, null); // lamp is on again
  assert.strictEqual(active, true);
  assert.strictEqual(values.ColorTemperature, 300);

  handler.updateColor(accessory, 154, null, null); // changed with the FRITZ! app
  assert.strictEqual(active, false);
  assert.strictEqual(values.ColorTemperature, 154);

  active = true;
  handler.updateColor(accessory, null, 120, 80); // now a color
  assert.strictEqual(active, false);
  assert.deepStrictEqual([values.Hue, values.Saturation], [120, 80]);
});

test('groups: battery of the thermostats and whole numbers for HomeKit', { skip }, async (t) => {
  const { startFritzbox } = require('./helpers/fritzbox');
  const Fritzbox = require('../src/lib/fritzbox/fritzbox');
  const http = require('node:http');

  const device = (id, content) =>
    `<device identifier="${id}" id="${id}" functionbitmask="320"><present>1</present><name>${id}</name>${content}</device>`;
  const group = (id, members) =>
    `<group identifier="g${id}" id="${id}" functionbitmask="4160"><present>1</present><name>${id}</name><groupinfo><members>${members}</members></groupinfo></group>`;
  const hkr = '<hkr><tist>43</tist><tsoll>44</tsoll><windowopenactiv>0</windowopenactiv></hkr>';
  const lamp = (level) =>
    `<simpleonoff><state>1</state></simpleonoff><levelcontrol><level>${level}</level><levelpercentage>${level}</levelpercentage></levelcontrol>`;

  const fake = await startFritzbox({
    services: {
      'urn:DeviceConfig-com:serviceId:DeviceConfig1': { 'X_AVM-DE_CreateUrlSID': { 'NewX_AVM-DE_UrlSID': 'sid=1' } },
    },
    smarthome: () =>
      '<devicelist>' +
      device('1', `<battery>20</battery><batterylow>1</batterylow>${hkr}`) +
      device('2', `<battery>85</battery><batterylow>0</batterylow>${hkr}`) +
      device('3', hkr) +
      device('4', lamp(10)) +
      device('5', lamp(15)) +
      group('100', '1,2') +
      group('101', '3') +
      group('102', '4,5') +
      '</devicelist>',
  });
  const realRequest = http.request;
  http.request = (target, ...args) => {
    if (target instanceof URL && target.port === '') target.port = fake.port;
    return realRequest(target, ...args);
  };
  t.after(() => {
    http.request = realRequest;
    fake.server.closeAllConnections();
    fake.server.close();
  });

  const { groups } = await new Fritzbox({ host: '127.0.0.1', port: fake.port, ssl: false }).getSmarthomeDevices();
  assert.deepStrictEqual(groups[0].battery, { value: 53, low: 1 });
  assert.strictEqual(groups[1].battery, false, 'thermostats without battery data');
  assert.strictEqual(groups[2].light.brightness.levelpercentage, 13);
});
