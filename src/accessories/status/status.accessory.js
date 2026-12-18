'use strict';

const logger = require('../../utils/logger');
const Handler = require('./status.handler');

class Accessory {
  constructor(api, accessory, accessories, meshMaster) {
    this.api = api;
    this.accessory = accessory;

    this.handler = Handler.configure(api, accessories, accessory.context.config.polling, meshMaster);
    this.getService();
  }

  getService() {
    let service = this.accessory.getService(this.api.hap.Service.ContactSensor);

    if (!service) {
      logger.info(
        'Adding Contact service',
        `${this.accessory.displayName} (${this.accessory.context.config.subtype})`
      );

      service = this.accessory.addService(
        this.api.hap.Service.ContactSensor,
        this.accessory.displayName,
        this.accessory.context.config.subtype
      );
    }

    service
      .getCharacteristic(this.api.hap.Characteristic.ContactSensorState)
      .onGet(() => this.handler.get(this.accessory));
  }
}

module.exports = Accessory;
