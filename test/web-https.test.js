'use strict';

const test = require('node:test');
const assert = require('node:assert');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const http = require('node:http');
const https = require('node:https');
const os = require('node:os');
const path = require('node:path');

const Fritzbox = require('../src/lib/fritzbox/fritzbox');
const { requestAHA, requestLUA } = require('../src/lib/fritzbox/request');
const logger = require('../src/utils/logger');

// a self-signed certificate, like on a FRITZ!Box
const createCertificate = () => {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'fritz-cert-'));
  try {
    const [key, cert] = ['key.pem', 'cert.pem'].map((name) => path.join(folder, name));
    const args = ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-days', '1', '-subj', '/CN=fritz.box'];
    execFileSync('openssl', [...args, '-keyout', key, '-out', cert], { stdio: 'ignore' });
    return { key: fs.readFileSync(key), cert: fs.readFileSync(cert) };
  } catch {
    return null;
  } finally {
    fs.rmSync(folder, { recursive: true, force: true });
  }
};

const certificate = createCertificate();
const skip = certificate ? false : 'openssl is not installed';

const listen = (server) => new Promise((resolve) => server.listen(0, '127.0.0.1', () => resolve(server)));

// Web interface of a box. The standard ports 80 and 443 are redirected to the ports of the test servers.
const startWeb = async (t, { withHttp = true, withHttps = true } = {}) => {
  const calls = [];
  const box = { calls, withHttp, withHttps, warnings: [] };
  const answer = (protocol) => (req, res) => {
    let body = '';
    req.on('data', (chunk) => (body += chunk));
    req.on('end', () => {
      calls.push({ protocol, method: req.method, url: req.url, body });
      res.end('<devicelist></devicelist>');
    });
  };
  const servers = {
    http: await listen(http.createServer(answer('http'))),
    https: await listen(https.createServer(certificate, answer('https'))),
  };

  const real = { http: http.request, https: https.request };
  const redirect = (lib, name, enabled) => {
    lib.request = (url, ...args) => {
      const target = new URL(url);
      assert.strictEqual(target.port, '', 'only the standard ports are used');
      target.port = enabled() ? servers[name].address().port : 1;
      return real[name](target, ...args);
    };
  };
  redirect(http, 'http', () => box.withHttp);
  redirect(https, 'https', () => box.withHttps);

  const { warn } = logger;
  logger.warn = (message) => box.warnings.push(message);

  t.after(() => {
    http.request = real.http;
    https.request = real.https;
    logger.warn = warn;
    Object.values(servers).forEach((server) => {
      server.closeAllConnections();
      server.close();
    });
  });
  return box;
};

const createBox = (ssl) => {
  const fritzbox = new Fritzbox({ host: '127.0.0.1', ssl });
  fritzbox.initialized = true;
  fritzbox.initialize = async () => {};
  fritzbox.getSid = async () => 'abc';
  return fritzbox;
};

const useEverything = async (fritzbox) => {
  await fritzbox.getSmarthomeDevices();
  await requestAHA(await fritzbox.getWebOrigin(), { switchcmd: 'setswitchon', sid: 'abc' });
  await requestLUA({ page: 'led' }, await fritzbox.getWebOrigin(), '/data.lua');
};

const used = (box) => box.calls.filter(({ url }) => !url.startsWith('/login_sid')).map(({ protocol }) => protocol);

test('with SSL, smart home and web interface requests are encrypted', { skip }, async (t) => {
  const box = await startWeb(t);
  const fritzbox = createBox(true);

  await Promise.all([fritzbox.getWebOrigin(), fritzbox.getWebOrigin()]);
  assert.strictEqual(box.calls.length, 1, 'HTTPS is only checked once');

  await useEverything(fritzbox);
  assert.deepStrictEqual(used(box), ['https', 'https', 'https']);
  assert.strictEqual(box.calls.length, 4);
  assert.match(box.calls[2].url, /^\/webservices\/homeautoswitch\.lua\?switchcmd=setswitchon&sid=abc$/);
  assert.deepStrictEqual([box.calls[3].method, box.calls[3].body], ['POST', 'page=led']);
  assert.deepStrictEqual(box.warnings, []);
});

test('without SSL, everything stays with HTTP', { skip }, async (t) => {
  const box = await startWeb(t);
  await useEverything(createBox(false));
  assert.deepStrictEqual(used(box), ['http', 'http', 'http']);
  assert.strictEqual(box.calls.length, 3, 'nothing is checked');
});

test('a box without HTTPS keeps working with one warning, and is tried again later', { skip }, async (t) => {
  const box = await startWeb(t, { withHttps: false });
  const fritzbox = createBox(true);

  await useEverything(fritzbox);
  assert.deepStrictEqual(used(box), ['http', 'http', 'http']);
  assert.strictEqual(box.warnings.length, 1);
  assert.match(box.warnings[0], /does not answer with HTTPS/);

  fritzbox.nextWebCheck = 1;
  await useEverything(fritzbox);
  assert.strictEqual(box.warnings.length, 1);

  box.withHttps = true;
  fritzbox.nextWebCheck = 1;
  box.calls.length = 0;
  await useEverything(fritzbox);
  assert.deepStrictEqual(used(box), ['https', 'https', 'https']);
});

test('an unreachable box is no reason to use HTTP', { skip }, async (t) => {
  const box = await startWeb(t, { withHttp: false, withHttps: false });
  const fritzbox = createBox(true);

  assert.strictEqual(await fritzbox.getWebOrigin(), 'https://127.0.0.1');
  assert.deepStrictEqual(box.warnings, []);

  box.withHttp = true;
  box.withHttps = true;
  await useEverything(fritzbox);
  assert.deepStrictEqual(used(box), ['https', 'https', 'https']);
});
