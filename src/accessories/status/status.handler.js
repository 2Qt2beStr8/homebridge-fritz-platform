'use strict';

const logger = require('../../utils/logger');
const { WAN_SERVICES, parseInternetStatus, parseUpdateInfo, toContactState } = require('./status.utils');

const UPDATE_CHECK_INTERVAL_MS = 6 * 60 * 60 * 1000;

class Handler {
  constructor() {
    this.configured = false;
    this.state = { internet: 0, update: 0 }; // last known HomeKit values, 0 = fine
    this.lastUpdateCheck = 0;
    this.announcedVersion = null;
    this.seen = {}; // last raw result written to the debug log, per sensor
  }

  configure(api, accessories, polling, meshMaster) {
    if (this.configured) {
      return this;
    }

    this.api = api;
    this.accessories = accessories;
    this.polling = polling;
    this.fritzbox = meshMaster.fritzbox;

    this.configured = true;

    setTimeout(() => this.poll(), 5000);

    return this;
  }

  async get(accessory) {
    return this.state[accessory.context.config.subtype] || 0;
  }

  publish(subtype, value) {
    this.state[subtype] = value;

    const accessory = this.accessories.find(
      (acc) =>
        acc &&
        acc.context &&
        acc.context.config &&
        acc.context.config.type === 'status' &&
        acc.context.config.subtype === subtype
    );

    if (accessory) {
      accessory
        .getService(this.api.hap.Service.ContactSensor)
        .getCharacteristic(this.api.hap.Characteristic.ContactSensorState)
        .updateValue(value);
    }
  }

  // Debug output only at the first result and when it changes, never on every poll.
  debugOnce(subtype, text) {
    if (this.seen[subtype] !== text) {
      this.seen[subtype] = text;
      logger.debug(text, subtype === 'internet' ? 'Internet sensor' : 'Update sensor');
    }
  }

  has(subtype) {
    return this.accessories.some(
      (acc) =>
        acc &&
        acc.context &&
        acc.context.config &&
        acc.context.config.type === 'status' &&
        acc.context.config.subtype === subtype
    );
  }

  async checkInternet() {
    let offline = null;

    for (const serviceId of WAN_SERVICES) {
      try {
        const online = parseInternetStatus(await this.fritzbox.exec(serviceId, 'GetInfo'));

        if (online === null) {
          continue;
        }

        if (online) {
          this.publishInternet(true, serviceId);
          return;
        }

        offline = offline || serviceId;
      } catch (err) {
        logger.debug(err, 'Internet sensor');
      }
    }

    // Only one of the two services is in use (IP or PPP), so it is offline only if none is connected
    if (offline) {
      this.publishInternet(false, offline);
    }
  }

  publishInternet(online, serviceId) {
    const value = toContactState(online);

    this.debugOnce('internet', `WAN connection status via ${serviceId}: ${online ? 'Connected' : 'not connected'}`);

    if (value !== this.state.internet) {
      logger.info(online ? 'Internet connection is back.' : 'Internet connection is DOWN.', 'Internet sensor');
    }

    this.publish('internet', value);
  }

  async checkUpdate() {
    if (Date.now() - this.lastUpdateCheck < UPDATE_CHECK_INTERVAL_MS) {
      return;
    }

    try {
      const info = parseUpdateInfo(
        await this.fritzbox.exec('urn:UserInterface-com:serviceId:UserInterface1', 'GetInfo')
      );

      if (info === null) {
        return;
      }

      this.lastUpdateCheck = Date.now();

      this.debugOnce(
        'update',
        `FRITZ!OS update available: ${info.available}${info.version ? ' (' + info.version + ')' : ''}`
      );

      if (info.available && this.announcedVersion !== (info.version || 'unknown')) {
        this.announcedVersion = info.version || 'unknown';
        logger.info(`A FRITZ!OS update is available${info.version ? ' (' + info.version + ')' : ''}.`, 'Update sensor');
      }

      this.publish('update', toContactState(!info.available));
    } catch (err) {
      logger.debug(err, 'Update sensor');
    }
  }

  async poll() {
    try {
      if (this.has('internet')) {
        await this.checkInternet();
      }

      if (this.has('update')) {
        await this.checkUpdate();
      }
    } catch (err) {
      logger.debug(err, 'Status sensors');
    } finally {
      setTimeout(() => this.poll(), this.polling.timer * 1000);
    }
  }
}

module.exports = new Handler();
