'use strict';

// An exact match wins. The partial match keeps configurations working that contain only a part of the AIN or name.
exports.findDevice = (devices, ain) =>
  ain ? devices.find((device) => device.ain === ain) || devices.find((device) => device.ain.includes(ain)) : undefined;

// "ain" is only known if the assistant has added the group. Then the name in Apple Home can be a different one.
exports.findGroup = (groups, name, ain) =>
  (ain && groups.find((group) => group.ain === ain)) ||
  groups.find((group) => group.name === name) ||
  groups.find((group) => group.name.includes(name));
