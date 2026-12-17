'use strict';

const test = require('node:test');
const assert = require('node:assert');
const { formatRate, formatDuration } = require('../src/utils/format');

test('formatRate uses the newest value and converts bytes/s to Mbit/s', () => {
  assert.strictEqual(formatRate('1250000,0,0'), '10.00 Mbit/s');
  assert.strictEqual(formatRate('0'), '0.00 Mbit/s');
});

test('formatRate copes with missing values', () => {
  assert.strictEqual(formatRate(undefined), '-');
  assert.strictEqual(formatRate(''), '-');
});

test('formatDuration', () => {
  assert.strictEqual(formatDuration('59'), '0h 0m');
  assert.strictEqual(formatDuration('90061'), '1d 1h 1m');
  assert.strictEqual(formatDuration('x'), '-');
});
