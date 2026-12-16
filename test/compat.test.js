'use strict';

// Guards backwards compatibility with existing Homebridge installations.
// Changing any of these names would break existing config.json entries
// ("platform": "FritzPlatform") or orphan cached accessories.

const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8');

test('platform alias in config.schema.json is still "FritzPlatform"', () => {
  const schema = JSON.parse(read('config.schema.json'));
  assert.strictEqual(schema.pluginAlias, 'FritzPlatform');
  assert.strictEqual(schema.pluginType, 'platform');
});

test('platform.js keeps the original plugin and platform names', () => {
  const code = read('src/platform.js');
  assert.match(code, /const PLUGIN_NAME = 'homebridge-fritz-platform';/);
  assert.match(code, /const PLATFORM_NAME = 'FritzPlatform';/);
});

test('index.js registers the platform with the original names', () => {
  assert.match(read('index.js'), /registerPlatform\('homebridge-fritz-platform', 'FritzPlatform'/);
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
