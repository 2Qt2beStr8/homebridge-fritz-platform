'use strict';

const test = require('node:test');
const assert = require('node:assert');
const net = require('net');

const logger = require('../src/utils/logger');
const callmonitor = require('../src/lib/callmonitor');
const CallmonitorClass = callmonitor.constructor;

const quiet = { info() {}, warn() {}, error() {}, debug() {}, log() {} };
logger.configure(quiet, { debug: false });

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const until = async (condition, ms = 3000) => {
  const end = Date.now() + ms;
  while (!condition()) {
    if (Date.now() > end) {
      throw new Error('Timed out');
    }
    await wait(10);
  }
};

// Fake FRITZ!Box call monitor: remembers its connections, can write to them and drop them
const startServer = () =>
  new Promise((resolve) => {
    const sockets = [];
    const server = net.createServer((socket) => {
      sockets.push(socket);
      socket.on('error', () => {});
    });

    server.listen(0, '127.0.0.1', () => {
      resolve({
        server,
        sockets,
        port: server.address().port,
        close: () =>
          new Promise((done) => {
            sockets.forEach((s) => s.destroy());
            server.close(done);
          }),
      });
    });
  });

test('callmonitor forwards messages to listeners on the callmonitor object', async () => {
  const fake = await startServer();
  const cm = new CallmonitorClass();
  const received = [];

  cm.on('data', (chunk) => received.push(chunk.toString()));
  cm.configure({ ip: '127.0.0.1', port: fake.port });

  await until(() => fake.sockets.length === 1);
  fake.sockets[0].write('ring\n');
  await until(() => received.length === 1);
  assert.strictEqual(received[0], 'ring\n');

  cm.stop();
  await fake.close();
});

test('callmonitor reconnects after the connection was lost and keeps its listeners', async () => {
  const fake = await startServer();
  const cm = new CallmonitorClass();
  cm.retryMin = 30;
  cm.retryDelay = 30;

  const received = [];
  cm.on('data', (chunk) => received.push(chunk.toString()));
  cm.configure({ ip: '127.0.0.1', port: fake.port });

  await until(() => fake.sockets.length === 1);
  fake.sockets[0].destroy(); // e.g. FRITZ!Box restart

  await until(() => fake.sockets.length === 2);
  fake.sockets[1].write('after reconnect\n');
  await until(() => received.length === 1);
  assert.strictEqual(received[0], 'after reconnect\n');

  cm.stop();
  await fake.close();
});

test('callmonitor keeps trying when the port is not reachable yet', async () => {
  const probe = await startServer();
  const port = probe.port;
  await probe.close(); // nothing listens on this port now

  const cm = new CallmonitorClass();
  cm.retryMin = 30;
  cm.retryDelay = 30;
  cm.configure({ ip: '127.0.0.1', port });

  await wait(150); // a few failed attempts

  const late = await new Promise((resolve, reject) => {
    const sockets = [];
    const server = net.createServer((s) => {
      sockets.push(s);
      s.on('error', () => {});
    });
    server.on('error', reject);
    server.listen(port, '127.0.0.1', () => resolve({ server, sockets }));
  });

  await until(() => late.sockets.length >= 1, 8000);

  cm.stop();
  late.sockets.forEach((s) => s.destroy());
  await new Promise((done) => late.server.close(done));
});

test('callmonitor does not reconnect after stop()', async () => {
  const fake = await startServer();
  const cm = new CallmonitorClass();
  cm.retryMin = 30;
  cm.retryDelay = 30;
  cm.configure({ ip: '127.0.0.1', port: fake.port });

  await until(() => fake.sockets.length === 1);
  cm.stop();
  await wait(200);
  assert.strictEqual(fake.sockets.length, 1);

  await fake.close();
});

const hasDependencies = (() => {
  try {
    require.resolve('fs-extra');
    require.resolve('form-data');
    return true;
  } catch (err) {
    return false;
  }
})();

test('callmonitor handler survives a malformed message', { skip: !hasDependencies && 'dependencies not installed (run npm ci)' }, async () => {
  const handler = require('../src/accessories/callmonitor/callmonitor.handler');
  const lib = require('../src/lib/callmonitor');

  const rejections = [];
  const onRejection = (err) => rejections.push(err);
  process.on('unhandledRejection', onRejection);

  handler.accessories = [];
  handler.api = { user: { storagePath: () => '/nonexistent' } };

  await handler.poll(); // registers the listener on the callmonitor object

  lib.emit('data', Buffer.from('this is not a call monitor message'));
  lib.emit('data', Buffer.from('01.01.26 10:00:00;RING;1;0123;0456;SIP0;'));

  await wait(200);
  process.off('unhandledRejection', onRejection);
  lib.removeAllListeners('data');

  assert.deepStrictEqual(rejections, []);
});
