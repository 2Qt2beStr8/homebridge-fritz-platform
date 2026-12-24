'use strict';

const test = require('node:test');
const assert = require('node:assert');
const http = require('node:http');
const crypto = require('node:crypto');
const Module = require('node:module');

const { parseDigestChallenge, buildDigestHeader, httpRequest } = require('../src/lib/fritzbox/http');

// request.js needs xml2js/debug; use tiny stand-ins only when node_modules is not installed.
function loadRequest() {
  const origResolve = Module._resolveFilename;
  const stubs = {
    debug: () => () => {},
    xml2js: { parseStringPromise: async (xml) => ({ raw: xml }) },
  };
  Module._resolveFilename = function (request, ...rest) {
    try {
      return origResolve.call(this, request, ...rest);
    } catch (err) {
      if (stubs[request]) {
        require.cache['stub:' + request] = { id: request, filename: request, loaded: true, exports: stubs[request] };
        return 'stub:' + request;
      }
      throw err;
    }
  };
  try {
    return require('../src/lib/fritzbox/request');
  } finally {
    Module._resolveFilename = origResolve;
  }
}

const md5 = (s) => crypto.createHash('md5').update(s).digest('hex');

function digestServer(handlerForAuthed) {
  const realm = 'F!Box SOAP-Auth';
  const nonce = 'abc123nonce';
  const server = http.createServer((req, res) => {
    const auth = req.headers.authorization;
    if (!auth) {
      res.writeHead(401, {
        'WWW-Authenticate': `Digest realm="${realm}", nonce="${nonce}", qop="auth", algorithm=MD5`,
      });
      return res.end();
    }
    const f = Object.fromEntries([...auth.matchAll(/(\w+)=(?:"([^"]*)"|([^,\s]+))/g)].map((m) => [m[1], m[2] ?? m[3]]));
    const ha1 = md5(`user:${realm}:secret`);
    const ha2 = md5(`${req.method}:${f.uri}`);
    const expected = md5(`${ha1}:${nonce}:${f.nc}:${f.cnonce}:auth:${ha2}`);
    if (f.response !== expected || f.username !== 'user') {
      res.writeHead(401, { 'WWW-Authenticate': `Digest realm="${realm}", nonce="${nonce}", qop="auth"` });
      return res.end();
    }
    let body = '';
    req.on('data', (c) => (body += c));
    req.on('end', () => handlerForAuthed(req, res, body));
  });
  return new Promise((resolve) => server.listen(0, '127.0.0.1', () => resolve(server)));
}

test('digest header matches an independent computation (RFC 2617 example)', () => {
  const challenge = parseDigestChallenge(
    'Digest realm="testrealm@host.com", qop="auth,auth-int", nonce="dcd98b7102dd2f0e8b11d0f600bfb0c093", opaque="5ccc069c403ebaf9f0171e9517f40e41"'
  );
  const header = buildDigestHeader({
    challenge,
    username: 'Mufasa',
    password: 'Circle Of Life',
    method: 'GET',
    uri: '/dir/index.html',
    nc: 1,
    cnonce: '0a4f113b',
  });
  assert.match(header, /response="6629fae49393a05397450978507c4ef1"/);
});

test('digest authentication succeeds against a mock server (SOAP style POST)', async () => {
  const server = await digestServer((req, res, body) => {
    res.writeHead(200, { 'Content-Type': 'text/xml' });
    res.end(`<ok>${req.headers.soapaction}|${body}</ok>`);
  });
  try {
    const { port } = server.address();
    const response = await httpRequest(`http://127.0.0.1:${port}/upnp/control/x`, {
      method: 'POST',
      username: 'user',
      password: 'secret',
      sendImmediately: false,
      headers: { SoapAction: 'urn:x#Y', 'Content-Type': 'text/xml' },
      body: '<a/>',
    });
    assert.strictEqual(response.body, '<ok>urn:x#Y|<a/></ok>');
  } finally {
    server.close();
  }
});

test('wrong password gives HTTP 401 error with response', async () => {
  const server = await digestServer((req, res) => res.end('x'));
  try {
    const { port } = server.address();
    await assert.rejects(
      httpRequest(`http://127.0.0.1:${port}/`, { method: 'POST', username: 'user', password: 'bad', body: '' }),
      (err) => err.response && err.response.statusCode === 401
    );
  } finally {
    server.close();
  }
});

test('request.js: AHA, LUA parsing and error shapes', async () => {
  const { requestAHA, requestLUA, requestXml, parseOutput, request } = loadRequest();

  const server = http.createServer((req, res) => {
    if (req.url.startsWith('/webservices/homeautoswitch.lua')) {
      res.end(`query:${req.url.split('?')[1]}`);
    } else if (req.url === '/data.lua') {
      let body = '';
      req.on('data', (c) => (body += c));
      req.on('end', () => {
        if (body.includes('exec=1')) return res.end(JSON.stringify({ ok: true, body }));
        res.end(
          '<form><input type="hidden" name="sid" value="1&amp;2"><INPUT NAME="foo" Value=\'bar\' checked><input name="foo" value="baz"></form>'
        );
      });
    } else if (req.url === '/soap') {
      res.writeHead(500, { 'Content-Type': 'text/xml' });
      res.end('<s:Envelope></s:Envelope>');
    } else if (req.url === '/missing') {
      res.writeHead(404, 'Not Found');
      res.end();
    } else {
      res.end('<root/>');
    }
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const host = `127.0.0.1:${server.address().port}`;

  try {
    assert.strictEqual(
      await requestAHA(host, { switchcmd: 'getdevicelistinfos', sid: 'ab' }),
      'query:switchcmd=getdevicelistinfos&sid=ab'
    );

    const found = await requestLUA({ sid: 'x', page: 'y' }, host, '/data.lua', 'foo', false, 'baz');
    assert.strictEqual(found.value, 'baz');
    const list = await requestLUA({ sid: 'x' }, host, '/data.lua', 'foo', false);
    assert.strictEqual(list.length, 2);
    assert.strictEqual(list[0].attribs.value, 'bar');
    const sid = await requestLUA({}, host, '/data.lua', 'sid', false, '1&2');
    assert.strictEqual(sid.name, 'sid');
    const json = await requestLUA({ exec: 1 }, host, '/data.lua', 'foo', true);
    assert.strictEqual(json.ok, true);
    assert.deepStrictEqual(parseOutput('<p/>', 'foo', 'x'), {});

    const xml = await requestXml(`http://${host}/x`, {});
    assert.ok(xml.raw || 'root' in xml);

    await assert.rejects(request(`http://${host}/soap`, { headers: { SoapAction: 'a#b' } }), (err) => {
      assert.strictEqual(err.title, 'Invalid Response');
      assert.strictEqual(err.code, 500);
      assert.ok(err.soap);
      return true;
    });
    await assert.rejects(
      requestAHA(host, { a: 'b' }).then(() => requestLUA({}, host, '/missing', 'a', false)),
      (err) => {
        assert.strictEqual(err.title, 'Invalid Response');
        assert.strictEqual(err.code, 404);
        return true;
      }
    );
  } finally {
    server.close();
  }

  // connection refused
  const closed = http.createServer();
  await new Promise((resolve) => closed.listen(0, '127.0.0.1', resolve));
  const deadPort = closed.address().port;
  await new Promise((resolve) => closed.close(resolve));
  await assert.rejects(requestLUA({}, `127.0.0.1:${deadPort}`, '/x', 'a', false), (err) => {
    assert.strictEqual(err.title, 'No Response');
    assert.strictEqual(err.code, 'ECONNREFUSED');
    return true;
  });
});
