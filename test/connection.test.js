'use strict';

const test = require('node:test');
const assert = require('node:assert');
const { ConnectionState } = require('../src/utils/connection');

function setup() {
  const lines = [];
  let time = 0;
  const state = new ConnectionState({
    thresholdMs: 5 * 60 * 1000,
    now: () => time,
    log: { warn: (m) => lines.push(['warn', m]), info: (m) => lines.push(['info', m]) },
  });
  return { state, lines, advance: (ms) => (time += ms) };
}

test('short outage stays quiet', () => {
  const { state, lines, advance } = setup();
  state.failure();
  advance(60 * 1000);
  state.failure();
  state.success();
  assert.deepStrictEqual(lines, []);
});

test('long outage warns once and reports recovery once', () => {
  const { state, lines, advance } = setup();
  state.failure();
  advance(6 * 60 * 1000);
  state.failure();
  advance(1000);
  state.failure();
  assert.strictEqual(lines.length, 1);
  assert.strictEqual(lines[0][0], 'warn');
  state.success();
  state.success();
  assert.strictEqual(lines.length, 2);
  assert.strictEqual(lines[1][0], 'info');
});

test('a new outage after recovery is counted from scratch', () => {
  const { state, lines, advance } = setup();
  state.failure();
  advance(6 * 60 * 1000);
  state.failure();
  state.success();
  advance(1000);
  state.failure();
  assert.strictEqual(lines.length, 2);
});
