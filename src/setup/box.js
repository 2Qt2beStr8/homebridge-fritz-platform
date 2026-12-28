'use strict';

const { requestXml } = require('../lib/fritzbox/request');
const { cleanHost, validPort } = require('../utils/utils');
const { SetupError, toSetupError } = require('./errors');

const DEFAULT_PORT = 49000;

// Everything here is answered by the FRITZ!Box without a login, so it is fast or it fails
const QUICK = { timeout: 3000, retries: 0 };

const toArray = (value) => (value === undefined ? [] : Array.isArray(value) ? value : [value]);
const text = (value) => (typeof value === 'string' ? value.trim() : '');

const listServices = (device) => [
  ...toArray(device && device.serviceList && device.serviceList.service),
  ...toArray(device && device.deviceList && device.deviceList.device).flatMap(listServices),
];

const kindOf = (model) => (/repeater/i.test(model) ? 'repeater' : /powerline/i.test(model) ? 'powerline' : 'box');

// "285.08.20" -> "8.20"
const versionOf = (value) => {
  const match = /(\d+)\.(\d+)(?:-\d+)?$/.exec(text(value));
  return match ? `${parseInt(match[1])}.${match[2]}` : '';
};

const summary = (model, details) => {
  const kind = kindOf(model);

  return {
    model,
    kind,
    connection: kind !== 'box' ? 'repeater' : /cable/i.test(model) ? 'cable' : 'dsl',
    ...details,
  };
};

// Without TR-064 (access for applications) the box still tells its model
const readLocked = async (host) => {
  const result = await requestXml(`http://${host}/jason_boxinfo.xml`, QUICK).catch(() => null);
  const info = (result && result['j:BoxInfo']) || {};
  const model = text(info['j:Name']);

  return /fritz/i.test(model)
    ? summary(model, { host, port: DEFAULT_PORT, name: model, version: versionOf(info['j:Version']), locked: true })
    : null;
};

/**
 * Asks a FRITZ!Box or a FRITZ!Repeater who it is. No login is needed for this.
 */
exports.describe = async (address, port) => {
  const host = cleanHost(address);

  if (!host) {
    throw new SetupError('address');
  }

  port = validPort(port, DEFAULT_PORT);
  let root;

  try {
    const result = await requestXml(`http://${host}:${port}/tr64desc.xml`, QUICK);
    root = result && result.root;
  } catch (err) {
    const locked = await readLocked(host);

    if (locked) {
      return locked;
    }

    const error = toSetupError(err);
    throw ['address', 'unreachable'].includes(error.code) ? error : new SetupError('unknown');
  }

  const device = (root && root.device) || {};
  const model = text(device.modelName) || text(device.friendlyName);

  if (![model, text(device.manufacturer)].some((value) => /fritz|avm/i.test(value))) {
    throw new SetupError('unknown');
  }

  // one unit per Wi-Fi band plus the guest Wi-Fi
  const wifi = new Set(
    listServices(device).map((service) => (/WLANConfiguration\d+$/.exec(service.serviceId) || [])[0])
  );
  wifi.delete(undefined);

  return summary(model, {
    host,
    port,
    id: text(device.UDN).toLowerCase(),
    name: text(device.friendlyName) || model,
    version: versionOf(root.systemVersion && root.systemVersion.Display),
    wifiUnits: wifi.size > 1 ? wifi.size - 1 : wifi.size,
    locked: false,
  });
};

/**
 * The names of the FRITZ!Box users, as the login page of the FRITZ!Box shows them in the home network.
 * Some boxes do not tell them, then the list is empty.
 */
exports.listUsers = async (address) => {
  const host = cleanHost(address);
  const result = host ? await requestXml(`http://${host}/login_sid.lua?version=2`, QUICK).catch(() => null) : null;
  const info = (result && result.SessionInfo) || {};
  const users = toArray(info.Users && info.Users.User)
    .map((user) => ({ name: text(typeof user === 'string' ? user : user && user._), last: Boolean(user && user.$) }))
    .filter((user) => user.name);

  return {
    users: users.map((user) => user.name),
    last: (users.find((user) => user.last) || {}).name || '',
    blockTime: parseInt(info.BlockTime) || 0,
  };
};
