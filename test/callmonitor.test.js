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
  } catch {
    return false;
  }
})();

test(
  'callmonitor handler survives a malformed message',
  { skip: !hasDependencies && 'dependencies not installed (run npm ci)' },
  async () => {
    const handler = require('../src/accessories/callmonitor/callmonitor.handler');
    const lib = require('../src/lib/callmonitor');

    const rejections = [];
    const onRejection = (err) => rejections.push(err);
    process.on('unhandledRejection', onRejection);

    handler.accessories = [];
    handler.api = { user: { storagePath: () => '/nonexistent' } };

    await handler.poll(); // registers the listener on the callmonitor object

    lib.emit('data', Buffer.from('this is not a call monitor message\n'));
    lib.emit('data', Buffer.from('01.01.26 10:00:00;RING;1;0123;0456;SIP0;\n'));

    await wait(200);
    process.off('unhandledRejection', onRejection);
    lib.removeAllListeners('data');

    assert.deepStrictEqual(rejections, []);
  }
);

test(
  'call sensor: filters, split and joined messages, always closes again',
  { skip: !hasDependencies && 'dependencies not installed (run npm ci)' },
  async () => {
    const { constructor: Handler } = require('../src/accessories/callmonitor/callmonitor.handler');
    const lib = require('../src/lib/callmonitor');
    const handler = new Handler();
    const values = {};
    const hap = {
      Service: { ContactSensor: 's' },
      Characteristic: { ContactSensorState: 'state', Caller: 'caller', Called: 'called' },
    };

    handler.accessories = ['incoming', 'outgoing'].map((subtype) => ({
      displayName: subtype,
      // only incomingTo is set: an outgoing call must still close its sensor again
      context: { config: { subtype, incomingFrom: [], incomingTo: ['555'], outgoingFrom: [] } },
      getService: () => ({ getCharacteristic: (type) => ({ updateValue: (v) => (values[`${subtype} ${type}`] = v) }) }),
    }));
    handler.api = { hap, user: { storagePath: () => require('node:os').tmpdir() } };
    handler.configured = true;
    await handler.poll();

    try {
      lib.emit('data', Buffer.from('01.01.26 10:00:00;CALL;1;4;777;0123;SIP0;\r\n'));
      await until(() => values['outgoing state'] === 1);
      lib.emit('data', Buffer.from('01.01.26 10:00:05;DISCON'));
      lib.emit('data', Buffer.from('NECT;1;5;\r\n'));
      await until(() => values['outgoing state'] === 0);

      lib.emit('data', Buffer.from('01.01.26 10:01:00;RING;2;0123;999;SIP0;\n01.01.26 10:01:01;DISCONNECT;2;0;\n'));
      await wait(200);
      assert.strictEqual(values['incoming state'], undefined, 'other number is ignored');

      lib.emit('data', Buffer.from('01.01.26 10:02:00;RING;3;0123;555;SIP0;\n'));
      await until(() => values['incoming state'] === 1);
      lib.emit('data', Buffer.from('01.01.26 10:02:05;DISCONNECT;3;0;\n'));
      await until(() => values['incoming state'] === 0);

      // the number can be written with spaces in the settings
      handler.accessories[0].context.config.incomingTo = ['0941 555-1'];
      lib.emit('data', Buffer.from('01.01.26 10:03:00;RING;4;;09415551;SIP0;\n'));
      await until(() => values['incoming state'] === 1);
      assert.strictEqual(values['incoming caller'], 'Unknown', 'suppressed number');

      // the connection was lost during the call, so its end is never reported
      handler.accessories.forEach((accessory) => (accessory.context.config.type = 'callmonitor'));
      lib.emit('connected');
      await until(() => values['incoming state'] === 0);
    } finally {
      lib.removeAllListeners('data');
      lib.removeAllListeners('connected');
    }
  }
);

test(
  'blacklist: neither sensor nor message, with and without number filters',
  { skip: !hasDependencies && 'dependencies not installed (run npm ci)' },
  async (t) => {
    const fs = require('node:fs');
    const os = require('node:os');
    const path = require('node:path');
    const { constructor: Handler } = require('../src/accessories/callmonitor/callmonitor.handler');
    const lib = require('../src/lib/callmonitor');
    const Telegram = require('../src/lib/telegram');

    const storage = fs.mkdtempSync(path.join(os.tmpdir(), 'fritz-blacklist-'));
    fs.mkdirSync(path.join(storage, 'fritzbox'));
    fs.writeFileSync(path.join(storage, 'fritzbox', 'blackbook.json'), '[{"name":"Spam","number":["0666"]}]');

    const messages = [];
    const realSend = Telegram.send;
    Telegram.send = (target, dest, partner) => messages.push(`${dest} ${partner}`);
    t.after(() => {
      Telegram.send = realSend;
      lib.removeAllListeners('data');
      lib.removeAllListeners('connected');
      fs.rmSync(storage, { recursive: true, force: true });
    });

    const states = [];
    const config = { type: 'callmonitor', subtype: 'group', incomingFrom: [], incomingTo: [], outgoingFrom: [] };
    const handler = new Handler();
    handler.accessories = [];
    handler.api = {
      hap: { Service: {}, Characteristic: { ContactSensorState: 'state', Caller: 'number', Called: 'number' } },
      user: { storagePath: () => storage },
    };
    handler.configured = true;
    await handler.poll();

    const send = async (...lines) => {
      messages.length = 0;
      states.length = 0;
      lines.forEach((line) => lib.emit('data', Buffer.from(`01.01.26 10:00:00;${line};\n`)));
      await wait(100);
      return [messages.join(', '), states.join('')];
    };
    const spam = ['RING;0;0666;555;SIP0', 'DISCONNECT;0;5'];
    const toSpam = ['CALL;1;4;555;0666;SIP0', 'DISCONNECT;1;5'];
    const friend = ['RING;2;0123;555;SIP0', 'DISCONNECT;2;5'];

    assert.deepStrictEqual(await send(...spam), ['', ''], 'no accessory: nothing happens');

    handler.accessories.push({
      displayName: 'Callmonitor',
      context: { config },
      getService: () => ({ getCharacteristic: (type) => ({ updateValue: (v) => type === 'state' && states.push(v) }) }),
    });

    assert.deepStrictEqual(await send(...friend), ['incoming 0123, disconnected 0123', '10']);
    assert.deepStrictEqual(await send(...spam), ['', '']);
    assert.deepStrictEqual(await send(...toSpam), ['', '']);

    Object.assign(config, { incomingTo: ['555'], outgoingFrom: ['555'] });
    assert.deepStrictEqual(await send(...spam), ['', '']);
    assert.deepStrictEqual(await send(...toSpam), ['', '']);

    config.incomingFrom = ['0666'];
    assert.deepStrictEqual(await send(...spam), ['incoming 0666, disconnected 0666', '10'], 'chosen on purpose');
  }
);
