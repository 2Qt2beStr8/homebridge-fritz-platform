'use strict';

const logger = require('../../utils/logger');
const { UUIDgenerate } = require('../../utils/utils');
const Config = require('./status.config');

const Setup = (devices, statusOptions, meshMaster) => {
  const masterName = (meshMaster.config && meshMaster.config.name) || 'FritzBox';

  ['internet', 'update', 'problem'].forEach((kind) => {
    if (!statusOptions || !statusOptions[kind]) {
      return;
    }

    const device = Config(kind, masterName);

    if (kind === 'problem') {
      device.ignore = statusOptions.problemIgnore || [];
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
