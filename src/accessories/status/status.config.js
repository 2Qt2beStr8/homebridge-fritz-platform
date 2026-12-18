'use strict';

const Config = (kind, masterName) => ({
  active: true,
  name: `${masterName} ${kind === 'internet' ? 'Internet' : 'Update'}`,
  type: 'status',
  subtype: kind,
});

module.exports = Config;
