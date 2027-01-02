'use strict';

const logger = require('./utils/logger');
const { createPluginStorageDir, generateConfig } = require('./utils/utils');
const { version } = require('../package.json');

const Telegram = require('./lib/telegram');
const Callmonitor = require('./lib/callmonitor');

//Accessories
const { CallmonitorAccessory, CallmonitorSetup } = require('./accessories/callmonitor/callmonitor');
const { ChildLockAccessory, ChildLockSetup } = require('./accessories/childlock/childlock');
const { ExtrasAccessory, ExtrasSetup } = require('./accessories/extras/extras');
const { NetworkSetup } = require('./accessories/network/network');
const {
  PresenceMotionAccessory,
  PresenceOccupancyAccessory,
  PresenceSetup,
} = require('./accessories/presence/presence');
const { RouterAccessory, RouterSetup } = require('./accessories/router/router');
const {
  SHBlindAccessory,
  SHButtonAccessory,
  SHContactAccessory,
  SHHumidityAccessory,
  SHLightbulbAccessory,
  SHMeterAccessory,
  SHOutletAccessory,
  SHOutletLightbulbAccessory,
  SHSmokeAccessory,
  SHSwitchAccessory,
  SHSwitchLightbulbAccessory,
  SHTemperatureAccessory,
  SHThermostatAccessory,
  SHWindowAccessory,
  SHWindowSwitchAccessory,
  SHSetup,
} = require('./accessories/smarthome/smarthome');
const { WolAccessory, WolSetup } = require('./accessories/wol/wol');
const { StatusAccessory, StatusSetup } = require('./accessories/status/status');
const { TemplateAccessory, TemplateSetup } = require('./accessories/template/template');

//Custom Types
const CustomTypes = require('./types/custom.types');
const EveTypes = require('./types/eve.types');

// PLUGIN_NAME is not the npm name (@2qt2bestr8/homebridge-fritz-platform) on purpose: the original plugin used this name,
// too. So users can switch to this plugin without losing accessories, rooms and automations.
const { PLUGIN_NAME, PLATFORM_NAME, OLD_PLATFORM_NAME, toPlatformName } = require('./utils/platform-name');

var Accessory, HistoryService;

module.exports = function (homebridge) {
  Accessory = homebridge.platformAccessory;
  return FritzPlatform;
};

function FritzPlatform(log, config, api) {
  if (!api || !config) return;

  logger.configure(log, config);

  CustomTypes.registerWith(api.hap);
  EveTypes.registerWith(api.hap);
  HistoryService = require('./lib/fakegato-history/fakegato-history')(api);

  this.api = api;
  this.log = log;
  this.accessories = [];
  this.config = generateConfig(config);
  // Homebridge only restores accessories of the platform name in the config.json
  this.platformName = toPlatformName(config.platform) === OLD_PLATFORM_NAME ? OLD_PLATFORM_NAME : PLATFORM_NAME;

  if (this.platformName === OLD_PLATFORM_NAME) {
    logger.info(`The platform is now called "${PLATFORM_NAME}". Your configuration with the old name keeps working.`);
    logger.info('You can change the name in the settings of the plugin with one tap.');
  }

  this.devices = new Map();

  this.meshMaster = {
    configured: false,
    cityPrefix: this.config.callmonitor.cityPrefix || false,
    countryPrefix: this.config.callmonitor.countryPrefix || false,
    wifiUnits: 2,
    fritzbox: null,
  };

  this.polling = this.config.options.polling;

  if (this.config.telegram.active && this.config.telegram.token && this.config.telegram.chatID) {
    Telegram.configure(this.config.telegram);
  }

  RouterSetup(this.devices, this.config.devices, this.config.extras, this.config.options, this.meshMaster);

  if (!this.meshMaster.configured) {
    logger.warn('WARNING: There is no master router configured! Please check if "master" is enabled in config.');
    return;
  }

  SHSetup(this.devices, this.config.smarthome);
  TemplateSetup(this.devices, this.config.templates);
  PresenceSetup(this.devices, this.config.presence, this.config.options.presence);
  ChildLockSetup(this.devices, this.config.childLock);
  WolSetup(this.devices, this.config.wol);
  StatusSetup(this.devices, this.config.options.status, this.meshMaster);
  NetworkSetup(this.config.network, this.meshMaster);
  ExtrasSetup(this.devices, this.config.extras, this.meshMaster);
  CallmonitorSetup(this.devices, this.config.callmonitor);

  this.api.on('shutdown', () => Callmonitor.stop());
  this.api.on('didFinishLaunching', this.didFinishLaunching.bind(this));
}

FritzPlatform.prototype = {
  didFinishLaunching: async function () {
    await createPluginStorageDir(`${this.api.user.storagePath()}/fritzbox`);

    //configure accessories
    for (const [uuid, device] of this.devices.entries()) {
      const cachedAccessory = this.accessories.find((curAcc) => curAcc.UUID === uuid);

      if (!cachedAccessory) {
        logger.info('Configuring new accessory...', device.name);

        try {
          const accessory = new Accessory(device.name, uuid);
          this.api.registerPlatformAccessories(PLUGIN_NAME, this.platformName, [accessory]);
          this.accessories.push(accessory);
        } catch (err) {
          logger.error('An error occurred during creating the accessory!', device.name);
          logger.error(err, device.name);
        }
      } else {
        logger.info('Configuring cached accessory...', device.name);
      }
    }

    //remove unused accessories
    this.accessories.forEach((accessory) => {
      const device = this.devices.get(accessory.UUID);

      try {
        if (!device && this.config.damaged) {
          logger.warn('Not removed, because there are mistakes in the settings (see above).', accessory.displayName);
        } else if (!device) {
          this.removeAccessory(accessory);
        }
      } catch (err) {
        logger.info('It looks like the accessory has already been removed. Skip removing.');
        logger.debug(err);
      }
    });

    //setup new accessories
    this.accessories.forEach((accessory) => {
      const device = this.devices.get(accessory.UUID);

      if (device) {
        logger.info('Setup accessory...', device.name);

        try {
          this.setupAccessory(accessory, device);
        } catch (err) {
          // one broken accessory must not stop all others
          logger.error('An error occurred during setup of the accessory!', device.name);
          logger.error(err, device.name);
        }
      }
    });
  },

  setupAccessoryInformation: function (accessory, device) {
    const manufacturer = device.manufacturer || this.meshMaster.manufacturer || 'Homebridge';
    const model = device.model || this.meshMaster.model || device.type || 'Model';
    const serialNumber = device.serialNumber || accessory.displayName || 'SerialNumber';

    const AccessoryInformation = accessory.getService(this.api.hap.Service.AccessoryInformation);

    AccessoryInformation.setCharacteristic(this.api.hap.Characteristic.Manufacturer, manufacturer);
    AccessoryInformation.setCharacteristic(this.api.hap.Characteristic.Model, model);
    AccessoryInformation.setCharacteristic(this.api.hap.Characteristic.SerialNumber, serialNumber);
    AccessoryInformation.setCharacteristic(this.api.hap.Characteristic.FirmwareRevision, version);
  },

  // The type of a smart home device was changed in the settings (for example from "button" to "temperature").
  // Without this the services of the old type would stay in the Home app forever.
  removeOldServices: function (accessory, device) {
    const old = accessory.context.config;

    if (!old || old.type !== 'smarthome' || device.type !== 'smarthome' || old.subtype === device.subtype) {
      return;
    }

    accessory.services
      .filter((service) => service.UUID !== this.api.hap.Service.AccessoryInformation.UUID)
      .forEach((service) => {
        logger.info(`Removing service of the old type (${old.subtype})`, `${device.name} (${device.subtype})`);
        accessory.removeService(service);
      });
  },

  setupAccessory: function (accessory, device) {
    this.setupAccessoryInformation(accessory, device);

    accessory.on('identify', () => logger.info('Identify requested.', `${accessory.displayName} (${device.subtype})`));

    this.removeOldServices(accessory, device);

    accessory.context.config = device;
    accessory.context.config.polling = this.polling;

    switch (device.type) {
      case 'router':
        new RouterAccessory(this.api, accessory, this.accessories, this.meshMaster);
        break;
      case 'smarthome':
        if (device.subtype === 'smarthome-switch' && device.energy)
          new SHOutletAccessory(this.api, accessory, this.accessories, this.meshMaster, HistoryService);
        else if (device.subtype === 'smarthome-switch' && !device.energy)
          new SHSwitchAccessory(this.api, accessory, this.accessories, this.meshMaster);
        else if (device.subtype === 'smarthome-humidity')
          new SHHumidityAccessory(this.api, accessory, this.accessories, this.meshMaster, HistoryService);
        else if (device.subtype === 'smarthome-temperature')
          new SHTemperatureAccessory(this.api, accessory, this.accessories, this.meshMaster, HistoryService);
        else if (device.subtype === 'smarthome-thermostat')
          new SHThermostatAccessory(this.api, accessory, this.accessories, this.meshMaster, HistoryService);
        else if (device.subtype === 'smarthome-blind')
          new SHBlindAccessory(this.api, accessory, this.accessories, this.meshMaster);
        else if (device.subtype === 'smarthome-button')
          new SHButtonAccessory(this.api, accessory, this.accessories, this.meshMaster);
        else if (device.subtype === 'smarthome-contact')
          new SHContactAccessory(this.api, accessory, this.accessories, this.meshMaster, HistoryService);
        else if (device.subtype === 'smarthome-meter')
          new SHMeterAccessory(this.api, accessory, this.accessories, this.meshMaster, HistoryService);
        else if (device.subtype === 'smarthome-window')
          new SHWindowAccessory(this.api, accessory, this.accessories, this.meshMaster, HistoryService);
        else if (device.subtype === 'smarthome-window-switch' || device.subtype === 'smarthome-boost-switch')
          new SHWindowSwitchAccessory(this.api, accessory, this.accessories, this.meshMaster);
        else if (device.subtype === 'smarthome-lightbulb')
          new SHLightbulbAccessory(this.api, accessory, this.accessories, this.meshMaster);
        else if (device.subtype === 'smarthome-smoke')
          new SHSmokeAccessory(this.api, accessory, this.accessories, this.meshMaster, HistoryService);
        else if (device.subtype === 'smarthome-switch-lightbulb' && device.energy)
          new SHOutletLightbulbAccessory(this.api, accessory, this.accessories, this.meshMaster, HistoryService);
        else if (device.subtype === 'smarthome-switch-lightbulb' && !device.energy)
          new SHSwitchLightbulbAccessory(this.api, accessory, this.accessories, this.meshMaster);
        break;
      case 'presence':
        if (device.subtype === 'motion')
          new PresenceMotionAccessory(this.api, accessory, this.accessories, this.meshMaster, HistoryService);
        else if (device.subtype === 'occupancy')
          new PresenceOccupancyAccessory(this.api, accessory, this.accessories, this.meshMaster);
        break;
      case 'childlock':
        new ChildLockAccessory(this.api, accessory, this.accessories, this.meshMaster);
        break;
      case 'wol':
        new WolAccessory(this.api, accessory, this.accessories, this.meshMaster);
        break;
      case 'status':
        new StatusAccessory(this.api, accessory, this.accessories, this.meshMaster);
        break;
      case 'template':
        new TemplateAccessory(this.api, accessory, this.accessories, this.meshMaster);
        break;
      case 'callmonitor':
        new CallmonitorAccessory(this.api, accessory, this.accessories, this.meshMaster, HistoryService);
        break;
      case 'extra':
        new ExtrasAccessory(this.api, accessory, this.accessories, this.meshMaster);
        break;
      default:
        logger.warn(`Can not setup accessory, type (${device.type}) unknown!`, device.name);
        break;
    }
  },

  configureAccessory: function (accessory) {
    this.accessories.push(accessory);
  },

  removeAccessory: function (accessory) {
    logger.info('Removing accessory...', `${accessory.displayName} (${(accessory.context.config || {}).subtype})`);
    this.api.unregisterPlatformAccessories(PLUGIN_NAME, this.platformName, [accessory]);

    this.accessories = this.accessories.filter((cachedAccessory) => cachedAccessory.UUID !== accessory.UUID);
  },
};
