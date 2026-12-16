'use strict';

const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const schema = JSON.parse(fs.readFileSync(path.join(root, 'config.schema.json'), 'utf8'));
const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));

function walk(node, visit) {
  if (Array.isArray(node)) return node.forEach((n) => walk(n, visit));
  if (node && typeof node === 'object') {
    visit(node);
    Object.values(node).forEach((n) => walk(n, visit));
  }
}

test('schema is an object schema with a name property', () => {
  assert.strictEqual(schema.schema.type, 'object');
  assert.ok(schema.schema.properties.name);
  assert.strictEqual(schema.pluginAlias, 'FritzPlatform');
});

test('schema has no boolean "required" flags (only arrays)', () => {
  walk(schema, (node) => {
    if ('required' in node) assert.ok(Array.isArray(node.required), 'required must be an array');
  });
});

test('required lists only name existing properties', () => {
  walk(schema.schema, (node) => {
    if (Array.isArray(node.required) && node.properties) {
      node.required.forEach((key) => assert.ok(key in node.properties, `unknown required key ${key}`));
    }
  });
});

test('package.json declares supports-hap keyword', () => {
  assert.ok(pkg.keywords.includes('supports-hap'));
});

test('example configurations are valid JSON and use the platform alias', () => {
  const example = JSON.parse(fs.readFileSync(path.join(root, 'example', 'example-config-7690.json'), 'utf8'));
  assert.strictEqual(example.platform, schema.pluginAlias);
});
