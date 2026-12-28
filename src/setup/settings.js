'use strict';

const { cleanHost, validPort } = require('../utils/utils');
const { SetupError } = require('./errors');

const LISTS = ['devices', 'presence', 'childLock', 'wol', 'smarthome', 'network'];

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
    .map(({ index, name, host, port }) => ({ index, name: String(name || ''), host: cleanHost(host), port }))
    .filter((device) => device.host);

/**
 * The login of a device in the settings, for the connection test.
 */
exports.getLogin = (blocks, index) => {
  const { host, port, username, password, ssl } = section(devicesOf(blocks)[index]);
  return { host, port, username, password, ssl: ssl || false };
};

// HomeKit only wants letters, digits and simple characters in names
exports.toName = (value) =>
  String(value || '')
    .replace(/FRITZ!\s*/gi, 'Fritz')
    .replace(/[^\p{L}\p{N} '.-]/gu, ' ')
    .replace(/\s+/g, ' ')
    .replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '') || 'FritzBox';

const uniqueName = (name, block) => {
  const used = LISTS.flatMap((key) => (Array.isArray(block[key]) ? block[key] : []))
    .filter(isObject)
    .map((entry) => String(entry.name));
  let result = name;

  for (let i = 2; used.includes(result); i++) {
    result = `${name} ${i}`;
  }

  return result;
};

/**
 * Returns the settings with the new FRITZ!Box. Nothing that is already there gets changed.
 */
exports.addBox = (blocks, { box, name, username, password, guestWifi, showBox }) => {
  const result = JSON.parse(JSON.stringify(Array.isArray(blocks) ? blocks : []));
  const block = result[0] || { platform: 'FritzPlatform', name: 'FritzPlatform' };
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

  // The form of Homebridge likes to leave an entry without any content behind. It is used for the new one.
  const free = devices.findIndex((device) => isObject(device) && isEmpty(device.name) && isEmpty(device.host));

  block.devices = free >= 0 ? devices.map((device, i) => (i === free ? entry : device)) : [...devices, entry];
  result[0] = block;

  return { settings: result, name: entry.name };
};
