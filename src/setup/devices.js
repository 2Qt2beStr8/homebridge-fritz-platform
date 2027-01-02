'use strict';

const { findDevice, findGroup } = require('../accessories/smarthome/smarthome.find');
const { addEntries, listEntries } = require('./settings');

const clean = (value) => String(value || '').replace(/\s/g, '');
const normalize = (address) => clean(address).toUpperCase().replace(/-/g, ':');

const SMOKE_DETECTOR = 516; // type of a HAN-FUN unit

const isPhone = (name) => /phone|handy|android|galaxy|pixel/i.test(name);

/**
 * The settings that fit to a smart home device, or null if the plugin can not show it.
 */
const suggest = (device) => {
  const battery = device.battery ? { battery: true } : {};

  if (device.thermostat) {
    return { accType: 'thermostat', ...battery };
  }

  if (device.switch) {
    return { accType: 'switch', ...(device.powermeter ? { energy: true } : {}) };
  }

  if (device.light) {
    return {
      accType: 'lightbulb',
      ...(device.light.brightness ? { brightness: true } : {}),
      ...(device.light.color ? { color: true } : {}),
    };
  }

  if (device.blind) {
    return { accType: 'blind', ...battery };
  }

  if (device.button) {
    return {
      accType: 'button',
      buttons: device.button.top_right ? 4 : 1,
      ...(device.button.long ? { longPress: true } : {}),
      ...(device.temperature ? { temperature: true } : {}),
      ...(device.humidity ? { humidity: true } : {}),
      ...battery,
    };
  }

  // the read head of an electricity meter has one device per direction
  if (device.powermeter && /-[12]$/.test(device.ain)) {
    return { accType: 'meter' };
  }

  if (device.alert) {
    return { accType: device.unit === SMOKE_DETECTOR ? 'smoke' : 'contact', ...battery };
  }

  if (device.temperature) {
    return { accType: 'temperature', ...(device.humidity ? { humidity: true } : {}), ...battery };
  }

  return null;
};

/**
 * The same for a group.
 */
const suggestGroup = (group) => {
  const light = group.light && {
    ...(group.light.brightness ? { brightness: true } : {}),
    ...(group.light.color ? { color: true } : {}),
  };

  if (group.thermostat) {
    return { group: true, accTypeGroup: 'thermostat', ...(group.battery ? { battery: true } : {}) };
  }

  if (group.switch) {
    return {
      group: true,
      accTypeGroup: group.light ? 'switch-lightbulb' : 'switch',
      ...(group.powermeter ? { energy: true } : {}),
      ...light,
    };
  }

  return group.light ? { group: true, accTypeGroup: 'lightbulb', ...light } : null;
};

/**
 * The devices of the FRITZ!Box for the page, with a mark for those that are already in the settings.
 */
exports.compareDevices = (blocks, { smarthome, groups = [], templates = [], hosts }) => {
  // the same way as the plugin finds them, a part of the AIN is enough
  const known = new Set(
    listEntries(blocks, 'smarthome')
      .filter((entry) => !entry.group)
      .map((entry) => (findDevice(smarthome || [], clean(entry.ain)) || {}).ain)
  );
  listEntries(blocks, 'smarthome')
    .filter((entry) => entry.group && entry.name)
    .forEach((entry) => known.add((findGroup(groups, String(entry.name), clean(entry.ain)) || {}).ain));
  const addresses = new Set(listEntries(blocks, 'presence').map((entry) => normalize(entry.address)));
  const isKnownTemplate = ({ kind, identifier, name }) =>
    listEntries(blocks, 'templates').some(
      (entry) =>
        (entry.kind || 'template') === kind && [identifier, name].includes(String(entry.identifier || entry.name))
    );

  return {
    smarthome:
      smarthome &&
      [
        ...smarthome.map((device) => ({ device, settings: suggest(device) })),
        ...groups.map((device) => ({ device, settings: suggestGroup(device) })),
      ]
        .filter(({ settings }) => settings)
        .map(({ device, settings }) => ({
          ain: device.ain,
          name: device.name || device.ain,
          type: settings.energy ? 'outlet' : settings.accType || settings.accTypeGroup,
          group: Boolean(settings.group),
          settings,
          configured: known.has(device.ain),
        })),
    templates: templates.map((item) => ({
      ...item,
      name: item.name || item.identifier,
      configured: isKnownTemplate(item),
    })),
    presence:
      hosts &&
      hosts
        .filter((host) => host.mac)
        .map(({ mac, ip, name, active }) => ({
          address: normalize(mac),
          ip: ip || '',
          name: name || mac,
          online: active,
          configured: addresses.has(normalize(mac)) || Boolean(ip && addresses.has(ip)),
        }))
        .sort(
          (a, b) =>
            b.configured - a.configured ||
            isPhone(b.name) - isPhone(a.name) ||
            b.online - a.online ||
            a.name.localeCompare(b.name)
        ),
  };
};

/**
 * Returns the settings with the chosen devices.
 */
exports.addDevices = (blocks, { smarthome = [], templates = [], presence = [] }) => {
  const ains = new Set(listEntries(blocks, 'smarthome').map((entry) => clean(entry.ain)));
  const addresses = new Set(listEntries(blocks, 'presence').map((entry) => normalize(entry.address)));
  const identifiers = new Set(listEntries(blocks, 'templates').map((entry) => String(entry.identifier)));

  return {
    settings: addEntries(blocks, {
      smarthome: smarthome
        .filter((item) => !ains.has(item.ain))
        .map((item) => ({ name: item.name, ain: item.ain, ...item.settings })),
      templates: templates
        .filter((item) => !identifiers.has(item.identifier))
        .map((item) => ({ name: item.name, kind: item.kind, identifier: item.identifier })),
      // Phones leave the Wi-Fi for a short time when they sleep
      presence: presence
        .filter((item) => !addresses.has(item.address))
        .map((item) => ({ name: item.name, address: item.address, accType: 'occupancy', offDelay: 180 })),
    }),
  };
};
