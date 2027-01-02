'use strict';

const Fritzbox = require('../lib/fritzbox/fritzbox');
const { describe, listUsers } = require('./box');
const { SetupError, toSetupError } = require('./errors');

const TIMEOUT_MS = 45 * 1000;

// true = works, false = the user has no right for it, null = this device does not have it
const allowed = async (request) => {
  try {
    await request();
    return true;
  } catch (err) {
    if (/not known/.test(err.message)) {
      return null;
    }

    const error = toSetupError(err);

    if (error.code === 'rights') {
      return false;
    }

    throw error;
  }
};

const connect = async ({ host, port, username, password, ssl }) => {
  const box = await describe(host, port);

  if (box.locked) {
    throw new SetupError('locked');
  }

  // Every wrong password makes the FRITZ!Box wait longer, so do not even try during this time
  const { blockTime } = await listUsers(box.host);

  if (blockTime > 0) {
    throw new SetupError('wait', String(blockTime));
  }

  const fritzbox = new Fritzbox({ name: box.name, host: box.host, port: box.port, username, password, ssl });

  return { box, fritzbox };
};

const check = async (options) => {
  const { box, fritzbox } = await connect(options);

  const login = await allowed(() => fritzbox.exec('urn:DeviceInfo-com:serviceId:DeviceInfo1', 'GetInfo'));
  const settings =
    login && (await allowed(() => fritzbox.exec('urn:WLANConfiguration-com:serviceId:WLANConfiguration1', 'GetInfo')));

  let smarthome = null;
  let devices = 0;

  if (box.kind === 'box') {
    try {
      smarthome = await allowed(async () => (devices = (await fritzbox.getSmarthomeDevices()).devices.length));
    } catch (err) {
      // The login works, but the box gives no session id or no list
      if (toSetupError(err).code !== 'failed') {
        throw err;
      }

      smarthome = false;
    }
  }

  return { settings: settings !== false, smarthome, devices };
};

// The page must get an answer, even if the FRITZ!Box does not
const inTime = async (action) => {
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new SetupError('timeout')), TIMEOUT_MS);
  });

  try {
    return await Promise.race([action(), timeout]);
  } catch (err) {
    throw toSetupError(err);
  } finally {
    clearTimeout(timer);
  }
};

/**
 * Tries the login and tells which rights the FRITZ!Box user has. Nothing is changed in the FRITZ!Box.
 */
exports.checkConnection = (options) => inTime(() => check(options));

/**
 * Smart home devices and network devices of the FRITZ!Box. A list is null if the user has no right for it.
 */
exports.readDevices = (options) =>
  inTime(async () => {
    const { box, fritzbox } = await connect(options);
    const optional = async (request) => {
      try {
        return await request();
      } catch (err) {
        const error = toSetupError(err);

        if (['rights', 'failed'].includes(error.code)) {
          return null;
        }

        throw error;
      }
    };

    // one after the other, so that a wrong password is only tried once
    const hosts = await optional(() => fritzbox.getAllHostsV2());
    const smarthome = await optional(() => fritzbox.getSmarthomeDevices());
    // older versions of FRITZ!OS do not have them
    const list = (request) => (smarthome ? request().catch(() => []) : []);
    const templates = await list(() => fritzbox.getTemplates());
    const routines = await list(() => fritzbox.getRoutines());

    // the FRITZ!Box itself is always there
    const isBox = (host) => host.ip === box.host || /^fritz\.box$/i.test(host.name);

    return {
      smarthome: smarthome && smarthome.devices,
      groups: smarthome ? smarthome.groups : [],
      templates: [
        ...templates.map((template) => ({ ...template, kind: 'template' })),
        ...routines.map(({ identifier, name }) => ({ identifier, name, kind: 'routine' })),
      ],
      hosts: hosts && hosts.filter((host) => !isBox(host)),
    };
  });
