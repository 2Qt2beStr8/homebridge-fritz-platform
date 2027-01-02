'use strict';

const NAMES = { internet: 'Internet', update: 'Update', problem: 'Problem' };

const Config = (kind, masterName) => ({
  active: true,
  name: `${masterName} ${NAMES[kind]}`,
  type: 'status',
  subtype: kind,
});

module.exports = Config;
