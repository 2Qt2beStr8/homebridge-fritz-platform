'use strict';

const test = require('node:test');
const assert = require('node:assert');
const http = require('node:http');

const installed = (() => {
  try {
    require.resolve('form-data');
    return true;
  } catch {
    return false;
  }
})();

test(
  'telegram messages',
  { timeout: 10000, skip: !installed && 'dependencies not installed (run npm ci)' },
  async (t) => {
    const telegram = require('../src/lib/telegram');
    const requests = [];
    let next;

    const server = http.createServer((req, res) => {
      let body = '';
      req.on('data', (chunk) => (body += chunk));
      req.on('end', () => {
        requests.push(body);
        const refuse = body.includes('Markdown') && body.includes('Max_Mueller');
        res.writeHead(refuse ? 400 : 200);
        res.end(
          refuse ? '{"ok":false,"description":"Bad Request: can\'t parse entities: byte offset 9"}' : '{"ok":true}'
        );
        next();
      });
    });
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    t.after(() => server.close());

    telegram.configure({
      token: 'TOKEN',
      chatID: '1',
      messages: {
        presence: { user_in: 'Hello @', anyone_in: 'Somebody is here (me@home)' },
        outlet: { started: '@: % W' },
      },
    });
    Object.assign(telegram.request, { protocol: 'http:', host: '127.0.0.1', port: server.address().port });

    const received = async (count) => {
      while (requests.length < count) await new Promise((resolve) => (next = resolve));
    };

    await t.test('placeholders are replaced, also by 0', async () => {
      telegram.send('outlet', 'started', 'Washer', 0);
      await received(1);
      assert.match(requests[0], /Washer(:|%3A)/);
      assert.match(requests[0], /( |\+|%20)0( |\+|%20)W/);
    });

    await t.test('a name that is no valid Markdown is sent as plain text', async () => {
      telegram.send('presence', 'user_in', 'Max_Mueller');
      await received(3);
      assert.match(requests[1], /Markdown/);
      assert.doesNotMatch(requests[2], /Markdown/);
      assert.match(requests[2], /Max_Mueller/);
    });

    await t.test('a message without a name keeps its "@"', async () => {
      telegram.send('presence', 'anyone_in', undefined);
      await received(4);
      assert.match(requests[3], /me(@|%40)home/);
    });
  }
);
