/**
 * v6
 *
 * @url https://github.com/2Qt2beStr8/homebridge-fritz-platform
 *
 **/

'use strict';

module.exports = function (homebridge) {
  let FritzPlatform = require('./src/platform.js')(homebridge);
  homebridge.registerPlatform('homebridge-fritz-platform', 'FritzPlatform', FritzPlatform, true);
};
