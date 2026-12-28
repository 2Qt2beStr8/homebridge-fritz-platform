'use strict';

const { findDevice } = require('../accessories/smarthome/smarthome.find');
const { addEntries, listEntries } = require('./settings');

const clean = (value) => String(value || '').replace(/\s/g, '');
const normalize = (address) => clean(address).toUpperCase().replace(/-/g, ':');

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
    return { accType: 'contact', ...battery };
  }

  if (device.temperature) {
    return { accType: 'temperature', ...(device.humidity ? { humidity: true } : {}), ...battery };
  }

  return null;
};

/**
 * The devices of the FRITZ!Box for the page, with a mark for those that are already in the settings.
 */
exports.compareDevices = (blocks, { smarthome, hosts }) => {
  // the same way as the plugin finds them, a part of the AIN is enough
  const known = new Set(
    listEntries(blocks, 'smarthome')
      .filter((entry) => !entry.group)
      .map((entry) => (findDevice(smarthome || [], clean(entry.ain)) || {}).ain)
  );
  const addresses = new Set(listEntries(blocks, 'presence').map((entry) => normalize(entry.address)));

  return {
    smarthome:
      smarthome &&
      smarthome
        .map((device) => ({ device, settings: suggest(device) }))
        .filter(({ settings }) => settings)
        .map(({ device, settings }) => ({
          ain: device.ain,
          name: device.name || device.ain,
          type: settings.energy ? 'outlet' : settings.accType,
          settings,
          configured: known.has(device.ain),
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
exports.addDevices = (blocks, { smarthome = [], presence = [] }) => {
  const ains = new Set(listEntries(blocks, 'smarthome').map((entry) => clean(entry.ain)));
  const addresses = new Set(listEntries(blocks, 'presence').map((entry) => normalize(entry.address)));

  return {
    settings: addEntries(blocks, {
      smarthome: smarthome
        .filter((item) => !ains.has(item.ain))
        .map((item) => ({ name: item.name, ain: item.ain, ...item.settings })),
      // Phones leave the Wi-Fi for a short time when they sleep
      presence: presence
        .filter((item) => !addresses.has(item.address))
        .map((item) => ({ name: item.name, address: item.address, accType: 'occupancy', offDelay: 180 })),
    }),
  };
};
