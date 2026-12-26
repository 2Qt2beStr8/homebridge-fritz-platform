'use strict';

const { validIP, validPort, toList } = require('../../utils/utils');

const Config = (extrasConfig) => {
  return {
    active: extrasConfig.active || false,
    name: null,
    group: extrasConfig.group || false,
    type: 'callmonitor',
    subtype: null,
    ip: validIP(extrasConfig.ip),
    port: validPort(extrasConfig.port, 1012),
    cityPrefix: extrasConfig.cityPrefix || false,
    countryPrefix: extrasConfig.countryPrefix || false,
    incomingFrom: toList(extrasConfig.incomingFrom),
    incomingTo: toList(extrasConfig.incomingTo),
    outgoingFrom: toList(extrasConfig.outgoingFrom),
  };
};

module.exports = Config;
