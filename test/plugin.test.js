'use strict';

const test = require('node:test');
const assert = require('node:assert');

function dependenciesInstalled() {
  try {
    ['xml2js', 'xmlbuilder', 'fs-extra', 'form-data', 'ping', 'debug'].forEach((name) => require.resolve(name));
    return true;
  } catch {
    return false;
  }
}

test('index.js registers the platform under the alias from config.schema.json', (t) => {
  if (!dependenciesInstalled()) return t.skip('dependencies not installed (run npm ci)');

  const schema = require('../config.schema.json');
  const calls = [];
  const homebridge = {
    platformAccessory: class {},
    registerPlatform: (...args) => calls.push(args),
  };

  require('../index.js')(homebridge);

  const [, platformName, constructor] = calls[0];
  assert.strictEqual(platformName, schema.pluginAlias);
  assert.strictEqual(typeof constructor, 'function');
  assert.ok(calls.every((call) => call[2] === constructor));
});
