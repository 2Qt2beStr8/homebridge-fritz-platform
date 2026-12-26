'use strict';

// Starts the complete plugin with (nearly) every kind of accessory against a fake FRITZ!Box and a fake HomeKit.

const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

// The plugin polls forever: run its timers without keeping the test process alive
const realSetTimeout = global.setTimeout;
global.setTimeout = (fn, ms, ...args) => realSetTimeout(fn, ms, ...args).unref();
const wait = (ms) => new Promise((resolve) => realSetTimeout(resolve, ms));

const until = async (condition, what) => {
  const end = Date.now() + 15000;
  while (!condition()) {
    if (Date.now() > end) throw new Error(`Timed out: ${what}`);
    await wait(20);
  }
};

const installed = (() => {
  try {
    ['xml2js', 'xmlbuilder', 'fs-extra', 'form-data', 'ping', 'debug'].forEach((name) => require.resolve(name));
    return true;
  } catch {
    return false;
  }
})();

const { createApi } = require('./helpers/hap');
const { startFritzbox } = require('./helpers/fritzbox');

const SID = '0123456789abcdef';
const device = (ain, name, content, present = 1) =>
  `<device identifier="${ain}" id="${ain}" functionbitmask="2944"><present>${present}</present><txbusy>0</txbusy>` +
  `<name>${name}</name>${content}</device>`;
const button = (id, time) =>
  `<button identifier="b-${id}" id="${id}"><lastpressedtimestamp>${time}</lastpressedtimestamp></button>`;

test(
  'the complete plugin works with a fake FRITZ!Box',
  { skip: !installed && 'dependencies not installed (run npm ci)' },
  async (t) => {
    const storage = fs.mkdtempSync(path.join(os.tmpdir(), 'fritz-platform-'));
    const state = { power: 350500, phone: 1, pressed: 0, window: 0, wan: 'Connected' };
    const url = 'NewX_AVM-DE_UrlSID';

    const pages = {
      dectSet: '<form><input type="checkbox" name="dect_activ" checked></form>',
      mobile: '<input type="radio" name="activation" value="disabled" checked>',
      dnsSrv: '{"data":{"vars":{"ipv4":{"userdns":{"value":"1"}}}}}',
    };

    const box = {
      services: {
        'urn:DeviceConfig-com:serviceId:DeviceConfig1': {
          'X_AVM-DE_CreateUrlSID': { [url]: `sid=${SID}` },
          Reboot: {},
        },
        'urn:LanDeviceHosts-com:serviceId:Hosts1': {
          'X_AVM-DE_GetHostListPath': { 'NewX_AVM-DE_HostListPath': '/hosts.xml' },
          'X_AVM-DE_WakeOnLANByMACAddress': {},
          GetSpecificHostEntry: { NewActive: 1 },
          'X_AVM-DE_GetSpecificHostEntryByIP': { NewActive: 1 },
        },
        'urn:WLANConfiguration-com:serviceId:WLANConfiguration1': { GetInfo: { NewEnable: 1 }, SetEnable: {} },
        'urn:WLANConfiguration-com:serviceId:WLANConfiguration2': { GetInfo: { NewEnable: 1 }, SetEnable: {} },
        'urn:WLANConfiguration-com:serviceId:WLANConfiguration3': {
          GetInfo: { NewEnable: 0 },
          SetEnable: {},
          GetTotalAssociations: { NewTotalAssociations: 2 },
        },
        // DSL line: the IP service exists but is not in use
        'urn:WANIPConnection-com:serviceId:WANIPConnection1': { GetInfo: { NewConnectionStatus: 'Unconfigured' } },
        'urn:WANPPPConnection-com:serviceId:WANPPPConnection1': {
          GetInfo: { NewConnectionStatus: 'Connected', NewExternalIPAddress: '192.0.2.1', NewUptime: 3700 },
        },
        'urn:UserInterface-com:serviceId:UserInterface1': { GetInfo: { NewUpgradeAvailable: 0 } },
        'urn:X_AVM-DE_HostFilter-com:serviceId:X_AVM-DE_HostFilter1': {
          GetWANAccessByIP: { NewWANAccess: 'granted', NewDisallow: 0 },
          DisallowWANAccessByIP: {},
        },
        'urn:X_VoIP-com:serviceId:X_VoIP1': {
          'X_AVM-DE_GetVoIPCommonCountryCode': { 'NewX_AVM-DE_LKZ': '49' },
          'X_AVM-DE_GetVoIPCommonAreaCode': { 'NewX_AVM-DE_OKZ': '941' },
          'X_AVM-DE_DialNumber': {},
          'X_AVM-DE_DialHangup': {},
        },
        'urn:X_AVM-DE_OnTel-com:serviceId:X_AVM-DE_OnTel1': {
          GetPhonebookList: { NewPhonebookList: '0' },
          GetPhonebook: { NewPhonebookName: 'Spam', NewPhonebookURL: '' },
        },
      },
      hosts: () =>
        '<List><Item><MACAddress>AA:BB:CC:DD:EE:FF</MACAddress><IPAddress>192.168.178.20</IPAddress>' +
        `<Active>${state.phone}</Active><HostName>phone</HostName><InterfaceType>802.11</InterfaceType></Item></List>`,
      smarthome: () =>
        '<devicelist>' +
        device(
          '11111 0000001',
          'Outlet',
          '<switch><state>1</state></switch><powermeter><voltage>0</voltage><power>0</power><energy>5</energy></powermeter><temperature><celsius>215</celsius><offset>0</offset></temperature>'
        ) +
        device(
          '22222 0000001',
          'Heater',
          `<battery>80</battery><batterylow>0</batterylow><hkr><tist>43</tist><tsoll>44</tsoll><windowopenactiv>${state.window}</windowopenactiv></hkr><temperature><celsius>210</celsius><offset>0</offset></temperature>`
        ) +
        device(
          '33333 0000001',
          'Buttons',
          ['5000', '5001', '5002', '5003'].map((id) => button(id, id === '5000' ? state.pressed : 0)).join('')
        ) +
        device(
          '44444 0000001',
          'Bulb',
          '<simpleonoff><state>1</state></simpleonoff><levelcontrol><level>128</level><levelpercentage>50</levelpercentage></levelcontrol>'
        ) +
        device(
          '55555 0000001',
          'Climate',
          '<temperature><celsius>198</celsius><offset>0</offset></temperature><humidity><rel_humidity>47</rel_humidity></humidity>'
        ) +
        device('66666 0000001', 'Read head', '<battery>90</battery><batterylow>0</batterylow>') +
        device(
          '66666 0000001-1',
          'Consumption',
          `<powermeter><voltage/><power>${state.power}</power><energy>16933817</energy></powermeter>`
        ) +
        device(
          '66666 0000001-2',
          'Feed-in',
          `<powermeter><voltage/><power>${state.power}</power><energy>653065</energy></powermeter>`
        ) +
        '<group identifier="grp1" id="900" functionbitmask="512"><present>1</present><name>Living room extra</name><switch><state>0</state></switch><groupinfo><members>11111 0000001</members></groupinfo></group>' +
        '<group identifier="grp2" id="901" functionbitmask="512"><present>1</present><name>Living room</name><switch><state>1</state></switch><groupinfo><members>11111 0000001,44444 0000001</members></groupinfo></group>' +
        '</devicelist>',
      lua: (page) =>
        page.get('oldpage') === '/fon_devices/edit_dect_ring_block.lua'
          ? '<input type="checkbox" name="nightsetting">'
          : pages[page.get('page')] || '{}',
      phonebook: () =>
        '<phonebooks><phonebook><contact><person><realName>Anna</realName></person>' +
        '<telephony><number type="home">+49 941 12345</number><number type="work"></number></telephony></contact></phonebook></phonebooks>',
    };

    const fake = await startFritzbox(box);
    const onTel = box.services['urn:X_AVM-DE_OnTel-com:serviceId:X_AVM-DE_OnTel1'];
    onTel.GetPhonebook.NewPhonebookURL = `http://127.0.0.1:${fake.port}/phonebook.xml`;

    // homeautoswitch.lua and data.lua are always requested on port 80: send them to the fake box
    const http = require('node:http');
    const realRequest = http.request;
    http.request = (target, ...args) => {
      if (target instanceof URL && target.port === '') target.port = fake.port;
      return realRequest(target, ...args);
    };

    t.after(() => {
      http.request = realRequest;
      fake.server.closeAllConnections();
      fake.server.close();
      fs.rmSync(storage, { recursive: true, force: true });
    });

    const { api, problems } = createApi(storage);
    const logs = [];
    const log = {};
    ['info', 'warn', 'error', 'debug'].forEach(
      (level) => (log[level] = (text) => logs.push({ level, text: String((text && text.stack) || text) }))
    );

    const config = {
      platform: 'FritzPlatform',
      debug: true,
      devices: [
        {
          active: true,
          name: 'Box',
          host: '127.0.0.1',
          port: fake.port,
          username: 'u',
          password: 'p',
          tr064: true,
          ssl: false,
          master: true,
          connection: 'dsl',
          wifiUnits: 2,
          options: { wifi_2ghz: 'switch', wifi_5ghz: 'switch', wifi_guest: 'switch', dect: 'switch' },
        },
      ],
      presence: [{ active: true, name: 'Phone', address: 'aa-bb-cc-dd-ee-ff' }],
      childLock: [{ active: true, name: 'Kids', ips: ['192.168.178.30'] }],
      wol: [{ active: true, name: 'PC', address: '11:22:33:44:55:66' }],
      network: [{ active: true, name: 'Camera', address: '192.168.178.40' }],
      smarthome: [
        { active: true, name: 'Outlet', ain: '11111 0000001', accType: 'switch', energy: true, temperature: true },
        {
          active: true,
          name: 'Heater',
          ain: 222220000001,
          accType: 'thermostat',
          battery: true,
          temperature: true,
          window: true,
          openWindow: true,
        },
        { active: true, name: 'Buttons', ain: '33333 0000001', accType: 'button', buttons: 4 },
        { active: true, name: 'Bulb', ain: '44444 0000001', accType: 'lightbulb', brightness: true },
        { active: true, name: 'Climate', ain: '55555 0000001', accType: 'temperature', humidity: true },
        { active: true, name: 'Grid', ain: '66666 0000001-1', accType: 'meter', battery: true },
        { active: true, name: 'Solar', ain: '66666 0000001-2', accType: 'meter' },
        { active: true, name: 'Living room', group: true, accTypeGroup: 'switch-lightbulb', brightness: true },
      ],
      extras: {
        phoneBook: { active: true, accType: 'switch', blacklists: ['Spam'] },
        fallbackInternet: { active: true, accType: 'switch', provider: 'x', onState: '1', offState: '4' },
        wakeup: { active: true, accType: 'switch', internNr: '**620', duration: 1 },
        alarm: { active: true, accType: 'switch', telNr: '**9' },
        ringlock: { active: true, accType: 'switch', DECTphones: 1 },
        dnsServer: { active: true, accType: 'switch', preferredDns: '1.1.1.1', alternateDns: '1.0.0.1' },
      },
      options: {
        polling: { timer: 0.2, timerSmarthomeButtons: 0.2 },
        presence: { anyone: true, guest: true },
        status: { internet: true, update: true },
      },
    };

    let Platform;
    const homebridge = {
      platformAccessory: api.platformAccessory,
      registerPlatform: (...args) => (Platform = args[2]),
    };
    require('../index.js')(homebridge);
    new Platform(log, config, api);
    api.emit('didFinishLaunching');
    await until(() => api.registered.length > 0, 'accessories');

    const { Service, Characteristic } = api.hap;
    const acc = (name) => {
      const accessory = api.registered.find((a) => a.displayName === name);
      assert.ok(accessory, `${name} is missing`);
      return accessory;
    };
    const value = (name, service, characteristic) =>
      acc(name).getService(Service[service]).getCharacteristic(Characteristic[characteristic]).value;

    await t.test('router, Wi-Fi and extras', async () => {
      await until(() => value('Box Wifi 2ghz', 'Switch', 'On') === true, 'wifi');
      await until(() => value('Box Wifi guest', 'Switch', 'On') === false, 'guest wifi');
      await until(() => value('Box', 'Switch', 'On') === true, 'router');
      await until(() => value('Box Dect', 'Switch', 'On') === true, 'dect state is read');
      await until(() => value('Box Fallback', 'Switch', 'On') === false, 'fallback internet');
      await until(() => value('Box DNS', 'Switch', 'On') === true, 'dns server');
      await until(() => value('Box RingLock', 'Switch', 'On') === false, 'ring lock');
      assert.ok(acc('Box Alarm'));
    });

    await t.test('presence with a lower case MAC address, one host only, guest and anyone', async () => {
      await until(() => value('Phone', 'OccupancySensor', 'OccupancyDetected') === 1, 'phone detected');
      await until(() => value('Anyone', 'OccupancySensor', 'OccupancyDetected') === 1, 'anyone detected');
      await until(() => value('Guest', 'OccupancySensor', 'OccupancyDetected') === 1, 'guest detected');
      state.phone = 0;
      await until(() => value('Anyone', 'OccupancySensor', 'OccupancyDetected') === 0, 'everyone left');
    });

    await t.test('smart home devices and groups', async () => {
      await until(() => value('Heater', 'HeaterCooler', 'CurrentTemperature') === 21.5, 'thermostat');
      assert.strictEqual(value('Heater', 'HeaterCooler', 'HeatingThresholdTemperature'), 22);
      assert.strictEqual(value('Outlet', 'Outlet', 'On'), true);
      assert.strictEqual(value('Outlet Temperature', 'TemperatureSensor', 'CurrentTemperature'), 21.5);
      await until(() => value('Bulb', 'Lightbulb', 'Brightness') === 50, 'brightness');
      await until(() => value('Living room', 'Switch', 'On') === true, 'group with the exact name');
      await until(() => value('Climate', 'HumiditySensor', 'CurrentRelativeHumidity') === 47, 'humidity');
      assert.strictEqual(value('Climate', 'TemperatureSensor', 'CurrentTemperature'), 19.8);
      state.window = 1;
      await until(() => value('Heater Window', 'ContactSensor', 'ContactSensorState') === 1, 'window');
    });

    await t.test('electricity meter', async () => {
      await until(() => value('Grid', 'PowerMeter', 'CurrentConsumption') === 350.5, 'consumption');
      assert.strictEqual(value('Grid', 'PowerMeter', 'TotalConsumption'), 16933.817);
      assert.strictEqual(value('Grid', 'LightSensor', 'CurrentAmbientLightLevel'), 350.5);
      assert.strictEqual(value('Grid', 'Battery', 'BatteryLevel'), 90);
      state.power = -1200000;
      await until(() => value('Solar', 'PowerMeter', 'CurrentConsumption') === 1200, 'feed-in');
      await until(() => value('Grid', 'PowerMeter', 'CurrentConsumption') === 0, 'no consumption');
      assert.strictEqual(value('Grid', 'LightSensor', 'CurrentAmbientLightLevel'), 0.0001);
    });

    await t.test('the very first press of a button is reported', async () => {
      const key = acc('Buttons').getServiceById(Service.StatelessProgrammableSwitch, 'smarthome-button-2');
      const events = [];
      key.getCharacteristic(Characteristic.ProgrammableSwitchEvent).updateValue = (v) => events.push(v);
      await until(() => acc('Buttons').context.lastpressedTopRight === 0, 'first poll');
      state.pressed = 1700000000;
      await until(() => events.length === 1, 'press');
      await wait(500);
      assert.deepStrictEqual(events, [0]);
    });

    await t.test('commands reach the box', async () => {
      const set = (name, service, characteristic, v) =>
        acc(name).getService(Service[service]).getCharacteristic(Characteristic[characteristic]).setHandler(v);

      await set('Box Wifi guest', 'Switch', 'On', true);
      assert.ok(fake.calls.some((c) => c.action === 'SetEnable'));
      await set('Outlet', 'Outlet', 'On', false);
      assert.ok(fake.calls.some((c) => c.action === 'setswitchoff' && c.sid === SID));
      await set('Heater', 'HeaterCooler', 'HeatingThresholdTemperature', 20);
      assert.doesNotThrow(() => JSON.stringify(acc('Heater').context), 'context can be saved at any time');
      await until(
        () => fake.calls.some((c) => c.action === 'sethkrtsoll' && c.url.includes('param=40')),
        'temperature'
      );
      await set('Kids', 'Switch', 'On', true);
      const lock = fake.calls.find((c) => c.action === 'DisallowWANAccessByIP');
      assert.match(lock.body, /<NewIPv4Address>192\.168\.178\.30<.*<NewDisallow>1</);
      await set('PC', 'Switch', 'On', true);
      assert.ok(fake.calls.some((c) => c.action === 'X_AVM-DE_WakeOnLANByMACAddress'));

      // a group can be switched with its lamp as well
      await set('Living room', 'Lightbulb', 'On', false);
      assert.ok(fake.calls.some((c) => c.action === 'setswitchoff' && c.url.includes('ain=grp2')));
    });

    await t.test('a wake-up call ends after the configured duration', async () => {
      const on = acc('Box WakeUp').getService(Service.Switch).getCharacteristic(Characteristic.On);
      on.setValue(true);
      await until(() => fake.calls.some((c) => c.action === 'X_AVM-DE_DialNumber'), 'call');
      await until(() => fake.calls.some((c) => c.action === 'X_AVM-DE_DialHangup'), 'hang up');
      assert.strictEqual(on.value, false);
    });

    await t.test('after a reboot command the box is not reported as back at once', async () => {
      const on = acc('Box').getService(Service.Switch).getCharacteristic(Characteristic.On);
      on.setValue(false);
      await until(() => fake.calls.some((c) => c.action === 'Reboot'), 'reboot');
      await wait(700); // several checks, the box still answers
      assert.strictEqual(on.value, false);
      assert.strictEqual(acc('Box').context.restart, true);
    });

    await t.test('phonebook with a single contact and an empty number', async () => {
      await acc('Box PhoneBook').getService(Service.Switch).getCharacteristic(Characteristic.On).setHandler(true);
      const book = JSON.parse(fs.readFileSync(path.join(storage, 'fritzbox', 'phonebook.json'), 'utf8'));
      assert.strictEqual(book[0].name, 'Anna');
      assert.deepStrictEqual(book[0].number, ['004994112345', '094112345', '+4994112345', '12345']);
    });

    await t.test('internet sensor on a DSL line', async () => {
      await until(
        () => logs.some((l) => /WAN connection status via .*PPP.*: Connected/.test(l.text)),
        'internet sensor'
      );
      assert.strictEqual(value('Box Internet', 'ContactSensor', 'ContactSensorState'), 0);
    });

    await t.test('no errors, no invalid values, no session id in the log', async () => {
      await wait(500);
      assert.deepStrictEqual(
        logs.filter((l) => l.level === 'error' || l.level === 'warn').map((l) => l.text),
        []
      );
      assert.deepStrictEqual([...new Set(problems)], []);
      assert.deepStrictEqual(
        logs
          .filter((l) => l.text.includes(SID))
          .map((l) => l.text)
          .slice(0, 3),
        []
      );
      fake.calls.filter((c) => c.sid).forEach((c) => assert.strictEqual(c.sid, SID));
    });
  }
);

test(
  'one broken accessory does not stop the others',
  { skip: !installed && 'dependencies not installed' },
  async () => {
    const platform = {};
    const homebridge = { platformAccessory: class {}, registerPlatform: (...args) => (platform.Class = args[2]) };
    require('../index.js')(homebridge);

    const storage = fs.mkdtempSync(path.join(os.tmpdir(), 'fritz-platform-'));
    const done = [];
    try {
      await platform.Class.prototype.didFinishLaunching.call({
        api: {
          user: { storagePath: () => storage },
          registerPlatformAccessories: () => {
            throw new Error('can not be created');
          },
        },
        config: {},
        devices: new Map(['new', 'a', 'b', 'c'].map((name) => [name, { name }])),
        accessories: ['a', 'b', 'c'].map((UUID) => ({ UUID })),
        setupAccessory: (accessory, device) => {
          if (device.name === 'b') throw new Error('broken');
          done.push(device.name);
        },
      });
    } finally {
      fs.rmSync(storage, { recursive: true, force: true });
    }
    assert.deepStrictEqual(done, ['a', 'c']);
  }
);

test(
  'typos in a manually edited config.json do not stop Homebridge',
  { skip: !installed && 'dependencies not installed' },
  async () => {
    const storage = fs.mkdtempSync(path.join(os.tmpdir(), 'fritz-platform-'));
    const { api } = createApi(storage);
    const warnings = [];
    const log = { info() {}, error() {}, warn: (text) => warnings.push(String(text)) };

    let Platform;
    require('../index.js')({
      platformAccessory: api.platformAccessory,
      registerPlatform: (...args) => (Platform = args[2]),
    });

    const config = {
      devices: [
        { active: true, name: 101, host: '192.0.2.1', port: 'abc', master: true, tr064: true },
        { active: true, name: 'Wrong host', host: '192.0.2.1:49000' },
        null,
      ],
      smarthome: { active: true, name: 'no list' },
      wol: ['PC'],
      childLock: [{ active: true, name: 'Kids', ips: '192.168.178.30' }],
      network: 'camera',
      callmonitor: true,
      extras: [],
      options: { polling: { timer: 'fast', exclude: 'lock' } },
      telegram: null,
    };

    try {
      const platform = new Platform(log, config, api);
      const devices = [...platform.devices.values()];
      assert.deepStrictEqual(
        devices.map((device) => device.name),
        ['101', 'Kids']
      );
      assert.strictEqual(devices[0].port, 49000);
      assert.deepStrictEqual(devices[1].ips, ['192.168.178.30']);
      assert.strictEqual(platform.polling.timer, 15);
      assert.deepStrictEqual(platform.polling.exclude, ['lock']);
      ['Wrong host', '"devices"', '"smarthome"', '"wol"', '"network"'].forEach((text) =>
        assert.ok(
          warnings.some((warning) => warning.includes(text)),
          `${text} is not reported`
        )
      );

      // rooms and automations would be lost, only because of a typo
      const removed = [];
      const accessory = { UUID: 'x', displayName: 'Outlet', context: {} };
      const launch = (settings) =>
        Platform.prototype.didFinishLaunching.call({
          api,
          config: settings,
          devices: new Map(),
          accessories: [accessory],
          removeAccessory: (item) => removed.push(item.displayName),
        });
      await launch(platform.config);
      assert.deepStrictEqual(removed, []);
      await launch({ ...platform.config, damaged: false });
      assert.deepStrictEqual(removed, ['Outlet']);
    } finally {
      fs.rmSync(storage, { recursive: true, force: true });
    }
  }
);
