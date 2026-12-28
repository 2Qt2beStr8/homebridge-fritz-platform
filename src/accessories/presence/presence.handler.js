'use strict';

const { unix } = require('../../utils/time');
const ping = require('ping');
const logger = require('../../utils/logger');
const { validIP } = require('../../utils/utils');
const Telegram = require('../../lib/telegram');

const sameMac = (a, b) => String(a || '').toLowerCase() === String(b).toLowerCase();

class Handler {
  constructor() {
    this.hosts = [];
    this.configured = false;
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

    setTimeout(() => this.poll(), 1000);

    return this;
  }

  // eslint-disable-next-line no-unused-vars
  async change(context, accessory, subtype, historyService) {
    if (context.oldValue !== context.newValue) {
      if (!this.configured) {
        logger.debug(
          'Handler not configured yet. Skipping CHANGE event.',
          `${accessory.displayName} (${accessory.context.config.subtype})`
        );
        return;
      }

      subtype = subtype || accessory.context.config.subtype;

      if (historyService) {
        const lastActivation = unix() - historyService.getInitialTime();

        accessory
          .getService(this.api.hap.Service.MotionSensor)
          .getCharacteristic(this.api.hap.Characteristic.LastActivation)
          .updateValue(lastActivation);

        historyService.addEntry({ time: unix(), status: context.newValue ? 1 : 0 });
      }

      if (!accessory.context.config.blockTelegram) {
        let dest = false;

        if (context.newValue) {
          dest = accessory.displayName === 'Anyone' ? 'anyone_in' : 'user_in';
        } else {
          dest = accessory.displayName === 'Anyone' ? 'anyone_out' : 'user_out';
        }

        Telegram.send('presence', dest, accessory.displayName === 'Anyone' ? undefined : accessory.displayName);
      }
    }
  }

  // eslint-disable-next-line no-unused-vars
  async get(accessory, subtype, ownCharacteristic) {
    if (!this.configured) {
      logger.debug(
        'Handler not configured yet. Skipping GET event.',
        `${accessory.displayName} (${accessory.context.config.subtype})`
      );
      return accessory.context.config.subtype === 'motion' ? false : 0;
    }

    // eslint-disable-next-line no-unused-vars
    subtype = subtype || accessory.context.config.subtype;

    const service =
      accessory.context.config.subtype === 'motion'
        ? this.api.hap.Service.MotionSensor
        : this.api.hap.Service.OccupancySensor;

    const characteristic =
      accessory.context.config.subtype === 'motion'
        ? this.api.hap.Characteristic.MotionDetected
        : this.api.hap.Characteristic.OccupancyDetected;

    let state = accessory.getService(service).getCharacteristic(characteristic).value;

    if (accessory.displayName === 'Anyone') {
      const states = this.accessories
        .filter(
          (accessory) =>
            accessory.context.config.type === 'presence' &&
            accessory.displayName !== 'Anyone' &&
            accessory.displayName !== 'Guest'
        )
        .map((accessory) => {
          const service2 =
            accessory.context.config.subtype === 'motion'
              ? this.api.hap.Service.MotionSensor
              : this.api.hap.Service.OccupancySensor;

          const characteristic2 =
            accessory.context.config.subtype === 'motion'
              ? this.api.hap.Characteristic.MotionDetected
              : this.api.hap.Characteristic.OccupancyDetected;

          const state = accessory.getService(service2).getCharacteristic(characteristic2).value
            ? 'detected'
            : 'not detected';

          return state;
        });

      state = states.includes('detected');
    } else {
      let oldState = accessory.getService(service).getCharacteristic(characteristic).value;
      let newState = oldState;

      const host = this.hosts.find(
        (host) => host.ip === accessory.context.config.address || sameMac(host.mac, accessory.context.config.address)
      );

      if (host) {
        logger.debug(host, `${accessory.displayName} (${subtype})`);

        newState = host.active;
        const address = host.ip;
        const onDelay = accessory.context.config.onDelay;
        const offDelay = accessory.context.config.offDelay;
        const threshold = accessory.context.config.threshold;

        // The FRITZ!Box does not see the device: a ping (or the last successful one) can still prove that it is there
        if (!newState && accessory.context.config.ping && validIP(address)) {
          const res = await ping.promise.probe(address);

          if (res.alive) {
            accessory.context.lastSeen = Date.now();
            newState = true;

            logger.debug('Not active, but it answers a ping. (DETECTED)', `${accessory.displayName} (${subtype})`);
          } else if (accessory.context.lastSeen > Date.now() - threshold * 60 * 1000) {
            newState = true;

            logger.debug(
              'Last ping answer is within the threshold. (DETECTED)',
              `${accessory.displayName} (${subtype})`
            );
          }
        }

        if (newState != state) {
          if (accessory.context.changedOn) {
            let millis = Date.now() - accessory.context.changedOn;
            let secElapsed = Math.floor(millis / 1000);

            let passed = false;

            if (newState && secElapsed > onDelay) {
              passed = true;
            } else if (!newState && secElapsed > offDelay) {
              passed = true;
            }

            if (passed) {
              state = newState;
              accessory.context.changedOn = false;
            }
          } else {
            accessory.context.changedOn = Date.now();

            logger.info(
              `Occupancy state changed to ${newState ? 'DETECTED' : 'NOT DETECTED'}`,
              `${accessory.displayName} (${subtype})`
            );

            logger.info(
              `Wait ${newState ? onDelay : offDelay}s before switching state!`,
              `${accessory.displayName} (${subtype})`
            );
          }
        } else {
          if (accessory.context.changedOn) {
            accessory.context.changedOn = false;

            logger.info(
              `Occupancy state switched back to ${newState ? 'DETECTED' : 'NOT DETECTED'}`,
              `${accessory.displayName} (${subtype})`
            );
          }
        }
      }
    }

    if (state) {
      state = accessory.context.config.subtype === 'motion' ? true : 1;
    } else {
      state = accessory.context.config.subtype === 'motion' ? false : 0;
    }

    accessory.getService(service).getCharacteristic(characteristic).updateValue(state);

    return state;
  }

  // eslint-disable-next-line no-unused-vars
  async set(state, accessory, subtype, ownCharacteristic) {}

  async poll() {
    try {
      this.hosts = await this.fritzbox.getAllHostsV2();

      // The list also contains devices that are not connected and the FRITZ!Box itself. So an empty list does not mean that
      // everybody left, but that the FRITZ!Box is not ready (for example after a restart). The last state is kept on purpose.
      if (this.hosts.length) {
        const userAccessories = this.accessories.filter(
          (accessory) =>
            accessory &&
            accessory.context &&
            accessory.context.config.type === 'presence' &&
            accessory.displayName !== 'Anyone' &&
            accessory.displayName !== 'Guest'
        );

        for (const accessory of userAccessories) {
          const host = this.hosts.find(
            (host) =>
              host.ip === accessory.context.config.address || sameMac(host.mac, accessory.context.config.address)
          );

          if (!host) {
            logger.debug(
              'User could not be found in hosts list. Looking for user manually.',
              `${accessory.displayName} (${accessory.context.config.subtype})`
            );

            try {
              const service = validIP(accessory.context.config.address)
                ? 'X_AVM-DE_GetSpecificHostEntryByIP'
                : 'GetSpecificHostEntry';

              const input = validIP(accessory.context.config.address)
                ? { NewIPAddress: accessory.context.config.address }
                : { NewMACAddress: accessory.context.config.address };

              const user = await this.fritzbox.exec('urn:LanDeviceHosts-com:serviceId:Hosts1', service, input);

              // the FRITZ!Box does not repeat the address that was asked for
              this.hosts.push({
                mac: user.NewMACAddress || accessory.context.config.address,
                ip: user.NewIPAddress || accessory.context.config.address,
                active: user.NewActive === '1',
                name: user.NewHostName,
                interface: user.NewInterfaceType,
              });
            } catch (err) {
              if (err.soap && err.soap.errorDescription === 'NoSuchEntryInArray') {
                logger.debug(
                  'User could not be found manually. Setting user to inactive.',
                  `${accessory.displayName} (${accessory.context.config.subtype})`
                );

                this.hosts.push({
                  mac: accessory.context.config.address,
                  ip: accessory.context.config.address,
                  active: false,
                  name: accessory.displayName,
                  interface: '802.11',
                });
              } else {
                // keep the state of this user and go on with the others
                logger.warn('An error occurred during looking for the user!', accessory.displayName);
                logger.error(err, accessory.displayName);
                continue;
              }
            }
          }

          await this.get(accessory);
        }

        const anyoneAccessory = this.accessories.find(
          (accessory) => accessory.context.config.type === 'presence' && accessory.displayName === 'Anyone'
        );

        if (anyoneAccessory) {
          await this.get(anyoneAccessory);
        }
      }
    } catch (err) {
      logger.warn('An error occurred during polling hosts!');
      logger.error(err);
    } finally {
      setTimeout(() => this.poll(), this.polling.timer * 1000);
    }
  }
}

const handler = new Handler();
module.exports = handler;
