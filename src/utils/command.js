'use strict';

const logger = require('./logger');

// An error with a text that says everything. It is written to the log without details.
exports.hintError = (message) => Object.assign(new Error(message), { isHint: true });

/**
 * Called if a command did not reach the device. Writes the reason to the log and returns the error for HomeKit. It has
 * to be thrown by the caller: Apple Home then shows the error and keeps the old state. Without it, Apple Home would show
 * the new state although nothing has happened.
 */
exports.commandFailed = (api, err, name) => {
  if (err.isHint) {
    logger.warn(err.message, name);
  } else {
    logger.warn('An error occured during setting state!', name);
    logger.error(err, name);
  }

  const { HapStatusError, HAPStatus } = api.hap;
  return new HapStatusError(HAPStatus.SERVICE_COMMUNICATION_FAILURE);
};

exports.requireAin = (ain) => {
  if (!ain) throw exports.hintError('Can not switch state! No AIN found/defined!');
};
