'use strict';

// Setup assistant in the plugin settings: search, login check and the new entry in the settings

const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { fork } = require('node:child_process');

const { startLoginBox, useWebPort } = require('./helpers/login-box');

const root = path.join(__dirname, '..');
const installed = (() => {
  try {
    ['xml2js', 'xmlbuilder', 'fs-extra', 'debug'].forEach((name) => require.resolve(name));
    return true;
  } catch {
    return false;
  }
})();
const options = { skip: !installed && 'dependencies not installed (run npm ci)' };

const load = () => ({
  ...require('../src/setup/box'),
  ...require('../src/setup/check'),
  ...require('../src/setup/search'),
  ...require('../src/setup/settings'),
});

const withBox = async (settings, action) => {
  const box = await startLoginBox(settings);
  const restore = useWebPort(box.port);
  try {
    return await action(box, { host: '127.0.0.1', port: box.port });
  } finally {
    restore();
    box.server.close();
    box.server.closeAllConnections();
  }
};

const code = (expected) => (err) => {
  assert.strictEqual(err.code, expected, err.stack);
  return true;
};

test('a FRITZ!Box tells its model without a login', options, async () => {
  const { describe } = load();

  await withBox({}, async (_, { host, port }) => {
    const box = await describe(` http://${host}/ `, port);
    assert.deepStrictEqual(box, {
      host,
      port,
      id: 'uuid:739f2409-bccb-40e7-8e6c-001122334455',
      name: 'FRITZ!Box 7690',
      model: 'FRITZ!Box 7690',
      version: '8.20',
      kind: 'box',
      connection: 'dsl',
      wifiUnits: 2,
      locked: false,
    });
  });

  await withBox({ model: 'FRITZ!Box 6690 Cable', name: 'Keller', wifi: 4 }, async (_, { host, port }) => {
    const box = await describe(host, port);
    assert.deepStrictEqual([box.name, box.connection, box.wifiUnits], ['Keller', 'cable', 3]);
  });

  await withBox({ model: 'FRITZ!Repeater 3000 AX', manufacturer: 'FRITZ!' }, async (_, { host, port }) => {
    const box = await describe(host, port);
    assert.deepStrictEqual([box.kind, box.connection], ['repeater', 'repeater']);
  });
});

test('other devices, wrong addresses and a switched off access are recognized', options, async () => {
  const { describe } = load();

  await withBox({ model: 'Other Router', name: 'Router', manufacturer: 'Somebody' }, async (_, { host, port }) => {
    await assert.rejects(describe(host, port), code('unknown'));
  });

  await withBox({ tr064: false }, async (_, { host, port }) => {
    const box = await describe(host, port);
    assert.strictEqual(box.locked, true);
    assert.strictEqual(box.model, 'FRITZ!Box 7690');
    await assert.rejects(load().checkConnection({ host, port, username: 'a', password: 'b' }), code('locked'));
  });

  await assert.rejects(describe('not an address'), code('address'));
  await assert.rejects(describe(''), code('address'));
  const { server, port } = await startLoginBox();
  await new Promise((resolve) => server.close(resolve));
  await assert.rejects(describe('127.0.0.1', port), code('unreachable'));
});

test('the users of the FRITZ!Box can be listed', options, async () => {
  const { listUsers } = load();
  const list = (users) => withBox({ users }, (_, { host }) => listUsers(host));

  assert.deepStrictEqual(await list('<User>anna</User><User last="1">homebridge</User>'), {
    users: ['anna', 'homebridge'],
    last: 'homebridge',
    blockTime: 0,
  });
  assert.deepStrictEqual((await list('<User last="1">fritz1234</User>')).users, ['fritz1234']);
  assert.deepStrictEqual((await list('')).users, []);
  assert.deepStrictEqual((await list(null)).users, [], 'the list is switched off');
  assert.deepStrictEqual((await listUsers('')).users, []);
});

test('the search finds every FRITZ!Box once and always contains the devices from the settings', options, async () => {
  const { search } = load();

  await withBox({}, async (_, { host, port }) => {
    const settings = [{ index: 1, name: 'Mine', host: 'http://127.0.0.1/', port }];
    const found = await search(settings, async () => ['127.0.0.1', '127.0.0.1']);
    assert.strictEqual(found.length, 1);
    assert.strictEqual(found[0].host, host);
    assert.deepStrictEqual(found[0].configured, { index: 1, name: 'Mine' });
  });

  const [offline] = await search([{ index: 0, name: 'Away', host: '127.0.0.1', port: 1 }], async () => []);
  assert.strictEqual(offline.offline, true);
  assert.strictEqual(offline.name, 'Away');
  assert.deepStrictEqual(await search([], async () => []), []);
});

test('only addresses of the home network are asked', options, () => {
  const { isPrivate, firstAddress } = load();

  ['192.168.178.1', '10.0.0.1', '172.16.0.1', '172.31.255.1', '169.254.1.1'].forEach((ip) =>
    assert.ok(isPrivate(ip), ip)
  );
  ['45.76.93.104', '172.32.0.1', '8.8.8.8', 'fe80::1', '', 'x'].forEach((ip) => assert.ok(!isPrivate(ip), ip));
  assert.strictEqual(firstAddress({ address: '192.168.178.28', netmask: '255.255.255.0' }), '192.168.178.1');
  assert.strictEqual(firstAddress({ address: '10.1.7.20', netmask: '255.255.248.0' }), '10.1.0.1');
});

test('the connection test checks login and rights', options, async () => {
  const { checkConnection } = load();
  const login = { username: 'homebridge', password: 'TopSecret1', ssl: true };
  const check = (settings, extra) =>
    withBox(settings, (_, address) => checkConnection({ ...address, ...login, ...extra }));

  assert.deepStrictEqual(await check(), { settings: true, smarthome: true, devices: 1 });
  assert.deepStrictEqual(await check({ rights: ['settings'] }), { settings: true, smarthome: false, devices: 0 });
  assert.deepStrictEqual(await check({ rights: ['smarthome'] }), { settings: false, smarthome: true, devices: 1 });
  assert.deepStrictEqual(await check({ model: 'FRITZ!Repeater 1200' }), {
    settings: true,
    smarthome: null,
    devices: 0,
  });
  assert.deepStrictEqual(await check({ model: 'FRITZ!Powerline 510E', wifi: 0 }), {
    settings: true,
    smarthome: null,
    devices: 0,
  });

  await withBox({}, async (box, address) => {
    await assert.rejects(checkConnection({ ...address, ...login, password: 'wrong' }), code('login'));
    assert.strictEqual(box.wrongLogins, 1, 'a wrong password is only tried once, or the box blocks the login longer');
  });

  await withBox({ blockTime: 32 }, async (box, address) => {
    await assert.rejects(checkConnection({ ...address, ...login }), (err) => code('wait')(err) && err.detail === '32');
    assert.ok(!box.requests.some((request) => request.startsWith('POST')), 'no login while the box blocks it');
  });
});

test('a new FRITZ!Box is added and nothing else changes', options, () => {
  const { addBox, toName } = load();
  const box = { host: '192.168.178.1', port: 49000, name: 'FRITZ!Box 7690', connection: 'cable', wifiUnits: 3 };
  const login = { username: 'homebridge', password: 'TopSecret1' };

  const first = addBox([], { box, ...login, guestWifi: true });
  assert.deepStrictEqual(first, {
    name: 'FritzBox 7690',
    settings: [
      {
        platform: 'FritzPlatform',
        name: 'FritzPlatform',
        devices: [
          {
            active: true,
            name: 'FritzBox 7690',
            host: '192.168.178.1',
            port: 49000,
            ...login,
            connection: 'cable',
            master: true,
            ssl: true,
            tr064: true,
            wifiUnits: 3,
            hide: true,
            options: { wifi_guest: 'switch' },
          },
        ],
      },
    ],
  });

  // the complete example with a child bridge
  const [example] = JSON.parse(fs.readFileSync(path.join(root, 'example', 'example-config.json'), 'utf8')).platforms;
  const blocks = [
    { ...example, _bridge: { username: '0E:AA:BB:CC:DD:EE' } },
    { platform: 'FritzPlatform', x: 1 },
  ];
  const before = JSON.stringify(blocks);
  const repeater = { host: '192.168.178.77', name: 'FRITZ!Repeater 3000', connection: 'repeater' };
  const { settings } = addBox(blocks, { box: repeater, ...login, showBox: true });
  const added = settings[0].devices.pop();
  assert.strictEqual(JSON.stringify(settings), before, 'everything else stays the same');
  assert.strictEqual(JSON.stringify(blocks), before);
  assert.deepStrictEqual([added.master, added.hide, added.connection], [false, false, 'repeater']);
  assert.strictEqual(added.options, undefined);

  // names and the empty entry of the form
  const taken = [
    { devices: [{ active: true }, 5], wol: [{ name: 'FritzBox 7690' }], presence: [{ name: 'FritzBox 7690 2' }] },
  ];
  const named = addBox(taken, { box, ...login });
  assert.strictEqual(named.name, 'FritzBox 7690 3');
  assert.strictEqual(named.settings[0].devices.length, 2);
  assert.strictEqual(named.settings[0].devices[1], 5);
  assert.strictEqual(toName(' "Büro" / Dachgeschoß! '), 'Büro Dachgeschoß');
  assert.strictEqual(toName('!'), 'FritzBox');

  // refused
  assert.throws(
    () => addBox(first.settings, { box: { ...box, host: 'http://192.168.178.1/' }, ...login }),
    code('exists')
  );
  assert.throws(() => addBox([{ devices: {} }], { box, ...login }), code('settings'));
  assert.throws(() => addBox([], { box: {}, ...login }), code('address'));
});

test('a device from the settings is tested with its saved login', options, () => {
  const { getLogin, listConfigured } = load();
  const blocks = [
    { devices: [null, { name: 1, host: 'http://fritz.box/', port: 49000, username: 'u', password: 'p' }, {}] },
  ];

  assert.deepStrictEqual(listConfigured(blocks), [{ index: 1, name: '1', host: 'fritz.box', port: 49000 }]);
  assert.deepStrictEqual(getLogin(blocks, 1), {
    host: 'http://fritz.box/',
    port: 49000,
    username: 'u',
    password: 'p',
    ssl: false,
  });
  [undefined, null, [], [null], [{}], [{ devices: 'x' }]].forEach((value) =>
    assert.deepStrictEqual(listConfigured(value), [])
  );
});

test('the plugin accepts the new entry', options, () => {
  const { addBox } = load();
  const RouterConfig = require('../src/accessories/router/router.config');
  const box = { host: '192.168.178.1', name: 'FRITZ!Box 7690', connection: 'dsl', wifiUnits: 2 };
  const { settings } = addBox([], { box, username: 'u', password: 'p', guestWifi: true });
  const config = RouterConfig(settings[0].devices[0], {}, { reboot: {} });

  assert.deepStrictEqual(
    [config.active, config.master, config.tr064, config.ssl, config.hide, config.switches],
    [true, true, true, true, true, ['wifi_guest']]
  );

  // and the form of Homebridge knows every setting
  const { properties } = require('../config.schema.json').schema.properties.devices.items;
  Object.keys(settings[0].devices[0]).forEach((key) => assert.ok(properties[key], key));
});

const libraryInstalled = [root, path.join(root, '..')].some((folder) =>
  fs.existsSync(path.join(folder, 'node_modules', '@homebridge', 'plugin-ui-utils'))
);

test(
  'the settings page gets its answers and nothing secret is logged',
  { skip: !(installed && libraryInstalled) && 'dependencies not installed (run npm ci)' },
  async () => {
    const box = await startLoginBox();
    // the same way as Homebridge starts it
    const child = fork(path.join(root, 'homebridge-ui', 'server.js'), [], {
      silent: true,
      env: { ...process.env, TEST_WEB_PORT: String(box.port) },
      execArgv: ['--require', path.join(__dirname, 'helpers', 'login-box.js')],
    });
    let output = '';
    child.stdout.on('data', (data) => (output += data));
    child.stderr.on('data', (data) => (output += data));

    const next = (wanted) =>
      new Promise((resolve, reject) => {
        const onMessage = (message) => {
          if (!wanted(message)) return;
          child.off('message', onMessage);
          resolve(message.payload);
        };
        child.on('message', onMessage);
        child.once('exit', () => reject(new Error(`the server stopped: ${output}`)));
      });
    let id = 0;
    const request = (route, body) => {
      const requestId = String(++id);
      const answer = next(({ action, payload }) => action === 'response' && payload.requestId === requestId);
      child.send({ action: 'request', requestId, path: route, body });
      return answer;
    };

    try {
      await next(({ action }) => action === 'ready');
      const settings = [
        {
          devices: [
            { name: 'Mine', host: '127.0.0.1', port: box.port, username: 'homebridge', password: 'TopSecret1' },
          ],
        },
      ];

      const saved = await request('/check-configured', { settings, index: 0 });
      assert.deepStrictEqual(saved.data, { settings: true, smarthome: true, devices: 1 });

      const login = { host: '127.0.0.1', port: box.port, username: 'homebridge' };
      const wrong = await request('/check', { ...login, password: 'AlsoSecret2' });
      assert.strictEqual(wrong.success, false);
      assert.strictEqual(wrong.data.error.code, 'login');

      const users = await request('/users', { host: '127.0.0.1' });
      assert.deepStrictEqual(users.data.users, ['anna', 'homebridge']);

      const added = await request('/add', {
        settings: [],
        box: { host: '10.0.0.1', name: 'x' },
        password: 'AlsoSecret2',
      });
      assert.strictEqual(added.data.settings[0].devices[0].host, '10.0.0.1');

      const broken = await request('/describe');
      assert.strictEqual(broken.data.error.code, 'address');

      assert.doesNotMatch(output, /Secret|fedcba9876543210/);
    } finally {
      child.kill();
      box.server.close();
      box.server.closeAllConnections();
    }
  }
);

test('every text of the settings page exists in both languages', () => {
  const page = fs.readFileSync(path.join(root, 'homebridge-ui', 'public', 'index.html'), 'utf8');
  const script = page.match(/<script>([\s\S]*)<\/script>/)[1];
  const texts = new Function(`return ${script.match(/const TEXTS = (\{[\s\S]*?\n {2}\});/)[1]}`)();
  const used = [...page.matchAll(/data-text="(\w+)"/g), ...script.matchAll(/\btext\.(\w+)/g)].map((match) => match[1]);

  assert.deepStrictEqual(Object.keys(texts.de), Object.keys(texts.en));
  new Set(used).forEach((name) => assert.ok(texts.en[name], `unknown text ${name}`));
  Object.keys(texts.en).forEach((name) => assert.strictEqual(typeof texts.de[name], typeof texts.en[name], name));

  // every error of the server has a text
  const errors = fs.readFileSync(path.join(root, 'src', 'setup', 'errors.js'), 'utf8');
  [...errors.matchAll(/^ \* (\w+) {2,}/gm)].forEach(([, name]) => {
    assert.ok(texts.en[name === 'address' ? 'address_' : name], `no text for ${name}`);
  });
});
