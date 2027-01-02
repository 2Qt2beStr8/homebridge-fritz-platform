'use strict';

const { PLATFORM_NAME } = require('../utils/platform-name');
const { cleanHost, validPort } = require('../utils/utils');
const { SetupError } = require('./errors');

const LISTS = ['devices', 'presence', 'childLock', 'wol', 'smarthome', 'templates', 'network'];

// The setting that makes an entry of a list unique
const KEYS = { smarthome: 'ain', presence: 'address', templates: 'identifier' };

// The plugin creates these itself
const RESERVED = ['Anyone', 'Guest'];

const isObject = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);
const section = (value) => (isObject(value) ? value : {});
const isEmpty = (value) => value === undefined || value === null || value === '';

const devicesOf = (blocks) =>
  Array.isArray(blocks) && blocks[0] && Array.isArray(blocks[0].devices) ? blocks[0].devices : [];

/**
 * The FRITZ!Box devices of the settings that have an address, without their login.
 */
exports.listConfigured = (blocks) =>
  devicesOf(blocks)
    .map((device, index) => ({ index, ...section(device) }))
    .map(({ index, name, host, port, active, master }) => ({
      index,
      name: String(name || ''),
      host: cleanHost(host),
      port,
      master: Boolean(active && master),
    }))
    .filter((device) => device.host);

/**
 * The login of a device in the settings, for the connection test.
 */
exports.getLogin = (blocks, index) => {
  const { host, port, username, password, ssl } = section(devicesOf(blocks)[index]);
  return { host, port, username, password, ssl: ssl || false };
};

// HomeKit only wants letters, digits and simple characters in names
exports.toName = (value, fallback = 'FritzBox') =>
  String(value || '')
    .replace(/FRITZ!\s*/gi, 'Fritz')
    .replace(/[^\p{L}\p{N} '.-]/gu, ' ')
    .replace(/\s+/g, ' ')
    .replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '') || fallback;

const uniqueName = (name, block) => {
  const used = LISTS.flatMap((key) => (Array.isArray(block[key]) ? block[key] : []))
    .filter(isObject)
    .map((entry) => String(entry.name))
    .concat(RESERVED);
  let result = name;

  for (let i = 2; used.includes(result); i++) {
    result = `${name} ${i}`;
  }

  return result;
};

// The form of Homebridge likes to leave an entry without any content behind. It is used for the new one.
const insert = (list, entry, key) => {
  const free = list.findIndex((item) => isObject(item) && isEmpty(item.name) && isEmpty(item[key]));
  return free >= 0 ? list.map((item, i) => (i === free ? entry : item)) : [...list, entry];
};

/**
 * Returns the settings with the new FRITZ!Box. Nothing that is already there gets changed.
 */
exports.addBox = (blocks, { box, name, username, password, guestWifi, showBox }) => {
  const result = JSON.parse(JSON.stringify(Array.isArray(blocks) ? blocks : []));
  const block = result[0] || { platform: PLATFORM_NAME, name: PLATFORM_NAME };
  const host = cleanHost(box && box.host);

  if (!isObject(block) || (!isEmpty(block.devices) && !Array.isArray(block.devices))) {
    throw new SetupError('settings');
  }

  if (!host) {
    throw new SetupError('address');
  }

  const devices = block.devices || [];

  if (devices.some((device) => isObject(device) && cleanHost(device.host) === host)) {
    throw new SetupError('exists');
  }

  const connection = ['dsl', 'cable', 'repeater'].includes(box.connection) ? box.connection : 'dsl';
  const hasMaster = devices.some((device) => isObject(device) && device.active && device.master);

  const entry = {
    active: true,
    name: uniqueName(exports.toName(name || box.name), block),
    host,
    port: validPort(box.port, 49000),
    username: String(username || ''),
    password: String(password || ''),
    connection,
    master: connection !== 'repeater' && !hasMaster,
    ssl: true,
    tr064: true,
    wifiUnits: box.wifiUnits > 0 ? box.wifiUnits : 2,
    hide: !showBox,
    ...(guestWifi ? { options: { wifi_guest: 'switch' } } : {}),
  };

  block.devices = insert(devices, entry, 'host');
  result[0] = block;

  return { settings: result, name: entry.name };
};

/**
 * Entries of a list (for example "smarthome") in the settings.
 */
exports.listEntries = (blocks, key) => {
  const list = Array.isArray(blocks) && section(blocks[0])[key];
  return Array.isArray(list) ? list.filter(isObject) : [];
};

/**
 * Returns the settings with new entries at the end of the lists, for example "smarthome" and "presence". Everything else stays the same.
 */
exports.addEntries = (blocks, entries) => {
  const result = JSON.parse(JSON.stringify(Array.isArray(blocks) ? blocks : []));
  const block = result[0];

  if (!isObject(block)) {
    throw new SetupError('settings');
  }

  Object.entries(entries).forEach(([key, list]) => {
    if (list.length && !isEmpty(block[key]) && !Array.isArray(block[key])) {
      throw new SetupError('settings');
    }

    list.forEach((entry) => {
      const name = uniqueName(exports.toName(entry.name, 'Device'), block);
      block[key] = insert(block[key] || [], { active: true, ...entry, name }, KEYS[key]);
    });
  });

  return result;
};
