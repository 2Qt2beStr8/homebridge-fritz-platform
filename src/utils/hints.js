'use strict';

/**
 * Turns typical FRITZ!Box errors into a short, plain hint for the log.
 * Returns null if there is nothing helpful to say.
 */
const explain = (err) => {
  if (!err || typeof err !== 'object') {
    return null;
  }

  if (err.title === 'Invalid Response') {
    if (err.code === 401 || err.code === 403) {
      return 'The FRITZ!Box refused the login. Check username and password in the plugin settings (the user needs the rights "FRITZ!Box settings" and "Smart home"; for TR-064 also the app access).';
    }

    if (err.code === 404) {
      return 'The FRITZ!Box does not know this address. Check that "Allow access for applications" (TR-064) is enabled under Home Network > Network > Network Settings, and that the host is correct.';
    }

    if (err.soap && err.soap.errorCode === '606') {
      return 'The FRITZ!Box user is not allowed to do this. Give the user the right "FRITZ!Box settings" in the FRITZ!Box.';
    }

    if (err.soap && err.soap.errorCode === '401') {
      return 'The FRITZ!Box does not support this function (invalid action). It may need a newer FRITZ!OS.';
    }

    if (err.code >= 500) {
      return 'The FRITZ!Box reported an internal error. If it keeps happening, restart the FRITZ!Box.';
    }
  }

  if (err.title === 'No Response') {
    if (err.code === 'ENOTFOUND') {
      return 'The host name cannot be resolved. Check "host" in the plugin settings (for example 192.168.178.1 or fritz.box).';
    }

    if (err.code === 'ECONNREFUSED') {
      return 'The FRITZ!Box refuses the connection. TR-064 (port 49000) may be disabled.';
    }
  }

  return null;
};

module.exports = { explain };
