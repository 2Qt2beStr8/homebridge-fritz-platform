'use strict';

// Guards backwards compatibility with existing Homebridge installations.
// The platform is called "FritzBoxHome", existing config.json entries with the old name "FritzPlatform" have to work, too.

const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8');

test('platform alias in config.schema.json is "FritzBoxHome"', () => {
  const schema = JSON.parse(read('config.schema.json'));
  assert.strictEqual(schema.pluginAlias, 'FritzBoxHome');
  assert.strictEqual(schema.pluginType, 'platform');
});

test('the new and the old platform name are registered with the original plugin name', () => {
  const calls = [];
  require('../index.js')({ platformAccessory: class {}, registerPlatform: (...args) => calls.push(args.slice(0, 2)) });
  assert.deepStrictEqual(calls, [
    ['homebridge-fritz-platform', 'FritzBoxHome'],
    ['homebridge-fritz-platform', 'FritzPlatform'],
  ]);
});

test('npm package keeps the base name "homebridge-fritz-platform" (a scope is fine)', () => {
  // Homebridge matches stored accessories by plugin name; the name registered in index.js
  // has to stay equal to the package name without its @scope.
  const pkg = JSON.parse(read('package.json'));
  assert.strictEqual(pkg.name.replace(/^@[^/]+\//, ''), 'homebridge-fritz-platform');
});

test('release workflow checks the tag against package.json and only stages the version', () => {
  const workflow = read('.github/workflows/publish.yml');
  const pkg = JSON.parse(read('package.json'));
  assert.match(workflow, /GITHUB_REF_NAME/);
  assert.match(workflow, /id-token: write/);
  assert.match(workflow, /npm stage publish/);
  assert.strictEqual(pkg.publishConfig.provenance, true);
  assert.strictEqual(pkg.publishConfig.access, 'public');
});
