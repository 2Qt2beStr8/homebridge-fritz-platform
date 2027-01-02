'use strict';

const crypto = require('crypto');
const fs = require('fs-extra');
const logger = require('./logger');

// ["a", "b"] or a single value -> list of texts
exports.toList = (value) =>
  (Array.isArray(value) ? value : [value])
    .filter((entry) => ['string', 'number'].includes(typeof entry) && entry !== '')
    .map(String);

// Number between 1 and 65535
exports.validPort = (port, fallback) => {
  const number = Number(port);
  return typeof port !== 'boolean' && Number.isInteger(number) && number > 0 && number < 65536 ? number : fallback;
};

// accepts "http://192.168.178.1/" as well, only the address is needed
exports.cleanHost = (host) => {
  const address = String(host || '')
    .trim()
    .replace(/^https?:\/\//i, '')
    .replace(/[/?#].*$/, '')
    .replace(/^.*@/, '');

  try {
    new URL(`http://${address}:80`);
    return address;
  } catch {
    return '';
  }
};

const isObject = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);
const section = (value) => (isObject(value) ? value : {});
const positive = (value, fallback) => (Number(value) > 0 ? Number(value) : fallback);
const texts = (value) =>
  Object.fromEntries(Object.entries(section(value)).filter(([, text]) => typeof text === 'string'));

// A list of the settings. A typo in a manually edited config.json must not stop Homebridge, so everything that is no
// list or no entry is reported and left out. Then "damaged" is set, so that no accessory gets lost because of it.
const entries = (config, key, result) => {
  const value = config[key];

  if (value === undefined || value === null) {
    return [];
  }

  if (!Array.isArray(value)) {
    logger.warn(`"${key}" has to be a list. It will be ignored, please check your settings.`);
    result.damaged = true;
    return [];
  }

  if (!value.every(isObject)) {
    logger.warn(`"${key}" contains an entry that can not be read. It will be ignored, please check your settings.`);
    result.damaged = true;
  }

  // a name like 101 is a number in the config.json
  return value.filter(isObject).map((entry) => ({
    ...entry,
    name: ['string', 'number'].includes(typeof entry.name) ? String(entry.name) : undefined,
  }));
};

exports.generateConfig = (config) => {
  const extras = section(config.extras);
  const options = section(config.options);
  const polling = section(options.polling);
  const presence = section(options.presence);
  const status = section(options.status);
  const reboot = section(options.reboot);
  const telegram = section(config.telegram);
  const messages = section(telegram.messages);

  const lists = { damaged: false };
  ['devices', 'presence', 'childLock', 'wol', 'smarthome', 'templates', 'network'].forEach(
    (key) => (lists[key] = entries(config, key, lists))
  );

  return {
    name: config.name || 'FritzBoxHome',
    debug: config.debug || false,
    ...lists,
    callmonitor: section(config.callmonitor),
    extras: {
      alarm: section(extras.alarm),
      wakeup: section(extras.wakeup),
      ringlock: section(extras.ringlock),
      phoneBook: section(extras.phoneBook),
      dnsServer: section(extras.dnsServer),
      fallbackInternet: section(extras.fallbackInternet),
    },
    options: {
      polling: {
        timer: positive(polling.timer, 15),
        timerSmarthomeButtons: positive(polling.timerSmarthomeButtons, 5),
        exclude: exports.toList(polling.exclude),
      },
      presence: {
        anyone: Boolean(presence.anyone),
        guest: Boolean(presence.guest),
        accType: presence.accType || 'occupancy',
      },
      status: {
        internet: Boolean(status.internet),
        update: Boolean(status.update),
        problem: Boolean(status.problem),
        problemIgnore: exports.toList(status.problemIgnore),
      },
      reboot: {
        on: typeof reboot.on === 'string' && reboot.on,
        off: typeof reboot.off === 'string' && reboot.off,
      },
    },
    telegram: {
      active: Boolean(telegram.active),
      token: telegram.token || false,
      chatID: telegram.chatID || false,
      messages: Object.fromEntries(
        ['presence', 'callmonitor', 'alarm', 'reboot', 'network', 'outlet'].map((name) => [name, texts(messages[name])])
      ),
    },
  };
};

// The Eve history of a former setting (for example "Power Meter"), if the accessory has no history any more
exports.removeHistory = (accessory) =>
  accessory.services
    .filter((service) => service.UUID === 'E863F007-079E-48FF-8F27-9C2605A29F52')
    .forEach((service) => accessory.removeService(service));

exports.createPluginStorageDir = async (path) => {
  try {
    await fs.ensureDir(path);
  } catch {
    logger.warn('Can not create fritzbox directory into your homebridge directory. Please create it manually.');
  }
};

//github.com/homebridge/HAP-NodeJS/blob/master/src/lib/util/uuid.ts
exports.UUIDgenerate = (data) => {
  const sha1sum = crypto.createHash('sha1');
  sha1sum.update(data);
  const s = sha1sum.digest('hex');
  let i = -1;
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    i += 1;
    switch (c) {
      case 'y':
        return ((parseInt('0x' + s[i], 16) & 0x3) | 0x8).toString(16);
      case 'x':
      default:
        return s[i];
    }
  });
};

exports.validIP = (ip) => {
  if (
    /^(25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\.(25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\.(25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\.(25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)$/.test(
      ip
    )
  ) {
    return ip;
  }

  return false;
};

exports.validMAC = (mac) => {
  // the FRITZ!Box uses upper case letters and colons
  if (/^([0-9A-F]{2}[:-]){5}([0-9A-F]{2})$/i.test(mac)) {
    return mac.toUpperCase().replace(/-/g, ':');
  }

  return false;
};
