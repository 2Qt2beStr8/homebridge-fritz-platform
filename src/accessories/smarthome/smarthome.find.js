'use strict';

// An exact match wins. The partial match keeps configurations working that contain only a part of the AIN or name.
exports.findDevice = (devices, ain) =>
  ain ? devices.find((device) => device.ain === ain) || devices.find((device) => device.ain.includes(ain)) : undefined;

exports.findGroup = (groups, name) =>
  groups.find((group) => group.name === name) || groups.find((group) => group.name.includes(name));
