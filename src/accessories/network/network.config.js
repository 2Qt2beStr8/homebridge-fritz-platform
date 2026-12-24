'use strict';

const { validIP, validMAC } = require('../../utils/utils');

const DEFAULT_POLLING = 30;
const MIN_POLLING = 15;

const Config = (networkConfig) => {
  const polling = parseInt(networkConfig.polling);

  return {
    active: networkConfig.active || false,
    name: networkConfig.name,
    address: validIP(networkConfig.address) || validMAC(networkConfig.address),
    type: 'network',
    subtype: 'network',
    polling: polling > 0 ? Math.max(polling, MIN_POLLING) : DEFAULT_POLLING,
    onDelay: parseInt(networkConfig.onDelay) || 0,
    offDelay: parseInt(networkConfig.offDelay) || 0,
  };
};

module.exports = Config;
