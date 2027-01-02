'use strict';

const logger = require('../../utils/logger');
const { UUIDgenerate } = require('../../utils/utils');
const Config = require('./template.config');

const Setup = (devices, templatesConfig) => {
  templatesConfig.forEach((config) => {
    const device = Config(config);

    if (!device.active) {
      return;
    }

    if (!device.name) {
      logger.warn('One of the TEMPLATES has no name configured. It will be skipped.');
      return;
    }

    if (!device.subtype) {
      logger.warn('There is no or no valid "kind" configured for this TEMPLATE. It will be skipped.', device.name);
      return;
    }

    const uuid = UUIDgenerate(device.name);

    if (devices.has(uuid)) {
      logger.warn('Multiple devices are configured with this name. Duplicate devices will be skipped.', device.name);
    } else {
      logger.debug('New device added!', device.name);
      devices.set(uuid, device);
    }
  });
};

module.exports = Setup;
