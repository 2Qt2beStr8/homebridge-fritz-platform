'use strict';

// Problem sensor, templates and routines, and what the assistant suggests for groups and smoke detectors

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

const MINUTE = 60 * 1000;

const device = (ain, name, extra) => ({ ain, name, online: 1, battery: false, thermostat: false, ...extra });

test('problems: battery, valve and devices that are away', { skip }, () => {
  const { findProblems } = require('../src/accessories/status/status.problems');
  const devices = [
    device('1', 'Kitchen', { battery: { low: 1 }, thermostat: { error: 3 } }),
    device('2', 'Bath', { battery: { low: 0 }, thermostat: { error: 5 } }), // is being mounted
    device('3', 'Christmas', { online: 0 }),
    device('4 0', 'Hall', { online: 0 }),
  ];

  assert.deepStrictEqual([...findProblems(devices).keys()], ['battery:1', 'valve:1', 'offline:3', 'offline:4 0']);
  assert.deepStrictEqual([...findProblems(devices, ['christmas', '40']).keys()], ['battery:1', 'valve:1']);
  assert.match(findProblems(devices).get('battery:1'), /^"Kitchen" has a low battery/);
});

test('problems: only what lasts counts, and it stays after a restart', { skip }, () => {
  const { ProblemList } = require('../src/accessories/status/status.problems');
  let time = 1000;
  const logs = [];
  const log = { warn: (text) => logs.push(text), info: (text) => logs.push(text) };
  const list = new ProblemList([], { now: () => time, log });
  const away = new Map([['offline:1', '"A" is away']]);
  const empty = new Map([['battery:2', '"B" is empty']]);
  const at = (minutes, problems) => {
    time = 1000 + minutes * MINUTE;
    return list.update(problems);
  };

  assert.deepStrictEqual(at(0, away), []);
  assert.deepStrictEqual(at(29, away), []);
  assert.deepStrictEqual(at(30, away), ['offline:1']);
  assert.deepStrictEqual(at(35, away), ['offline:1']);
  assert.deepStrictEqual(at(36, new Map()), [], 'it is back');
  assert.deepStrictEqual(logs, ['"A" is away', 'Solved: "A" is away']);

  // a battery right at the limit
  assert.deepStrictEqual(at(40, empty), []);
  assert.deepStrictEqual(at(45, new Map()), []);
  assert.deepStrictEqual(at(46, empty), [], 'counted again from the start');
  assert.deepStrictEqual(at(56, empty), ['battery:2']);
  assert.deepStrictEqual(at(57, new Map()), ['battery:2']);
  assert.deepStrictEqual(at(60, empty), ['battery:2']);
  assert.strictEqual(logs.length, 3, 'only one message');

  const restarted = new ProblemList(['battery:2'], { now: () => time, log });
  assert.deepStrictEqual(restarted.update(empty), ['battery:2']);
});

test('templates and routines of the FRITZ!Box', { skip }, async () => {
  const Fritzbox = require('../src/lib/fritzbox/fritzbox');
  const { parseStringPromise } = require('xml2js');
  const answer = async (xml) => ({
    getSmarthomeList: () => parseStringPromise(xml, { explicitArray: false }),
  });

  const templates = await Fritzbox.prototype.getTemplates.call(
    await answer(
      '<templatelist version="1"><template identifier="tmp1"><name>Away</name><applymask /></template>' +
        '<template identifier="tmp2" autocreate="1"><name>own</name><applymask><hkr_summer /></applymask></template>' +
        '<template identifier="tmp3" autocreate="1"><name>Scenario</name><applymask><sub_templates /></applymask></template>' +
        '</templatelist>'
    )
  );
  assert.deepStrictEqual(templates, [
    { identifier: 'tmp1', name: 'Away' },
    { identifier: 'tmp3', name: 'Scenario' },
  ]);

  const routines = await Fritzbox.prototype.getRoutines.call(
    await answer(
      '<triggerlist version="1"><trigger identifier="trg1" active="0"><name>Night</name></trigger></triggerlist>'
    )
  );
  assert.deepStrictEqual(routines, [{ identifier: 'trg1', name: 'Night', active: false }]);

  await assert.rejects(Fritzbox.prototype.getTemplates.call(await answer('<html />')), /list of templates/);
  await assert.rejects(Fritzbox.prototype.getRoutines.call(await answer('<html />')), /list of routines/);
});

test('templates and routines: settings', { skip }, () => {
  const Config = require('../src/accessories/template/template.config');
  assert.deepStrictEqual(Config({ active: true, name: 'Away' }), {
    active: true,
    name: 'Away',
    type: 'template',
    subtype: 'template',
    identifier: 'Away',
  });
  assert.strictEqual(Config({ name: 'x', kind: 'routine', identifier: ' trg1 ' }).identifier, 'trg1');
  assert.strictEqual(Config({ name: 'x', kind: 'other' }).subtype, false);
});

test('templates and routines: failures are reported to HomeKit', { skip }, async (t) => {
  const { constructor: Handler } = require('../src/accessories/template/template.handler');
  const warnings = [];
  require('../src/utils/logger').configure({ info() {}, warn: (text) => warnings.push(text), error() {} }, {});

  let response = [200, '1'];
  const calls = [];
  const server = http.createServer((req, res) => {
    calls.push(new URL(req.url, 'http://box').searchParams);
    res.writeHead(response[0]);
    res.end(response[1]);
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  t.after(() => server.close());

  const { api } = createApi('/tmp');
  const make = (subtype, identifier) => {
    const accessory = new api.platformAccessory(identifier, identifier);
    accessory.context.config = { type: 'template', subtype, identifier };
    accessory.addService(api.hap.Service.Switch, identifier);
    return accessory;
  };
  const list = [{ identifier: 'tmp1', name: 'Away', active: true }];
  const handler = new Handler();
  const known = make('routine', 'Away');
  const unknown = make('template', 'Nope');
  Object.assign(handler, {
    api,
    accessories: [known, unknown],
    fritzbox: {
      getSid: async () => 'x',
      getWebOrigin: async () => `http://127.0.0.1:${server.address().port}`,
      getTemplates: async () => list,
      getRoutines: async () => list,
    },
  });
  const failed = (err) => err.hapStatus === -70402;

  await handler.refresh(['template', 'routine']);
  await handler.refresh(['template', 'routine']);
  assert.strictEqual(handler.characteristic(known).value, true);
  assert.strictEqual(warnings.filter((text) => String(text).includes('Nope')).length, 1, 'warned once');

  await assert.rejects(handler.set(true, unknown), failed);
  assert.strictEqual(calls.length, 0);

  // switching a template off sends nothing
  await handler.set(false, make('template', 'Away'));
  assert.strictEqual(calls.length, 0);

  response = [403, ''];
  await assert.rejects(handler.set(true, make('template', 'Away')), failed);
  response = [200, 'inval\n'];
  await assert.rejects(handler.set(false, known), failed);
  response = [200, '1\n'];
  await handler.set(false, known);
  assert.deepStrictEqual(
    ['switchcmd', 'ain', 'active'].map((name) => calls.at(-1).get(name)),
    ['settriggeractive', 'tmp1', '0']
  );
});

test('the assistant suggests groups, smoke detectors, templates and routines', { skip }, () => {
  const { compareDevices, addDevices } = require('../src/setup/devices');
  const none = { thermostat: false, switch: false, light: false, blind: false, button: false, powermeter: false };
  const found = {
    smarthome: [
      { ...none, ain: '1', name: 'Smoke', alert: { state: 0 }, unit: 516 },
      { ...none, ain: '2', name: 'Door', alert: { state: 0 }, unit: 513 },
    ],
    groups: [
      { ...none, ain: 'grp1', name: 'Heating', thermostat: {}, battery: { value: 80 } },
      { ...none, ain: 'grp2', name: 'Lamps', light: { brightness: 1, color: 1 } },
      { ...none, ain: 'grp3', name: 'Outlets', switch: {}, powermeter: {} },
    ],
    templates: [
      { identifier: 'tmp1', name: 'Away', kind: 'template' },
      { identifier: 'trg1', name: 'Night', kind: 'routine' },
    ],
    hosts: [],
  };

  // one group and one template are already there, by name
  const blocks = [
    {
      smarthome: [{ active: true, name: 'Lamps', group: true, accTypeGroup: 'lightbulb' }],
      templates: [{ active: true, name: 'Away' }],
    },
  ];
  const list = compareDevices(blocks, found);
  assert.deepStrictEqual(
    list.smarthome.map((item) => [item.name, item.type, item.group, item.configured]),
    [
      ['Smoke', 'smoke', false, false],
      ['Door', 'contact', false, false],
      ['Heating', 'thermostat', true, false],
      ['Lamps', 'lightbulb', true, true],
      ['Outlets', 'outlet', true, false],
    ]
  );
  assert.deepStrictEqual(
    list.templates.map((item) => [item.name, item.configured]),
    [
      ['Away', true],
      ['Night', false],
    ]
  );

  const { settings } = addDevices(blocks, {
    smarthome: list.smarthome.filter((item) => !item.configured),
    templates: list.templates.filter((item) => !item.configured),
  });
  assert.deepStrictEqual(settings[0].smarthome.at(-1), {
    active: true,
    name: 'Outlets',
    ain: 'grp3',
    group: true,
    accTypeGroup: 'switch',
    energy: true,
  });
  assert.deepStrictEqual(settings[0].templates.at(-1), {
    active: true,
    name: 'Night',
    kind: 'routine',
    identifier: 'trg1',
  });
  assert.ok(compareDevices(settings, found).smarthome.every((item) => item.configured));
});
