'use strict';

// The address of a request can contain the session id. Redirects must not take it to another device.

const test = require('node:test');
const assert = require('node:assert');
const http = require('node:http');
const https = require('node:https');
const { EventEmitter } = require('node:events');

const { httpRequest } = require('../src/lib/fritzbox/http');

// "answers": address without parameters -> location of the redirect, everything else answers with 200
const mock = (t, answers) => {
  const calls = [];
  const real = { http: http.request, https: https.request };
  const fake = (url, options, onResponse) => {
    const req = new EventEmitter();
    req.setTimeout = () => {};
    req.write = () => {};
    req.end = () => {
      calls.push(url.toString());
      const location = answers[url.origin + url.pathname];
      const res = new EventEmitter();
      Object.assign(res, {
        statusCode: location ? 302 : 200,
        statusMessage: '',
        headers: location ? { location } : {},
      });
      onResponse(res);
      res.emit('data', Buffer.from('ok'));
      res.emit('end');
    };
    return req;
  };
  http.request = fake;
  https.request = fake;
  t.after(() => {
    http.request = real.http;
    https.request = real.https;
  });
  return calls;
};

const get = (uri) => httpRequest(uri, { searchParams: { sid: 'abc123' } });

test('redirects on the same device are followed', async (t) => {
  const calls = mock(t, {
    'http://fritz.box/a': '/b',
    'http://fritz.box/b': 'https://fritz.box:4443/c',
    'https://fritz.box:4443/c': '/d',
  });
  assert.strictEqual((await get('http://fritz.box/a')).body, 'ok');
  assert.deepStrictEqual(calls.slice(1), [
    'http://fritz.box/b',
    'https://fritz.box:4443/c',
    'https://fritz.box:4443/d',
  ]);
});

test('redirects to another device or without encryption are refused', async (t) => {
  for (const [from, to] of [
    ['http://fritz.box/a', 'http://example.com/a?sid=abc123'],
    ['http://fritz.box/a', '//example.com/a?sid=abc123'],
    ['https://fritz.box/a', 'https://example.com/a?sid=abc123'],
    ['https://fritz.box/a', 'http://fritz.box/a?sid=abc123'],
    ['http://fritz.box/a', 'ftp://fritz.box/a?sid=abc123'],
  ]) {
    await t.test(`${from} -> ${to}`, async (t) => {
      const calls = mock(t, { [from]: to });
      await assert.rejects(get(from), (err) => /is not allowed/.test(err.message) && !err.message.includes('abc123'));
      assert.strictEqual(calls.length, 1, 'nothing is sent to the other address');
    });
  }
});

test('commands (POST) are never redirected', async (t) => {
  const calls = mock(t, { 'http://fritz.box/a': 'http://fritz.box/b' });
  await httpRequest('http://fritz.box/a', { method: 'POST', body: 'sid=abc123' });
  assert.strictEqual(calls.length, 1);
});
