'use strict';

const test = require('node:test');
const assert = require('node:assert');

const installed = (() => {
  try {
    ['form-data', 'fs-extra', 'xml2js', 'xmlbuilder', 'debug'].forEach((name) => require.resolve(name));
    return true;
  } catch {
    return false;
  }
})();

test(
  'watch network: messages with and without waiting time',
  { skip: !installed && 'dependencies not installed (run npm ci)' },
  async (t) => {
    const Handler = require('../src/accessories/network/network.handler');
    const Telegram = require('../src/lib/telegram');
    const logger = require('../src/utils/logger');
    logger.configure({ info() {}, warn() {}, error() {} }, {});

    const realSend = Telegram.send;
    const realNow = Date.now;
    const realTimeout = global.setTimeout;
    global.setTimeout = () => {}; // the test asks for every check itself
    t.after(() => {
      Telegram.send = realSend;
      Date.now = realNow;
      global.setTimeout = realTimeout;
    });

    const watch = async (settings, steps) => {
      const messages = [];
      Telegram.send = (target, dest, name) => messages.push(`${target} ${dest} ${name}`);
      let active;
      let seconds = 0;
      Date.now = () => 1700000000000 + seconds * 1000;
      const fritzbox = {
        exec: async (service, action, input) => {
          assert.strictEqual(action, 'GetSpecificHostEntry');
          assert.deepStrictEqual(input, { NewMACAddress: 'AA:BB:CC:DD:EE:FF' });
          return { NewActive: active };
        },
      };
      const poll = Handler.prototype.poll;
      Handler.prototype.poll = async () => {}; // not in the constructor
      const handler = new Handler(
        { name: 'NAS', address: 'AA:BB:CC:DD:EE:FF', polling: 30, ...settings },
        { fritzbox }
      );
      Handler.prototype.poll = poll;

      const counts = [];
      for (const step of steps) {
        [seconds, active] = step;
        await handler.poll();
        counts.push(messages.length);
      }
      return { messages, counts };
    };

    const plain = await watch({ onDelay: 0, offDelay: 0 }, [
      [0, '1'],
      [30, '1'],
      [60, '0'],
      [90, '0'],
      [120, '1'],
    ]);
    assert.deepStrictEqual(plain.messages, ['network off NAS', 'network on NAS']);
    assert.deepStrictEqual(plain.counts, [0, 0, 1, 1, 2]);

    // away for 60 s only: no message. Away for longer: one message. Back again: at once, there is no onDelay
    const steps = [
      [0, '1'],
      [30, '0'],
      [60, '0'],
      [90, '1'],
      [120, '0'],
      [180, '0'],
      [230, '0'],
      [260, '0'],
      [290, '1'],
    ];
    const delayed = await watch({ onDelay: 0, offDelay: 100 }, steps);
    assert.deepStrictEqual(delayed.messages, ['network off NAS', 'network on NAS']);
    assert.deepStrictEqual(delayed.counts, [0, 0, 0, 0, 0, 0, 1, 1, 2]);
  }
);
