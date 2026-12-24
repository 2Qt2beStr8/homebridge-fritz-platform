'use strict';

const logger = require('../../utils/logger');
const { findDevice } = require('./smarthome.find');
const { extractDeviceXml } = require('../../utils/rawdevice');

class Handler {
  constructor() {
    this.smarthomeList = {
      devices: [],
      groups: [],
    };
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

  // Debug helper: logs the raw FRITZ!Box data of a device once, if the button data could not be read.
  async logRawDevice(ain, name) {
    if (this.rawLogged || !logger.debugMode) {
      return;
    }
    this.rawLogged = true;

    try {
      const response = await this.fritzbox.exec(
        'urn:DeviceConfig-com:serviceId:DeviceConfig1',
        'X_AVM-DE_CreateUrlSID'
      );
      const sid = response['NewX_AVM-DE_UrlSID'].split('sid=')[1];
      // eslint-disable-next-line no-undef
      const answer = await fetch(
        `http://${this.fritzbox.url.hostname}/webservices/homeautoswitch.lua?switchcmd=getdevicelistinfos&sid=${sid}`
      );
      const block = extractDeviceXml(await answer.text(), ain);
      logger.debug(block || 'Device not found in raw device list', `${name} RAW`);
    } catch (err) {
      logger.debug(`Could not read raw device data: ${err.message}`, name);
    }
  }

  // Reports a press if the FRITZ!Box shows a newer time stamp than before.
  // The first value after adding the button is only stored, 0 means "never pressed".
  checkPress(accessory, contextKey, button, label, event, position) {
    if (!button) {
      return;
    }

    const subtype = accessory.context.config.subtype;
    const oldTimestamp = accessory.context[contextKey];
    const newTimestamp = (parseInt(button.lastpressedtimestamp) || 0) * 1000;

    if (typeof oldTimestamp !== 'number') {
      accessory.context[contextKey] = newTimestamp;
      return;
    }

    if (newTimestamp <= oldTimestamp) {
      return;
    }

    accessory.context[contextKey] = newTimestamp;
    logger.info(`Clicked (${label})`, `${accessory.displayName} (${subtype})`);

    const Switch = this.api.hap.Service.StatelessProgrammableSwitch;
    const service = position
      ? accessory.getServiceById(Switch, `${subtype}-${position}`)
      : accessory.getService(Switch);

    service.getCharacteristic(this.api.hap.Characteristic.ProgrammableSwitchEvent).updateValue(event);
  }

  // eslint-disable-next-line no-unused-vars
  async change(context, accessory, subtype, historyService) {}

  // eslint-disable-next-line no-unused-vars
  async get(accessory, subtype, ownCharacteristic) {
    if (!this.configured) {
      logger.debug(
        'Handler not configured yet. Skipping GET event.',
        `${accessory.displayName} (${accessory.context.config.subtype})`
      );
      return;
    }

    subtype = subtype || accessory.context.config.subtype;
    const buttons = accessory.context.config.buttons;

    switch (buttons) {
      case false:
        break;
      case 1:
        try {
          let device = findDevice(this.smarthomeList.devices, accessory.context.config.ain);
          logger.debug(device, `${accessory.displayName} (${subtype})`);

          if (device) {
            accessory.context.config.ain = device.ain;

            if (device.online) {
              if (device.button) {
                this.checkPress(accessory, 'lastpressedShort', device.button.short, 'short', 0);

                if (accessory.context.config.longPress) {
                  this.checkPress(accessory, 'lastpressedLong', device.button.long, 'long', 2);
                }
              } else {
                logger.warn(
                  'Can not find button data - "accType" and/or options correct?',
                  `${accessory.displayName} (${subtype})`
                );
                this.logRawDevice(accessory.context.config.ain, `${accessory.displayName} (${subtype})`);
              }

              if (accessory.context.config.battery) {
                if (device.battery) {
                  let batteryLevel = device.battery.value || 0;
                  let lowBattery = device.battery.low || 0;

                  accessory
                    .getService(this.api.hap.Service.Battery)
                    .getCharacteristic(this.api.hap.Characteristic.BatteryLevel)
                    .updateValue(batteryLevel);

                  accessory
                    .getService(this.api.hap.Service.Battery)
                    .getCharacteristic(this.api.hap.Characteristic.StatusLowBattery)
                    .updateValue(lowBattery);
                } else {
                  logger.warn(
                    'Can not find battery data - "accType" and/or options correct?',
                    `${accessory.displayName} (${subtype})`
                  );
                }
              }
            } else {
              logger.warn('Device offline!', `${accessory.displayName} (${subtype})`);
            }
          } else {
            logger.warn(
              `Can not find device with AIN: ${accessory.context.config.ain}`,
              `${accessory.displayName} (${subtype})`
            );
          }
        } catch (err) {
          logger.warn('An error occured during getting state!', `${accessory.displayName} (${subtype})`);
          logger.error(err, `${accessory.displayName} (${subtype})`);
        }
        break;
      case 4:
        try {
          let device = findDevice(this.smarthomeList.devices, accessory.context.config.ain);
          logger.debug(device, `${accessory.displayName} (${subtype})`);

          if (device) {
            accessory.context.config.ain = device.ain;

            if (device.online) {
              if (device.button) {
                this.checkPress(accessory, 'lastpressedTopLeft', device.button.top_left, 'top left', 0, 1);
                this.checkPress(accessory, 'lastpressedTopRight', device.button.top_right, 'top right', 0, 2);
                this.checkPress(accessory, 'lastpressedBottomLeft', device.button.bottom_left, 'bottom left', 0, 3);
                this.checkPress(accessory, 'lastpressedBottomRight', device.button.bottom_right, 'bottom right', 0, 4);
              } else {
                logger.warn(
                  'Can not find button data - "accType" and/or options correct?',
                  `${accessory.displayName} (${subtype})`
                );
                this.logRawDevice(accessory.context.config.ain, `${accessory.displayName} (${subtype})`);
              }

              if (accessory.context.config.battery) {
                if (device.battery) {
                  let batteryLevel = device.battery.value || 0;
                  let lowBattery = device.battery.low || 0;

                  accessory
                    .getService(this.api.hap.Service.Battery)
                    .getCharacteristic(this.api.hap.Characteristic.BatteryLevel)
                    .updateValue(batteryLevel);

                  accessory
                    .getService(this.api.hap.Service.Battery)
                    .getCharacteristic(this.api.hap.Characteristic.StatusLowBattery)
                    .updateValue(lowBattery);
                } else {
                  logger.warn(
                    'Can not find battery data - "accType" and/or options correct?',
                    `${accessory.displayName} (${subtype})`
                  );
                }
              }
            } else {
              logger.warn('Device offline!', `${accessory.displayName} (${subtype})`);
            }
          } else {
            logger.warn(
              `Can not find device with AIN: ${accessory.context.config.ain}`,
              `${accessory.displayName} (${subtype})`
            );
          }
        } catch (err) {
          logger.warn('An error occured during getting state!', `${accessory.displayName} (${subtype})`);
          logger.error(err, `${accessory.displayName} (${subtype})`);
        }
        break;
      default:
        logger.warn(
          `Can not handle GET event. Not supported buttons (${buttons})`,
          `${accessory.displayName} (${subtype})`
        );
        break;
    }
  }

  // eslint-disable-next-line no-unused-vars
  async set(state, accessory, subtype, ownCharacteristic, target) {}

  async poll() {
    try {
      this.smarthomeList = await this.fritzbox.getSmarthomeDevices();
      //logger.debug(this.smarthomeList, 'Smarthome');

      const accessories = this.accessories.filter(
        (accessory) => accessory && accessory.context && accessory.context.config.subtype === 'smarthome-button'
      );

      for (const accessory of accessories) {
        await this.get(accessory);
      }
    } catch (err) {
      logger.warn('An error occurred during polling smarthome (button) devices!');
      logger.error(err);
    } finally {
      setTimeout(() => this.poll(), this.polling.timerSmarthomeButtons * 1000);
    }
  }
}

const handler = new Handler();
module.exports = handler;
