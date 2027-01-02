'use strict';

const test = require('node:test');
const assert = require('node:assert');
const path = require('node:path');
const { execFile } = require('node:child_process');

const installed = (() => {
  try {
    ['xml2js', 'xmlbuilder', 'debug'].forEach((name) => require.resolve(name));
    return true;
  } catch {
    return false;
  }
})();
const skip = !installed && 'dependencies not installed (run npm ci)';

test('the developer debug output contains no password and no session id', { skip }, async () => {
  const script = `
    const { startFritzbox } = require('./helpers/fritzbox');
    const Fritzbox = require('../src/lib/fritzbox/fritzbox');
    const { requestAHA, requestLUA, requestXml } = require('../src/lib/fritzbox/request');
    (async () => {
      const fake = await startFritzbox({
        hosts: () => '<List></List>',
        smarthome: () => '<devicelist></devicelist>',
        lua: () => '{}',
        services: { 'urn:DeviceInfo-com:serviceId:DeviceInfo1': { GetInfo: { NewUpTime: '1' } } },
      });
      const box = new Fritzbox({
        host: '127.0.0.1', port: fake.port, ssl: false, username: 'user', password: 'TopSecret1',
      });
      await box.exec('urn:DeviceInfo-com:serviceId:DeviceInfo1', 'GetInfo');
      const host = '127.0.0.1:' + fake.port;
      const sid = '0123456789abcdef';
      await requestAHA(host, { switchcmd: 'x', sid }).catch(() => {});
      await requestLUA({ xhr: 1, sid }, host, '/data.lua').catch(() => {});
      await requestXml('http://' + host + '/hosts.xml?sid=' + sid, {}).catch(() => {});
      process.exit(0);
    })();
  `;
  const output = await new Promise((resolve, reject) =>
    execFile(
      process.execPath,
      ['-e', script],
      { cwd: __dirname, env: { ...process.env, DEBUG: 'fritzbox:*' }, timeout: 20000 },
      (err, stdout, stderr) => (err ? reject(new Error(stderr)) : resolve(stdout + stderr))
    )
  );

  ['Options set', 'Using url', 'Request AHA', 'Request LUA', 'Request XML'].forEach((text) =>
    assert.ok(output.includes(text), `${text} is missing in the output`)
  );
  assert.doesNotMatch(output, /TopSecret1/);
  assert.doesNotMatch(output, /0123456789abcdef/);
});

test('a failed switch to HTTPS is tried again later', { skip }, async () => {
  const Fritzbox = require('../src/lib/fritzbox/fritzbox');
  const logger = require(path.join('..', 'src', 'utils', 'logger'));
  const warnings = [];
  const realWarn = logger.warn;
  const realNow = Date.now;
  logger.warn = (text) => warnings.push(text);

  try {
    const box = new Fritzbox({ host: '192.0.2.1' });
    const answers = [new Error('busy'), undefined, '49443'];
    let calls = 0;
    box.parseDesc = async () => {};
    box.getSecurityPort = async () => {
      await box.initialize(); // like the real command, must not start a second upgrade
      const answer = answers[calls++];
      if (answer instanceof Error) throw answer;
      return answer;
    };

    await box.initialize();
    await box.initialize();
    assert.strictEqual(calls, 1, 'not again at once');
    assert.strictEqual(box.url.origin, 'http://192.0.2.1:49000');

    Date.now = () => realNow() + 11 * 60 * 1000;
    await box.initialize();
    assert.strictEqual(calls, 2);
    assert.strictEqual(box.url.origin, 'http://192.0.2.1:49000', 'an answer without a port changes nothing');

    Date.now = () => realNow() + 22 * 60 * 1000;
    await box.initialize();
    await box.initialize();
    assert.strictEqual(calls, 3);
    assert.strictEqual(box.url.origin, 'https://192.0.2.1:49443');
    assert.strictEqual(warnings.length, 1, 'only one message in the log');
  } finally {
    logger.warn = realWarn;
    Date.now = realNow;
  }
});

test('unknown values stay unknown and one strange device does not stop the others', { skip }, async (t) => {
  const { startFritzbox } = require('./helpers/fritzbox');
  const Fritzbox = require('../src/lib/fritzbox/fritzbox');
  const id = (name) => `identifier="${name}" id="${name}" functionbitmask="320"`;
  let answer = '';

  const fake = await startFritzbox({
    smarthome: () => answer,
    services: {
      'urn:DeviceConfig-com:serviceId:DeviceConfig1': {
        'X_AVM-DE_CreateUrlSID': { 'NewX_AVM-DE_UrlSID': 'sid=0123456789abcdef' },
      },
    },
  });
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
  });

  const box = new Fritzbox({ host: '127.0.0.1', port: fake.port, ssl: false });

  answer =
    '<devicelist><device><name>without an address</name></device>' +
    `<device ${id('empty')}><present>1</present><name>Empty</name><temperature><celsius></celsius></temperature>` +
    '<humidity><rel_humidity></rel_humidity></humidity><hkr><tist></tist><tsoll></tsoll></hkr>' +
    '<alert><state></state></alert><simpleonoff><state></state></simpleonoff><colorcontrol></colorcontrol>' +
    '<powermeter><power></power><energy>0</energy></powermeter></device>' +
    `<device ${id('zero')}><present>1</present><name>Zero</name><temperature><celsius>0</celsius></temperature>` +
    '<hkr><tist>16</tist><tsoll>253</tsoll></hkr></device>' +
    `<group ${id('both')}><present>1</present><name>Both</name><hkr><tist></tist><tsoll>42</tsoll></hkr>` +
    '<groupinfo><members>empty,zero</members></groupinfo></group></devicelist>';

  const { devices, groups } = await box.getSmarthomeDevices();
  assert.deepStrictEqual(
    devices.map((device) => device.name),
    ['Empty', 'Zero']
  );
  assert.strictEqual(devices[0].temperature.value, null);
  assert.strictEqual(devices[0].humidity.value, null);
  assert.strictEqual(devices[0].alert.state, null);
  assert.deepStrictEqual(devices[0].powermeter, { voltage: null, power: null, energy: 0 });
  assert.deepStrictEqual(devices[0].thermostat, { current: null, target: null, windowOpen: 0, boost: null, error: 0 });
  assert.strictEqual(devices[1].temperature.value, 0, '0 °C is a real value');
  assert.deepStrictEqual(devices[1].thermostat, { current: 8, target: 'off', windowOpen: 0, boost: null, error: 0 });
  assert.strictEqual(groups[0].temperature.value, 0, 'an unknown value is not part of the average');
  assert.strictEqual(groups[0].thermostat.current, 8);

  answer = '<html><body>Login</body></html>';
  await assert.rejects(box.getSmarthomeDevices(), /did not return a list of smart home devices/);
});
