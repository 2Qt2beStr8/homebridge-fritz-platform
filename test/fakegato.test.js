'use strict';

// Tests for the vendored fakegato-history copy (src/lib/fakegato-history).
// The Google Drive backend was removed there; the "fs" storage used by the plugin must keep working.

const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const dir = '../src/lib/fakegato-history/';
const { FakeGatoStorage } = require(dir + 'fakegato-storage');

const quietLog = { debug() {} };
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'fakegato-test-'));
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

test('storage: fs write, read and remove round trip', async () => {
  const folder = tmp();
  const storage = new FakeGatoStorage({ log: quietLog });
  const service = { accessoryName: 'Test' };
  let ready = false;

  storage.addWriter(service, { storage: 'fs', path: folder, filename: 'test.json', onReady: () => (ready = true) });
  assert.ok(ready);

  await new Promise((resolve) => storage.write({ service, data: '[{"time":1}]', callback: resolve }));
  assert.strictEqual(fs.readFileSync(path.join(folder, 'test.json'), 'utf8'), '[{"time":1}]');

  const content = await new Promise((resolve, reject) =>
    storage.read({ service, callback: (err, data) => (err ? reject(err) : resolve(data)) })
  );
  assert.strictEqual(content, '[{"time":1}]');

  await new Promise((resolve) => storage.remove({ service, callback: resolve }));
  assert.ok(!fs.existsSync(path.join(folder, 'test.json')));
  fs.rmSync(folder, { recursive: true, force: true });
});

test('storage: unsupported storage type does not block later writers', async () => {
  const folder = tmp();
  const storage = new FakeGatoStorage({ log: quietLog });

  storage.addWriter({ accessoryName: 'Drive' }, { storage: 'googleDrive' });
  assert.strictEqual(storage.addingWriter, false);

  let ready = false;
  storage.addWriter({ accessoryName: 'Fs' }, { storage: 'fs', path: folder, onReady: () => (ready = true) });
  assert.ok(ready);
  fs.rmSync(folder, { recursive: true, force: true });
});

test('fakegato-history does not need googleapis', () => {
  const source = fs
    .readdirSync(path.join(__dirname, dir), { recursive: true })
    .filter((file) => file.endsWith('.js'))
    .map((file) => fs.readFileSync(path.join(__dirname, dir, file), 'utf8'))
    .join('\n');
  assert.doesNotMatch(source, /googleapis|googleDrive/);
});

test('history service stores entries in a file and reloads them', async () => {
  const folder = tmp();

  // Minimal stand-in for the HAP classes the module extends
  class Characteristic {
    constructor(name, uuid, props) {
      this.displayName = name;
      this.UUID = uuid;
      this.props = props;
    }
    setProps() {}
    getDefaultValue() {}
    on() {
      return this;
    }
    setValue() {
      return this;
    }
  }
  class Service {
    constructor(name, uuid) {
      this.displayName = name;
      this.UUID = uuid;
      this.characteristics = {};
    }
    addCharacteristic(characteristic) {
      const instance = typeof characteristic === 'function' ? new characteristic() : characteristic;
      this.characteristics[instance.UUID || instance.constructor.name] = instance;
      return instance;
    }
    getCharacteristic() {
      return new Characteristic('x', 'x', {});
    }
  }
  const hap = {
    Service,
    Characteristic,
    Formats: { DATA: 'data', UINT32: 'uint32', UINT16: 'uint16', UINT8: 'uint8', STRING: 'string' },
    Perms: { READ: 'pr', WRITE: 'pw', NOTIFY: 'ev', PAIRED_READ: 'pr', PAIRED_WRITE: 'pw' },
  };
  const homebridge = { hap, user: { storagePath: () => folder } };

  const History = require(dir + 'fakegato-history')(homebridge);
  const accessory = { displayName: 'Steckdose', log: quietLog };

  const first = new History('energy', accessory, { storage: 'fs', path: folder, disableTimer: true, log: quietLog });
  await wait(100);
  const now = Math.floor(Date.now() / 1000);
  first.addEntry({ time: now - 60, power: 12 });
  first.addEntry({ time: now, power: 34 });
  await wait(300);

  const files = fs.readdirSync(folder).filter((file) => file.endsWith('_persist.json'));
  assert.strictEqual(files.length, 1, 'one history file expected');
  assert.match(files[0], /Steckdose_persist\.json$/);
  const saved = JSON.parse(fs.readFileSync(path.join(folder, files[0]), 'utf8'));
  assert.ok(saved.history.filter(Boolean).length >= 2, 'entries must be saved');

  // A new service for the same accessory (as after a Homebridge restart) must pick the history up again
  const second = new History('energy', accessory, { storage: 'fs', path: folder, disableTimer: true, log: quietLog });
  await wait(300);
  assert.strictEqual(second.usedMemory, saved.usedMemory);
  assert.strictEqual(second.initialTime, saved.initialTime);
  assert.ok(second.history.filter(Boolean).length >= 2, 'entries must be loaded again');

  // An empty file (power failure while writing) must not block the history forever
  fs.writeFileSync(path.join(folder, files[0]), '');
  const third = new History('energy', accessory, { storage: 'fs', path: folder, disableTimer: true, log: quietLog });
  assert.ok(third.getInitialTime() >= now, 'a number even before the history is loaded');
  await wait(300);
  assert.strictEqual(third.isHistoryLoaded(), true);

  fs.rmSync(folder, { recursive: true, force: true });
});
