'use strict';

/**
 * Error of the setup assistant. The page in the plugin settings shows a text for the code:
 *
 * address      the address is not valid or its name is not known
 * unreachable  nothing answers at this address
 * locked       a FRITZ!Box, but "Allow access for applications" is switched off
 * unknown      something answers, but it is no FRITZ!Box
 * login        user name or password wrong
 * wait         the FRITZ!Box blocks the login for some seconds after wrong passwords
 * rights       the user has no right for this
 * timeout      the FRITZ!Box did not finish in time
 * exists       this FRITZ!Box is already in the settings
 * restartFirst Homebridge still runs a former version of the plugin
 * settings     the settings contain a mistake, so nothing can be added
 * failed       everything else, see "detail"
 */
class SetupError extends Error {
  constructor(code, detail) {
    super(detail || code);
    this.name = 'SetupError';
    this.code = code;
    this.detail = detail;
  }
}

// Turns an error of the FRITZ!Box connection into a SetupError
const toSetupError = (err) => {
  if (err instanceof SetupError) {
    return err;
  }

  if (err && err.title === 'No Response') {
    return new SetupError(['ENOTFOUND', 'EAI_AGAIN'].includes(err.code) ? 'address' : 'unreachable');
  }

  if (err && err.soap && err.soap.errorCode === '606') {
    return new SetupError('rights');
  }

  if (err && err.title === 'Invalid Response' && err.code === 401) {
    return new SetupError('login');
  }

  if (err && err.title === 'Invalid Response' && err.code === 403) {
    return new SetupError('rights');
  }

  return new SetupError('failed', err && err.message);
};

module.exports = { SetupError, toSetupError };
