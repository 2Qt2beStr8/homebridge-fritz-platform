'use strict';

const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const {
  hasNewName,
  hasOldName,
  moveAccessories,
  renameInConfig,
  watchPlatformName,
} = require('../src/utils/platform-name');

const setup = (t, platforms, caches) => {
  const storage = fs.mkdtempSync(path.join(os.tmpdir(), 'fritz-name-'));
  t.after(() => fs.rmSync(storage, { recursive: true, force: true }));
  const config = path.join(storage, 'config.json');
  const accessories = path.join(storage, 'accessories');
  fs.mkdirSync(accessories);
  fs.writeFileSync(config, JSON.stringify({ bridge: { pin: 'x' }, platforms }));
  Object.entries(caches).forEach(([name, content]) =>
    fs.writeFileSync(path.join(accessories, name), JSON.stringify(content))
  );
  const read = (name) => JSON.parse(fs.readFileSync(path.join(accessories, name), 'utf8'));
  return { storage, config, accessories, read };
};

const accessory = (platform, plugin = 'homebridge-fritz-platform', more = {}) => ({
  plugin,
  platform,
  context: { a: 1 },
  UUID: 'u',
  ...more,
});
const child = { username: '0e:58:E3:55:D2:2A' };
const CHILD = 'cachedAccessories.0E58E355D22A';

test('the name in the config.json is changed, and everything else stays', (t) => {
  const block = { platform: 'FritzPlatform', name: 'FritzBox', _bridge: child, devices: [{ name: 'ä' }] };
  const { storage, config } = setup(t, [{ platform: 'config' }, block, { platform: 'Other' }], {});
  const before = fs.readFileSync(config, 'utf8');

  assert.strictEqual(renameInConfig(config, storage), true);
  assert.deepStrictEqual(JSON.parse(fs.readFileSync(config, 'utf8')), {
    bridge: { pin: 'x' },
    platforms: [{ platform: 'config' }, { ...block, platform: 'FritzBoxHome' }, { platform: 'Other' }],
  });
  const backups = path.join(storage, 'backups', 'config');
  const [backup] = fs.readdirSync(backups);
  assert.match(backup, /^config\.json\.\d+$/);
  assert.strictEqual(fs.readFileSync(path.join(backups, backup), 'utf8'), before);
  assert.strictEqual(renameInConfig(config, storage), false);
});

test('the old name is only reported without the new one', () => {
  const names = (...list) => hasOldName({ platforms: list.map((platform) => ({ platform })) });
  assert.strictEqual(names('config', 'FritzPlatform'), true);
  assert.strictEqual(names('homebridge-fritz-platform.FritzPlatform'), true);
  assert.strictEqual(names('FritzBoxHome'), false);
  assert.strictEqual(names('FritzBoxHome', 'FritzPlatform'), false);
  assert.strictEqual(names(), false);
  assert.strictEqual(hasOldName({}), false);
  assert.strictEqual(hasNewName({ platforms: [{ platform: 'FritzPlatform' }] }), false);
  assert.strictEqual(hasNewName({ platforms: [{ platform: 'FritzBoxHome' }] }), true);
  assert.strictEqual(hasOldName({ platforms: [null, 'x'] }), false);
});

test('stored accessories get the name of the config.json, in both directions', (t) => {
  const others = [accessory('FritzPlatform', 'homebridge-other'), accessory('Tuya', '@x/homebridge-tuya')];
  const ours = [accessory('FritzPlatform'), accessory('FritzPlatform', '@minguyen68/homebridge-fritz-platform')];
  const { config, accessories, read } = setup(t, [{ platform: 'FritzBoxHome', _bridge: child }], {
    [CHILD]: [...ours, ...others],
    cachedAccessories: ours,
  });

  assert.strictEqual(moveAccessories(config, accessories), 2);
  assert.deepStrictEqual(read(CHILD), [...ours.map((entry) => ({ ...entry, platform: 'FritzBoxHome' })), ...others]);
  assert.deepStrictEqual(read('cachedAccessories'), ours, 'accessories of another bridge stay');
  assert.strictEqual(moveAccessories(config, accessories), 0);

  // back to a backup of the configuration
  fs.writeFileSync(config, JSON.stringify({ platforms: [{ platform: 'FritzPlatform', _bridge: child }] }));
  assert.strictEqual(moveAccessories(config, accessories), 2);
  assert.deepStrictEqual(read(CHILD)[0], ours[0]);
});

test('nothing is changed if it is not clear what to do', (t) => {
  const cache = { cachedAccessories: [accessory('FritzPlatform')], [CHILD]: { broken: true } };
  [
    [{ platform: 'FritzBoxHome' }, { platform: 'FritzPlatform' }],
    [{ platform: 'FritzPlatform' }],
    [{ platform: 'FritzBoxHome', _bridge: child }],
    [{ platform: 'FritzBoxHome', _bridge: { username: '../../x' } }],
    [{ platform: 'FritzBoxHome', _bridge: {} }],
    [],
  ].forEach((platforms) => {
    const { config, accessories, read } = setup(t, platforms, cache);
    assert.strictEqual(moveAccessories(config, accessories), 0, JSON.stringify(platforms));
    assert.deepStrictEqual(read('cachedAccessories'), cache.cachedAccessories);
  });
});

test('the main bridge gets the new names at the end, a restarted child bridge changes nothing', (t) => {
  const run = (platforms, caches) => {
    const files = setup(t, platforms, caches);
    const api = {
      user: { configPath: () => files.config, cachedAccessoryPath: () => files.accessories },
      on: (event, handler) => (api[event] = handler),
    };
    return { ...files, api };
  };

  const main = run([{ platform: 'FritzPlatform' }], { cachedAccessories: [accessory('FritzPlatform')] });
  watchPlatformName(main.api);
  renameInConfig(main.config, main.storage);
  main.api.shutdown();
  assert.strictEqual(main.read('cachedAccessories')[0].platform, 'FritzBoxHome');

  const { argv } = process;
  t.after(() => (process.argv = argv));
  process.argv = [argv[0], '/x/homebridge/dist/childBridgeFork.js'];
  const fork = run([{ platform: 'FritzBoxHome', _bridge: child }], { [CHILD]: [accessory('FritzPlatform')] });
  watchPlatformName(fork.api);
  assert.strictEqual(fork.read(CHILD)[0].platform, 'FritzPlatform');
  assert.strictEqual(fork.api.shutdown, undefined);

  // without a config.json
  watchPlatformName({ user: { configPath: () => '/nowhere', cachedAccessoryPath: () => '/nowhere' }, on: () => {} });
});
