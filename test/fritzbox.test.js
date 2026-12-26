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
