'use strict';

const test = require('node:test');
const assert = require('node:assert');
const { explain } = require('../src/utils/hints');

test('explains a wrong password', () => {
  assert.match(explain({ title: 'Invalid Response', code: 401 }), /username and password/);
});

test('explains a missing TR-064', () => {
  assert.match(explain({ title: 'Invalid Response', code: 404 }), /TR-064/);
});

test('explains SOAP rights problem and unknown host', () => {
  assert.match(explain({ title: 'Invalid Response', code: 500, soap: { errorCode: '606' } }), /not allowed/);
  assert.match(explain({ title: 'No Response', code: 'ENOTFOUND' }), /host/);
});

test('returns null for unknown errors and non-objects', () => {
  assert.strictEqual(explain(new Error('x')), null);
  assert.strictEqual(explain('text'), null);
  assert.strictEqual(explain(null), null);
});
