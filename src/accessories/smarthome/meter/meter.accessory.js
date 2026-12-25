'use strict';

const { unix } = require('../../../utils/time');
const logger = require('../../../utils/logger');
const Handler = require('../smarthome.handler');

const timeout = (ms) => new Promise((res) => setTimeout(res, ms));

// Electricity meter with a read head (FRITZ!Smart Energy 250). Apple Home has no type for it: the light sensor
// shows the watts there (1 lx = 1 W), the PowerMeter service has the real values for apps like Eve.
class Accessory {
  constructor(api, accessory, accessories, meshMaster, HistoryService) {
    this.api = api;
    this.accessory = accessory;
    this.HistoryService = HistoryService;

    this.handler = Handler.configure(api, accessories, accessory.context.config.polling, meshMaster);
    this.getService();
  }

  async getService() {
    const { Service, Characteristic } = this.api.hap;
    const name = `${this.accessory.displayName} (${this.accessory.context.config.subtype})`;

    if (!this.accessory.getService(Service.LightSensor)) {
      logger.info('Adding LightSensor service', name);
      this.accessory.addService(Service.LightSensor, this.accessory.displayName, this.accessory.context.config.subtype);
    }

    let service = this.accessory.getService(Service.PowerMeter);

    if (!service) {
      logger.info('Adding PowerMeter service', name);
      service = this.accessory.addService(
        Service.PowerMeter,
        this.accessory.displayName,
        this.accessory.context.config.subtype
      );
    }

    let batteryService = this.accessory.getService(Service.Battery);

    if (this.accessory.context.config.battery) {
      if (!batteryService) {
        logger.info('Adding Battery service', name);
        batteryService = this.accessory.addService(Service.Battery);
      }

      batteryService.setCharacteristic(Characteristic.ChargingState, Characteristic.ChargingState.NOT_CHARGEABLE);
    } else if (batteryService) {
      this.accessory.removeService(batteryService);
    }

    this.historyService = new this.HistoryService('energy', this.accessory, {
      storage: 'fs',
      path: this.api.user.storagePath() + '/fritzbox/',
      disableTimer: true,
    });

    await timeout(250); //wait for historyService to load

    service
      .getCharacteristic(Characteristic.CurrentConsumption)
      .on('change', (context) => this.handler.change(context, this.accessory, null, this.historyService));

    this.refreshHistory(service);
  }

  refreshHistory(service) {
    this.historyService.addEntry({
      time: unix(),
      power: service.getCharacteristic(this.api.hap.Characteristic.CurrentConsumption).value || 0,
    });

    setTimeout(() => {
      this.refreshHistory(service);
    }, 10 * 60 * 1000);
  }
}

module.exports = Accessory;
