'use strict';

const { PLUGIN_NAME, PLATFORM_NAME, OLD_PLATFORM_NAME, watchPlatformName } = require('./src/utils/platform-name');

module.exports = function (homebridge) {
  const FritzPlatform = require('./src/platform.js')(homebridge);

  watchPlatformName(homebridge);

  homebridge.registerPlatform(PLUGIN_NAME, PLATFORM_NAME, FritzPlatform, true);
  // existing configurations keep working
  homebridge.registerPlatform(PLUGIN_NAME, OLD_PLATFORM_NAME, FritzPlatform, true);
};
