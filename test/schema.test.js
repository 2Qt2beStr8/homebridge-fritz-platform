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

test('the values of every choice fit the type of the setting', () => {
  walk(schema.schema, (node) => {
    if (!Array.isArray(node.oneOf) || !node.type) return;
    const type = node.type === 'integer' ? 'number' : node.type;
    node.oneOf.flatMap((option) => option.enum).forEach((v) => assert.strictEqual(typeof v, type, node.title));
  });
});

test('settings are shown for the types that use them', () => {
  const settings = schema.schema.properties.smarthome.items.properties;
  const shown = (name, device) =>
    new Function('model', 'arrayIndices', settings[name].condition.functionBody)({ smarthome: [device] }, [0]);

  assert.strictEqual(shown('humidity', { accType: 'temperature' }), true);
  assert.strictEqual(shown('humidity', { accType: 'lightbulb' }), false);
  assert.strictEqual(shown('readOnly', { accType: 'switch' }), true);
  walk(schema, (node) => {
    if (node.functionBody) assert.match(node.functionBody, /^(try \{ )?return /);
  });
});

test('package.json declares supports-hap keyword', () => {
  assert.ok(pkg.keywords.includes('supports-hap'));
});

test('example configurations are valid JSON and use the platform alias', () => {
  const example = JSON.parse(fs.readFileSync(path.join(root, 'example', 'example-config-7690.json'), 'utf8'));
  assert.strictEqual(example.platform, schema.pluginAlias);
});

test('the complete example configuration is valid JSON and only uses known settings', () => {
  const example = JSON.parse(fs.readFileSync(path.join(root, 'example', 'example-config.json'), 'utf8')).platforms[0];
  const { platform, ...config } = example;
  assert.strictEqual(platform, schema.pluginAlias);

  const check = (value, node, where) => {
    if (Array.isArray(value)) return value.forEach((item, i) => check(item, node.items, `${where}[${i}]`));
    if (value && typeof value === 'object') {
      Object.entries(value).forEach(([key, item]) => {
        assert.ok(node.properties[key], `unknown setting ${where}.${key}`);
        check(item, node.properties[key], `${where}.${key}`);
      });
    }
  };
  check(config, schema.schema, 'config');
});

test('links in the documentation point to existing files', () => {
  const files = [
    'README.md',
    'DEBUG.md',
    'CONTRIBUTING.md',
    'example/MultipleInstances.md',
    ...['docs', 'docs/de'].flatMap((folder) =>
      fs
        .readdirSync(path.join(root, folder))
        .filter((f) => f.endsWith('.md'))
        .map((f) => `${folder}/${f}`)
    ),
  ];
  for (const file of files) {
    const text = fs.readFileSync(path.join(root, file), 'utf8');
    for (const [, link] of text.matchAll(/\]\((?!\w+:|#)([^)#\s]+)/g)) {
      assert.ok(fs.existsSync(path.join(root, path.dirname(file), link)), `${file}: ${link} does not exist`);
    }
    for (const [, target] of text.matchAll(/2Qt2beStr8\/homebridge-fritz-platform\/master\/([^)"\s]+)/g)) {
      assert.ok(fs.existsSync(path.join(root, target)), `${file}: ${target} does not exist`);
    }
  }
});

const TEXT_KEYS = ['title', 'description', 'placeholder', 'buttonText', 'footerDisplay'];
const german = JSON.parse(fs.readFileSync(path.join(root, pkg.directories.schemas, 'config.schema.de.json'), 'utf8'));

function withoutTexts(node) {
  if (Array.isArray(node)) return node.map(withoutTexts);
  if (!node || typeof node !== 'object') return node;
  return Object.fromEntries(
    Object.entries(node).map(([key, value]) => [
      key,
      TEXT_KEYS.includes(key) && typeof value === 'string' ? 'text' : withoutTexts(value),
    ])
  );
}

test('the German form has the same settings, values and conditions as the English one', () => {
  assert.deepStrictEqual(withoutTexts(german), withoutTexts(schema));
});

test('every description and button of the German form is translated', () => {
  const texts = (form) => {
    const found = [];
    walk(form, (node) => {
      ['description', 'buttonText', 'footerDisplay'].forEach((key) => {
        if (typeof node[key] === 'string') found.push(node[key]);
      });
    });
    return found;
  };
  const english = texts(schema);
  texts(german).forEach((text, i) => assert.notStrictEqual(text, english[i]));
});

test('every section has its own heading in both languages', () => {
  // without a title Homebridge shows the internal name of the setting
  [schema, german].forEach((form) => {
    Object.entries(form.schema.properties).forEach(([name, setting]) => assert.ok(setting.title, name));
    walk(form.schema.properties, (node) => {
      if (['array', 'object'].includes(node.type)) assert.ok(node.title, JSON.stringify(node).slice(0, 100));
    });
  });
});
