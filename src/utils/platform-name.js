'use strict';

/*
 * The name of the platform in the config.json was "FritzPlatform" up to version 6, like in the original plugin. The old
 * name still works. Homebridge stores the platform name with every accessory and removes all accessories of a name that
 * is not in the config.json any more, and Apple Home then forgets their rooms and automations. So if the name in the
 * config.json was changed, the stored accessories have to get the new name, too, before Homebridge restores them.
 */

const fs = require('fs');
const path = require('path');

const PLUGIN_NAME = 'homebridge-fritz-platform';
const PLATFORM_NAME = 'FritzBoxHome';
const OLD_PLATFORM_NAME = 'FritzPlatform';

const NAMES = [PLATFORM_NAME, OLD_PLATFORM_NAME];

const isObject = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);

// Homebridge also accepts "<plugin>.<platform>"
const toPlatformName = (value) =>
  String(value || '')
    .split('.')
    .pop();

const readJson = (file) => JSON.parse(fs.readFileSync(file, 'utf8'));

// Never leaves a half written file behind
const writeJson = (file, content) => {
  const temporary = `${file}.fritz-tmp`;
  fs.writeFileSync(temporary, JSON.stringify(content), { mode: fs.statSync(file).mode });
  fs.renameSync(temporary, file);
};

const platformsOf = (config) => (isObject(config) && Array.isArray(config.platforms) ? config.platforms : []);

const isOurs = (block) => isObject(block) && NAMES.includes(toPlatformName(block.platform));

// The file with the accessories of the main bridge or of the child bridge the plugin runs on
const cacheFile = (block) => {
  if (!isObject(block._bridge)) return 'cachedAccessories';
  const id = String(block._bridge.username || '')
    .replace(/:/g, '')
    .toUpperCase();
  return /^[0-9A-F]{12}$/.test(id) ? `cachedAccessories.${id}` : null;
};

/**
 * Gives the stored accessories the platform name of the config.json. Returns how many were changed.
 */
const moveAccessories = (configPath, accessoryPath, { onlyMainBridge = false } = {}) => {
  const blocks = platformsOf(readJson(configPath)).filter(isOurs);
  // With both names in the config.json nobody can say which accessory belongs to which of them
  if (blocks.length !== 1) return 0;

  const [block] = blocks;
  const name = toPlatformName(block.platform);
  const fileName = cacheFile(block);
  if (!fileName || (onlyMainBridge && block._bridge)) return 0;

  const file = path.join(accessoryPath, fileName);
  if (!fs.existsSync(file)) return 0;

  const accessories = readJson(file);
  if (!Array.isArray(accessories)) return 0;

  const moved = accessories.filter(
    (accessory) =>
      isObject(accessory) &&
      String(accessory.plugin).replace(/^@[^/]+\//, '') === PLUGIN_NAME &&
      NAMES.includes(accessory.platform) &&
      accessory.platform !== name
  );
  if (moved.length === 0) return 0;

  moved.forEach((accessory) => (accessory.platform = name));
  writeJson(file, accessories);
  return moved.length;
};

// A child bridge that is restarted alone still runs with the name it had when Homebridge was started
const isChildBridge = () => /childBridgeFork/.test(String(process.argv[1]));

/*
 * On the main bridge the accessories only get the new name if this version is already running when Homebridge is
 * stopped. After an update from version 6 the old one runs until the restart. So the running plugin leaves a note with
 * its process id, and the settings page offers the new name only if this process is still there.
 */
const noteFile = (storagePath, child) => path.join(storagePath, 'fritzbox', `running-${child ? 'child' : 'main'}.json`);

const writeNote = (storagePath, child) => {
  const file = noteFile(storagePath, child);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify({ pid: process.pid }));
};

const isRunning = (storagePath, child) => {
  try {
    const { pid } = readJson(noteFile(storagePath, child));
    if (!Number.isInteger(pid) || pid <= 0) return false;
    process.kill(pid, 0); // only asks if the process exists
    return true;
  } catch (err) {
    return err.code === 'EPERM'; // it exists, but belongs to another user
  }
};

const removeNote = (storagePath, child) => {
  const file = noteFile(storagePath, child);
  if (readJson(file).pid === process.pid) fs.unlinkSync(file);
};

/**
 * Called when Homebridge loads the plugin. At a start of Homebridge this is before the child bridges are started. The
 * main bridge has read its accessories by then, so they get the new name at the end of the run before.
 */
const watchPlatformName = (api) => {
  if (!api.user || typeof api.user.configPath !== 'function') return;

  const child = isChildBridge();
  const storagePath = api.user.storagePath();

  try {
    if (hasOldName(readJson(api.user.configPath()))) writeNote(storagePath, child);
  } catch {
    // without the note the settings page asks for a restart
  }

  api.on('shutdown', () => {
    try {
      removeNote(storagePath, child);
    } catch {
      // there was none
    }
  });

  if (child) return;

  const move = (options) => {
    try {
      const count = moveAccessories(api.user.configPath(), api.user.cachedAccessoryPath(), options);
      if (count > 0) {
        console.log(`[FritzBoxHome] ${count} stored accessories got the new platform name.`);
      }
    } catch (err) {
      // no config.json yet, or not readable: nothing is changed then
      if (err.code !== 'ENOENT') {
        console.error(`[FritzBoxHome] The stored accessories could not be changed: ${err.message}`);
      }
    }
  };

  move();
  api.on('shutdown', () => move({ onlyMainBridge: true }));
};

const namesIn = (config) =>
  platformsOf(config)
    .filter(isOurs)
    .map((block) => toPlatformName(block.platform));

/**
 * Is there a configuration with the old name, and none with the new one?
 */
const hasOldName = (config) => {
  const names = namesIn(config);
  return names.length === 1 && names[0] === OLD_PLATFORM_NAME;
};

/**
 * Can the name be changed without losing accessories? A child bridge gets the new names at the next start of Homebridge
 * in any case, the main bridge only if this version is running on it.
 */
const canRename = (config, storagePath) => {
  const block = platformsOf(config).find(isOurs);
  return isRunning(storagePath, false) || (isObject(block) && isObject(block._bridge) && isRunning(storagePath, true));
};

const hasNewName = (config) => namesIn(config).includes(PLATFORM_NAME);

/**
 * Changes the name in the config.json. The former file is stored with the backups of Homebridge first.
 */
const renameInConfig = (configPath, storagePath) => {
  const original = fs.readFileSync(configPath, 'utf8');
  const config = JSON.parse(original);
  if (!hasOldName(config)) return false;

  const backups = path.join(storagePath, 'backups', 'config');
  fs.mkdirSync(backups, { recursive: true });
  fs.writeFileSync(path.join(backups, `config.json.${Date.now()}`), original, { mode: fs.statSync(configPath).mode });

  config.platforms.find(isOurs).platform = PLATFORM_NAME;
  // not replaced by a new file: in Docker the config.json can be a single mounted file
  fs.writeFileSync(configPath, JSON.stringify(config, null, 4));
  return true;
};

module.exports = {
  PLUGIN_NAME,
  PLATFORM_NAME,
  OLD_PLATFORM_NAME,
  toPlatformName,
  moveAccessories,
  watchPlatformName,
  hasOldName,
  hasNewName,
  canRename,
  renameInConfig,
  readJson,
};
