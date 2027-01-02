'use strict';

// Every kind of accessory with every option, the custom characteristics instead of switches, more than one router and
// accessories from the cache whose configuration was changed. platform.test.js covers the usual setup.

const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const net = require('node:net');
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
const PASSWORD = 'very-secret-password';

const element = (kind, ain, id, name, content) =>
  `<${kind} identifier="${ain}" id="${id}" functionbitmask="2944"><present>1</present><txbusy>0</txbusy>` +
  `<name>${name}</name>${content}</${kind}>`;
const battery = '<battery>70</battery><batterylow>1</batterylow>';
const temperature = (value) => `<temperature><celsius>${value}</celsius><offset>-10</offset></temperature>`;
const powermeter = '<powermeter><voltage>230000</voltage><power>46000</power><energy>1500</energy></powermeter>';
const level = (value) =>
  `<levelcontrol><level>${Math.round(value * 2.55)}</level><levelpercentage>${value}</levelpercentage></levelcontrol>`;
const green =
  '<colorcontrol supported_modes="5" current_mode="1"><hue>120</hue><saturation>255</saturation>' +
  '<temperature></temperature></colorcontrol>';
const key = (id, time) =>
  `<button identifier="b" id="${id}"><lastpressedtimestamp>${time}</lastpressedtimestamp></button>`;
const members = (...ids) => `<groupinfo><members>${ids.join(',')}</members></groupinfo>`;

test(
  'every accessory with every option',
  { skip: !installed && 'dependencies not installed (run npm ci)' },
  async (t) => {
    const storage = fs.mkdtempSync(path.join(os.tmpdir(), 'fritz-everything-'));
    const state = {
      pressed: 0,
      long: 0,
      lamp: 1,
      deflections: ['0', '1'],
      dns: 1,
      umts: 'fallback',
      wan: 'Connected',
      routine: 1,
    };
    const WLAN = 'urn:WLANConfiguration-com:serviceId:WLANConfiguration';

    const pages = {
      dectSet: () => '<input type="checkbox" name="dect_activ" checked>',
      led: () => JSON.stringify({ data: { ledSettings: { ledDisplay: '0' } } }),
      keyLo: () => JSON.stringify({ data: { keylock_checked: true } }),
      dnsSrv: () => JSON.stringify({ data: { vars: { ipv4: { userdns: { value: String(state.dns) } } } } }),
      mobile: () =>
        ['enabled', 'fallback', 'disabled']
          .map((v) => `<input type="radio" name="activation" value="${v}" ${v === state.umts ? 'checked' : ''}>`)
          .join(''),
    };

    const box = {
      services: {
        'urn:DeviceConfig-com:serviceId:DeviceConfig1': {
          'X_AVM-DE_CreateUrlSID': { 'NewX_AVM-DE_UrlSID': `sid=${SID}` },
          Reboot: {},
        },
        'urn:LanDeviceHosts-com:serviceId:Hosts1': {
          'X_AVM-DE_GetHostListPath': { 'NewX_AVM-DE_HostListPath': '/hosts.xml' },
        },
        [`${WLAN}1`]: {
          GetInfo: { NewEnable: 1 },
          SetEnable: {},
          'X_AVM-DE_GetWPSInfo': { 'NewX_AVM-DE_WPSStatus': 'active' },
          'X_AVM-DE_SetWPSEnable': {},
        },
        [`${WLAN}2`]: { GetInfo: { NewEnable: 0 }, SetEnable: {} },
        [`${WLAN}3`]: { GetInfo: { NewEnable: 1 }, SetEnable: {} },
        [`${WLAN}4`]: {
          GetInfo: { NewEnable: 1 },
          SetEnable: {},
          GetTotalAssociations: { NewTotalAssociations: 1 },
        },
        'urn:WANIPConnection-com:serviceId:WANIPConnection1': {
          GetInfo: { NewConnectionStatus: 'Connected', NewExternalIPAddress: '192.0.2.7', NewUptime: 93784 },
          ForceTermination: {},
        },
        'urn:WANPPPConnection-com:serviceId:WANPPPConnection1': {
          GetInfo: {
            get NewConnectionStatus() {
              return state.wan;
            },
            NewUserName: 'my-provider-account',
          },
          ForceTermination: {},
        },
        'urn:WANCIfConfig-com:serviceId:WANCommonInterfaceConfig1': {
          'X_AVM-DE_GetOnlineMonitor': {
            Newmax_ds: '31250000',
            Newmax_us: '5000000',
            Newds_current_bps: '125000,1,2',
            Newus_current_bps: '12500,1,2',
          },
        },
        'urn:X_VoIP-com:serviceId:X_VoIP1': {
          'X_AVM-DE_DialNumber': {},
          'X_AVM-DE_DialHangup': {},
          'X_AVM-DE_GetVoIPCommonCountryCode': { 'NewX_AVM-DE_LKZ': '49' },
          'X_AVM-DE_GetVoIPCommonAreaCode': { 'NewX_AVM-DE_OKZ': '941' },
        },
        'urn:X_AVM-DE_TAM-com:serviceId:X_AVM-DE_TAM1': { GetInfo: { NewEnable: 1 }, SetEnable: {} },
        'urn:X_AVM-DE_OnTel-com:serviceId:X_AVM-DE_OnTel1': {
          GetPhonebookList: { NewPhonebookList: '0' },
          GetPhonebook: { NewPhonebookName: 'Telefonbuch', NewPhonebookURL: '' },
          GetNumberOfDeflections: {
            get NewNumberOfDeflections() {
              return state.deflections.length;
            },
          },
          GetDeflection: { NewEnable: '0' },
          SetDeflectionEnable: {},
        },
      },
      reply: (action, body) =>
        action === 'GetDeflection'
          ? { NewEnable: state.deflections[/<NewDeflectionId>(\d+)</.exec(body)[1]] }
          : undefined,
      hosts: () =>
        '<List><Item><MACAddress>AA:BB:CC:DD:EE:FF</MACAddress><IPAddress>192.168.178.20</IPAddress>' +
        '<Active>1</Active><HostName>phone</HostName><InterfaceType>802.11</InterfaceType></Item></List>',
      smarthome: () =>
        `<devicelist>${[
          element(
            'device',
            '10000 1',
            16,
            'Outlet',
            `<switch><state>1</state></switch>${state.unknownPower ? '<powermeter><power></power></powermeter>' : powermeter}` +
              temperature(200)
          ),
          element(
            'device',
            '10000 2',
            17,
            'Radiator',
            `${battery}${temperature(190)}<hkr><tist>38</tist><tsoll>40</tsoll></hkr>`
          ),
          element(
            'device',
            '10000 3',
            18,
            'Radiator 2',
            `<battery>90</battery>${temperature(210)}<hkr><tist>42</tist><tsoll>40</tsoll></hkr>`
          ),
          element(
            'device',
            '10000 4',
            19,
            'Lamp',
            `<simpleonoff><state>${state.lamp}</state></simpleonoff>${level(60)}${green}`
          ),
          element('device', '10000 5', 20, 'Contact', `${battery}<alert><state>1</state></alert>`),
          element('device', '10000 6', 21, 'Smoke', `${battery}<alert><state>0</state></alert>`),
          element(
            'device',
            '10000 7',
            22,
            'Blind',
            `<etsiunitinfo><unittype>281</unittype></etsiunitinfo>${level(30)}`
          ),
          element(
            'device',
            '10000 8',
            23,
            'Dimmer',
            battery +
              temperature(205) +
              '<humidity><rel_humidity>51</rel_humidity></humidity>' +
              [state.pressed, 0, 0, 0].map((time, i) => key(i + 1, time)).join('')
          ),
          element('device', '10000 9', 24, 'Button', `${battery}${key(1, state.pressed)}${key(2, state.long)}`),
          element('group', 'grp1', 900, 'Outlets', `<switch><state>1</state></switch>${powermeter}${members(16)}`),
          element(
            'group',
            'grp2',
            901,
            'Mixed',
            '<simpleonoff><state>1</state></simpleonoff><switch><state>1</state></switch>' +
              powermeter +
              members(16, 19)
          ),
          element('group', 'grp3', 902, 'Lamps', `<simpleonoff><state>1</state></simpleonoff>${members(19)}`),
          element('group', 'grp4', 903, 'Heating', `<hkr><tist></tist><tsoll>254</tsoll></hkr>${members(17, 18)}`),
          element('group', 'grp5', 904, 'Mixed simple', `<switch><state>1</state></switch>${members(16, 19)}`),
        ].join('')}</devicelist>`,
      aha: {
        gettemplatelistinfos: () =>
          '<templatelist version="1"><template identifier="tmp1"><name>Holiday</name><applymask /></template>' +
          '<template identifier="tmp2" autocreate="1"><name>Hidden</name><applymask /></template></templatelist>',
        gettriggerlistinfos: () =>
          `<triggerlist version="1"><trigger identifier="trg1" active="${state.routine}"><name>Night light</name></trigger></triggerlist>`,
      },
      lua: (page) =>
        page.get('oldpage') === '/fon_devices/edit_dect_ring_block.lua'
          ? '<input type="checkbox" name="nightsetting" checked>'
          : (pages[page.get('page')] || (() => '{}'))(),
      phonebook: () => '<phonebooks><phonebook></phonebook></phonebooks>',
    };

    const fake = await startFritzbox(box);
    const { GetPhonebook } = box.services['urn:X_AVM-DE_OnTel-com:serviceId:X_AVM-DE_OnTel1'];
    GetPhonebook.NewPhonebookURL = `http://127.0.0.1:${fake.port}/phonebook.xml`;

    const http = require('node:http');
    const realRequest = http.request;
    http.request = (target, ...args) => {
      if (target instanceof URL && target.port === '') target.port = fake.port;
      return realRequest(target, ...args);
    };

    const sockets = [];
    const phoneLine = net.createServer((socket) => sockets.push(socket.on('error', () => {})));
    await new Promise((resolve) => phoneLine.listen(0, '127.0.0.1', resolve));

    t.after(() => {
      require('../src/lib/callmonitor').stop();
      http.request = realRequest;
      sockets.forEach((socket) => socket.destroy());
      phoneLine.close();
      fake.server.closeAllConnections();
      fake.server.close();
      fs.rmSync(storage, { recursive: true, force: true });
    });

    const { api, problems } = createApi(storage);
    const logs = [];
    const log = {};
    ['info', 'warn', 'error', 'debug'].forEach(
      (name) => (log[name] = (text) => logs.push({ level: name, text: String((text && text.stack) || text) }))
    );

    const router = (settings) => ({
      active: true,
      host: '127.0.0.1',
      port: fake.port,
      username: 'u',
      password: PASSWORD,
      tr064: true,
      ssl: false,
      ...settings,
    });
    const all = { temperature: true, humidity: true, battery: true };

    const config = {
      platform: 'FritzPlatform',
      debug: true,
      devices: [
        router({
          name: 'Box',
          master: true,
          connection: 'dsl',
          wifiUnits: 3,
          options: Object.fromEntries(
            'wifi_2ghz wifi_5ghz wifi_guest wps dect aw deflection led lock broadband reconnect'
              .split(' ')
              .map((name) => [name, 'characteristic'])
          ),
        }),
        router({ name: 'Cable', connection: 'cable', options: { reconnect: 'switch', lock: 'switch', wps: 'switch' } }),
        router({ name: 'Repeater', connection: 'repeater', readOnly: true, options: { led: 'switch' } }),
      ],
      presence: [{ active: true, name: 'Phone', address: '192.168.178.20', accType: 'motion' }],
      smarthome: [
        { active: true, name: 'Outlet', ain: '10000 1', accType: 'switch', energy: true, startValue: 10 },
        { active: true, name: 'Plain switch', ain: '10000 1', accType: 'switch', readOnly: true, temperature: true },
        { active: true, name: 'Radiator', ain: '10000 2', accType: 'thermostat', battery: true, window: true },
        { active: true, name: 'Radiator 2', ain: '10000 3', accType: 'thermostat', boost: true, boostMinutes: 15 },
        { active: true, name: 'Lamp', ain: '10000 4', accType: 'lightbulb', color: true },
        { active: true, name: 'Contact', ain: '10000 5', accType: 'contact', battery: true },
        { active: true, name: 'Smoke', ain: '10000 6', accType: 'smoke', battery: true },
        { active: true, name: 'Blind', ain: '10000 7', accType: 'blind' },
        { active: true, name: 'Dimmer', ain: '10000 8', accType: 'button', buttons: 4, ...all },
        { active: true, name: 'Button', ain: '10000 9', accType: 'button', buttons: 1, longPress: true, battery: true },
        { active: true, name: 'Window', ain: '10000 2', accType: 'window', battery: true },
        { active: true, name: 'Outlets', group: true, accTypeGroup: 'switch', energy: true },
        { active: true, name: 'Lamps', group: true, accTypeGroup: 'lightbulb', brightness: true, color: true },
        { active: true, name: 'Heating', group: true, accTypeGroup: 'thermostat', battery: true },
        {
          active: true,
          name: 'Mixed',
          group: true,
          accTypeGroup: 'switch-lightbulb',
          energy: true,
          color: true,
          temperature: true,
        },
        { active: true, name: 'Mixed simple', group: true, accTypeGroup: 'switch-lightbulb', brightness: true },
      ],
      templates: [
        { active: true, name: 'Holiday', kind: 'template' },
        { active: true, name: 'Lights at night', kind: 'routine', identifier: 'Night light' },
      ],
      callmonitor: { active: true, group: true, ip: '127.0.0.1', port: phoneLine.address().port },
      extras: {
        alarm: { active: true, accType: 'characteristic', telNr: '**9' },
        wakeup: { active: true, accType: 'characteristic', internNr: '**620' },
        ringlock: { active: true, accType: 'characteristic', DECTphones: 2, start: '22:00', end: '06:30' },
        phoneBook: { active: true, accType: 'characteristic' },
        dnsServer: { active: true, accType: 'characteristic', preferredDns: '1.1.1.1', alternateDns: '1.0.0.1' },
        fallbackInternet: { active: true, accType: 'characteristic', provider: 'x', onState: 2, offState: 4 },
      },
      options: {
        polling: { timer: 0.2, timerSmarthomeButtons: 0.2 },
        presence: { anyone: true, guest: true, accType: 'motion' },
        status: { problem: true },
      },
    };

    let Platform;
    require('../index.js')({
      platformAccessory: api.platformAccessory,
      registerPlatform: (...args) => (Platform = args[2]),
    });
    const platform = new Platform(log, config, api);
    const { Service, Characteristic } = api.hap;

    // from the cache: configured in another way when Homebridge was started the last time
    const { UUIDgenerate } = require('../src/utils/utils');
    const cached = (name, subtype) => {
      const accessory = new api.platformAccessory(name, UUIDgenerate(name));
      accessory.context.config = { type: 'smarthome', subtype };
      api.registered.push(accessory);
      platform.configureAccessory(accessory);
      return accessory;
    };
    const wasThermostat = cached('Contact', 'smarthome-thermostat');
    wasThermostat.addService(Service.HeaterCooler, 'Contact', 'smarthome-thermostat');
    const wasCooling = cached('Radiator 2', 'smarthome-thermostat');
    wasCooling.addService(Service.HeaterCooler, 'Radiator 2', 'smarthome-thermostat');
    wasCooling
      .getService(Service.HeaterCooler)
      .getCharacteristic(Characteristic.CurrentHeaterCoolerState)
      .updateValue(3);
    const hadFourButtons = cached('Button', 'smarthome-button');
    [1, 2, 3, 4].forEach((i) =>
      hadFourButtons.addService(Service.StatelessProgrammableSwitch, 'Button', `smarthome-button-${i}`)
    );
    const hadPowerMeter = cached('Plain switch', 'smarthome-switch');
    hadPowerMeter.addService(Service.Outlet, 'Plain switch', 'smarthome-switch');
    hadPowerMeter.addService(new Service('History', 'E863F007-079E-48FF-8F27-9C2605A29F52'));
    const unchanged = cached('Smoke', 'smarthome-smoke');
    const smokeService = unchanged.addService(Service.SmokeSensor, 'Smoke', 'smarthome-smoke');

    api.emit('didFinishLaunching');
    await until(() => api.registered.length > 20, 'accessories');

    const acc = (name) => {
      const accessory = api.registered.find((a) => a.displayName === name);
      assert.ok(accessory, `${name} is missing`);
      return accessory;
    };
    const char = (name, service, characteristic) =>
      acc(name).getService(Service[service]).getCharacteristic(Characteristic[characteristic]);
    const value = (...args) => char(...args).value;
    const expect = (name, service, characteristic, wanted) =>
      until(() => value(name, service, characteristic) === wanted, `${name} ${characteristic} = ${wanted}`).catch(
        (err) => {
          throw new Error(`${err.message}, but it is ${value(name, service, characteristic)}`);
        }
      );

    await t.test('custom characteristics of the router', async () => {
      await expect('Box', 'Switch', 'WifiTwo', true);
      await expect('Box', 'Switch', 'WifiFive', true);
      await expect('Box', 'Switch', 'WifiGuest', true);
      await expect('Box', 'Switch', 'WifiWPS', true);
      await expect('Box', 'Switch', 'DECT', true);
      await expect('Box', 'Switch', 'AnsweringMachine', true);
      await expect('Box', 'Switch', 'DeviceLED', true);
      await expect('Box', 'Switch', 'DeviceLock', true);
      await expect('Box', 'Switch', 'RingLock', true);
      await expect('Box', 'Switch', 'DNSServer', true);
      await expect('Box', 'Switch', 'FallbackInternet', true);
      await expect('Box', 'Switch', 'Download', '250.00 Mbit/s');
      await expect('Box', 'Switch', 'Upload', '40.00 Mbit/s');
      await expect('Box', 'Switch', 'CurrentDownload', '1.00 Mbit/s');
      await expect('Box', 'Switch', 'CurrentUpload', '0.10 Mbit/s');
      await expect('Box', 'Switch', 'PublicIp', '192.0.2.7');
      await expect('Box', 'Switch', 'OnlineTime', '1d 2h 3m');
    });

    await t.test('call deflection is on as long as one of them is active', async () => {
      await expect('Box', 'Switch', 'Deflection', true);
      state.deflections = ['0', '0'];
      await expect('Box', 'Switch', 'Deflection', false);
      state.deflections = [];
      await wait(300);
      assert.strictEqual(value('Box', 'Switch', 'Deflection'), false);
      state.deflections = ['1'];
      await expect('Box', 'Switch', 'Deflection', true);
    });

    await t.test('more routers', async () => {
      await expect('Cable', 'Switch', 'On', true);
      await expect('Cable Lock', 'Switch', 'On', true);
      await expect('Cable Wps', 'Switch', 'On', true);
      await expect('Repeater', 'Switch', 'On', true);
      await expect('Repeater Led', 'Switch', 'On', true);
      state.wan = 'Disconnected';
      await expect('Box', 'Switch', 'On', false);
      state.wan = 'Connected';
      await expect('Box', 'Switch', 'On', true);
    });

    await t.test('smart home devices', async () => {
      await expect('Outlet', 'Outlet', 'On', true);
      await expect('Outlet', 'Outlet', 'CurrentConsumption', 46);
      await expect('Outlet', 'Outlet', 'Amperes', 0.2);
      await expect('Outlet', 'Outlet', 'OutletInUse', true);
      await until(() => acc('Outlet').context.started === true, 'start value');
      await expect('Plain switch', 'Switch', 'On', true);
      await expect('Plain switch Temperature', 'TemperatureSensor', 'CurrentTemperature', 20);
      await expect('Radiator', 'HeaterCooler', 'CurrentTemperature', 19);
      await expect('Radiator', 'HeaterCooler', 'ValvePosition', 20);
      await expect('Radiator', 'HeaterCooler', 'CurrentHeaterCoolerState', 2);
      await expect('Radiator 2', 'HeaterCooler', 'CurrentHeaterCoolerState', 1);
      await expect('Radiator', 'Battery', 'StatusLowBattery', 1);
      await expect('Contact', 'ContactSensor', 'ContactSensorState', 1);
      await expect('Contact', 'Battery', 'BatteryLevel', 70);
      await expect('Smoke', 'Battery', 'BatteryLevel', 70);
      await expect('Smoke', 'SmokeSensor', 'SmokeDetected', 0);
      await expect('Blind', 'WindowCovering', 'CurrentPosition', 70);
      await expect('Lamp', 'Lightbulb', 'On', true);
      await expect('Lamp', 'Lightbulb', 'Brightness', 60);
      await expect('Lamp', 'Lightbulb', 'Hue', 120);
      await expect('Lamp', 'Lightbulb', 'Saturation', 100);
      await expect('Dimmer Temperature', 'TemperatureSensor', 'CurrentTemperature', 20.5);
      await expect('Dimmer Humidity', 'HumiditySensor', 'CurrentRelativeHumidity', 51);
      await expect('Dimmer', 'Battery', 'BatteryLevel', 70);
      await expect('Window', 'ContactSensor', 'ContactSensorState', 0);
    });

    await t.test('smart home groups', async () => {
      await expect('Outlets', 'Outlet', 'CurrentConsumption', 46);
      await expect('Lamps', 'Lightbulb', 'On', true);
      await expect('Lamps', 'Lightbulb', 'Brightness', 60);
      await expect('Lamps', 'Lightbulb', 'Hue', 120);
      await expect('Heating', 'HeaterCooler', 'CurrentTemperature', 20);
      await expect('Heating', 'HeaterCooler', 'HeatingThresholdTemperature', 28);
      await expect('Heating', 'Battery', 'BatteryLevel', 80);
      await expect('Heating', 'Battery', 'StatusLowBattery', 1);
      await expect('Mixed', 'Outlet', 'On', true);
      await expect('Mixed', 'Lightbulb', 'On', true);
      await expect('Mixed', 'Lightbulb', 'Brightness', 60);
      await expect('Mixed', 'TemperatureSensor', 'CurrentTemperature', 20);
      await expect('Mixed simple', 'Switch', 'On', true);
      await expect('Mixed simple', 'Lightbulb', 'On', true);
      state.unknownPower = true;
      state.lamp = 0;
      await expect('Mixed simple', 'Lightbulb', 'On', false);
      await expect('Outlet', 'Outlet', 'CurrentConsumption', 46); // the last value, not 0
      await expect('Outlet', 'Outlet', 'TotalConsumption', 1.5);
      state.unknownPower = false;
      state.lamp = 1;
    });

    await t.test('templates, routines, boost and the problem sensor', async () => {
      const sent = (command) => fake.calls.filter((c) => c.action === command).map((c) => new URL(c.url, 'http://box'));

      await expect('Lights at night', 'Switch', 'On', true);
      assert.strictEqual(value('Holiday', 'Switch', 'On'), false);

      await char('Holiday', 'Switch', 'On').setHandler(true);
      assert.strictEqual(sent('applytemplate').pop().searchParams.get('ain'), 'tmp1');
      await expect('Holiday', 'Switch', 'On', false);

      await char('Lights at night', 'Switch', 'On').setHandler(false);
      assert.strictEqual(sent('settriggeractive').pop().searchParams.get('active'), '0');
      assert.strictEqual(sent('settriggeractive').pop().searchParams.get('ain'), 'trg1');

      const before = Math.floor(Date.now() / 1000);
      await char('Radiator 2 Boost', 'Switch', 'On').setHandler(true);
      const boost = sent('sethkrboost').pop().searchParams;
      assert.strictEqual(boost.get('ain'), '100003');
      const seconds = Number(boost.get('endtimestamp')) - before;
      assert.ok(seconds >= 900 && seconds <= 902, `${seconds} seconds`);
      await char('Radiator 2 Boost', 'Switch', 'On').setHandler(false);
      assert.strictEqual(sent('sethkrboost').pop().searchParams.get('endtimestamp'), '0');

      // a low battery only counts after some minutes
      await expect('Box Problem', 'ContactSensor', 'ContactSensorState', 0);
    });

    await t.test('presence with motion sensors', async () => {
      await expect('Phone', 'MotionSensor', 'MotionDetected', true);
      await expect('Anyone', 'MotionSensor', 'MotionDetected', true);
      await expect('Guest', 'MotionSensor', 'MotionDetected', true);
    });

    await t.test('buttons', async () => {
      const events = [];
      const listen = (name, subtype) =>
        (acc(name)
          .getServiceById(Service.StatelessProgrammableSwitch, subtype)
          .getCharacteristic(Characteristic.ProgrammableSwitchEvent).updateValue = (v) =>
          events.push(`${subtype} ${v}`));
      listen('Button', 'smarthome-button-1');
      listen('Dimmer', 'smarthome-button-2');
      await until(() => acc('Button').context.lastpressedLong === 0, 'first poll');
      await until(() => acc('Dimmer').context.lastpressedTopRight === 0, 'first poll');
      state.pressed = 1700000000;
      await until(() => events.length === 2, 'short press');
      state.long = 1700000001;
      await until(() => events.length === 3, 'long press');
      assert.deepStrictEqual(events.slice(0, 2).sort(), ['smarthome-button-1 0', 'smarthome-button-2 0']);
      assert.strictEqual(events[2], 'smarthome-button-1 2');
    });

    await t.test('two calls at the same time', async () => {
      await until(() => sockets.length === 1, 'call monitor');
      const calls = () => logs.filter((l) => /Call disconnected/.test(l.text)).map((l) => l.text);
      sockets[0].write('26.12.26 12:00:00;RING;0;0941111;222;SIP0;\r\n');
      await expect('Callmonitor', 'ContactSensor', 'ContactSensorState', 1);
      await expect('Callmonitor', 'ContactSensor', 'Caller', '0941111');
      sockets[0].write('26.12.26 12:00:05;RING;1;0941333;222;SIP0;\r\n');
      await expect('Callmonitor', 'ContactSensor', 'Caller', '0941333');
      sockets[0].write('26.12.26 12:00:10;DISCONNECT;0;0;\r\n');
      await until(() => calls().length === 1, 'end of the first call');
      assert.match(calls()[0], /0941111/, 'the right number is reported');
      assert.strictEqual(value('Callmonitor', 'ContactSensor', 'ContactSensorState'), 1, 'the second call is active');
      sockets[0].write('26.12.26 12:00:20;DISCONNECT;1;0;\r\n');
      await expect('Callmonitor', 'ContactSensor', 'ContactSensorState', 0);
      assert.match(calls()[1], /0941333/);
    });

    await t.test('every switch and slider sends its command', async () => {
      const send = async (name, service, characteristic, v, action, content) => {
        const before = fake.calls.length;
        await char(name, service, characteristic).setHandler(v);
        await until(
          () =>
            fake.calls
              .slice(before)
              .some(
                (c) => c.action === action && (!content || content.test(`${c.body || ''}${c.url || ''}${c.page || ''}`))
              ),
          `${name} ${characteristic} ${v} -> ${action} ${content || ''}`
        );
      };

      for (const on of [false, true]) {
        const bit = on ? 1 : 0;
        await send('Box', 'Switch', 'WifiTwo', on, 'SetEnable', new RegExp(`NewEnable>(${on}|${bit})<`));
        await send('Box', 'Switch', 'WifiFive', on, 'SetEnable');
        await send('Box', 'Switch', 'WifiGuest', on, 'SetEnable');
        await send('Box', 'Switch', 'WifiWPS', on, 'X_AVM-DE_SetWPSEnable', new RegExp(`>${bit}<`));
        await send('Box', 'Switch', 'DECT', on, 'data.lua', /dect_settings/);
        await send('Box', 'Switch', 'AnsweringMachine', on, 'SetEnable', /NewIndex/);
        await send('Box', 'Switch', 'Deflection', on, 'SetDeflectionEnable', new RegExp(`NewEnable>${bit}<`));
        await send('Box', 'Switch', 'DeviceLED', on, 'data.lua', new RegExp(`ledDisplay=${on ? 0 : 2}`));
        await send('Box', 'Switch', 'DeviceLock', on, 'data.lua', new RegExp(`keylock_enabled=${bit}`));
        await send('Box', 'Switch', 'RingLock', on, 'data.lua', on ? /starthh=22&startmm=00&endhh=06/ : /idx=2/);
        await send('Box', 'Switch', 'DNSServer', on, 'data.lua', new RegExp(`ipv4_use_user_dns=${bit}`));
        await send(
          'Box',
          'Switch',
          'FallbackInternet',
          on,
          'data.lua',
          on ? /activation=fallback/ : /activation=disabled/
        );
        await send('Mixed', 'Outlet', 'On', on, on ? 'setswitchon' : 'setswitchoff', /ain=grp2/);
        await send('Lamps', 'Lightbulb', 'On', on, 'setsimpleonoff', new RegExp(`onoff=${bit}`));
      }

      await send('Box', 'Switch', 'DialAlarm', true, 'X_AVM-DE_DialNumber', /\*\*9/);
      await send('Box', 'Switch', 'DialAlarm', false, 'X_AVM-DE_DialHangup');
      await send('Box', 'Switch', 'WakeUp', true, 'X_AVM-DE_DialNumber', /\*\*620/);
      await send('Box', 'Switch', 'WakeUp', false, 'X_AVM-DE_DialHangup');
      await send('Box', 'Switch', 'PhoneBook', true, 'GetPhonebook');
      await send('Box', 'Switch', 'Reconnect', true, 'ForceTermination');
      await send('Cable Reconnect', 'Switch', 'On', true, 'ForceTermination');
      await send('Lamp', 'Lightbulb', 'Brightness', 40, 'setlevelpercentage', /level=40/);
      await send('Lamp', 'Lightbulb', 'ColorTemperature', 153, 'setcolortemperature', /temperature=6500/);
      await send('Lamp', 'Lightbulb', 'Saturation', 80, 'setcolor', /hue=\d+&saturation=\d+/);
      await send('Mixed', 'Lightbulb', 'ColorTemperature', 370, 'setcolortemperature', /temperature=2700/);
      await send('Mixed', 'Lightbulb', 'Saturation', 10, 'setcolor');
      await send('Mixed simple', 'Lightbulb', 'Brightness', 5, 'setlevelpercentage', /ain=grp5.*level=5/);
      await send('Blind', 'WindowCovering', 'TargetPosition', 25, 'setlevelpercentage', /level=75/);
      await send('Heating', 'HeaterCooler', 'Active', 0, 'sethkrtsoll', /param=253/);
      await send('Heating', 'HeaterCooler', 'Active', 1, 'sethkrtsoll', /param=56/);
      await send('Heating', 'HeaterCooler', 'CoolingThresholdTemperature', 21.5, 'sethkrtsoll', /param=43/);
    });

    await t.test('"read only" sends nothing', async () => {
      const before = fake.calls.length;
      await char('Plain switch', 'Switch', 'On').setHandler(false);
      await char('Repeater', 'Switch', 'On').setHandler(false);
      const sent = fake.calls.slice(before).filter((c) => /setswitch|Reboot/.test(c.action));
      assert.deepStrictEqual(sent, []);
    });

    await t.test('accessories from the cache are adapted to the new configuration', () => {
      assert.strictEqual(wasThermostat.getService(Service.HeaterCooler), undefined, 'service of the old type');
      assert.ok(wasThermostat.getService(Service.ContactSensor));
      const keys = hadFourButtons.services.filter((s) => s.UUID === Service.StatelessProgrammableSwitch.UUID);
      assert.deepStrictEqual(
        keys.map((s) => s.subtype),
        ['smarthome-button-1']
      );
      assert.deepStrictEqual(
        hadPowerMeter.services.slice(1).map((s) => s.UUID),
        [Service.Switch.UUID],
        'outlet and its history'
      );
      assert.strictEqual(unchanged.getService(Service.SmokeSensor), smokeService, 'an unchanged accessory is kept');
    });

    await t.test('nothing secret is stored or logged', () => {
      const stored = JSON.stringify(api.registered.map((a) => a.context));
      assert.ok(!stored.includes(PASSWORD), 'the password must not be written to the accessory cache');
      const text = logs.map((l) => l.text).join('\n');
      [PASSWORD, SID, 'my-provider-account'].forEach((secret) =>
        assert.ok(!text.includes(secret), `"${secret}" is in the log`)
      );
    });

    await t.test('no errors and no invalid values', async () => {
      await wait(500);
      assert.deepStrictEqual([...new Set(logs.filter((l) => /error|warn/.test(l.level)).map((l) => l.text))], []);
      assert.deepStrictEqual([...new Set(problems)], []);
    });
  }
);
