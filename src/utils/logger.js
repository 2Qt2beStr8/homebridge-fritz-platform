'use strict';

const { explain } = require('./hints');

const HINT_INTERVAL_MS = 10 * 60 * 1000;

const TRANSIENT_NETWORK_CODES = new Set([
  'EPIPE',
  'ECONNRESET',
  'ETIMEDOUT',
  'ECONNABORTED',
  'ECONNREFUSED',
  'EHOSTUNREACH',
  'ENETUNREACH',
  'EAI_AGAIN',
]);

const isTransientNetworkError = (message) => {
  if (!message || typeof message !== 'object') {
    return false;
  }

  if (message.code && TRANSIENT_NETWORK_CODES.has(message.code)) {
    return true;
  }

  if (message.title === 'No Response') {
    return true;
  }

  return false;
};

// Session ids of the FRITZ!Box and the login of the internet provider must not end up in logs that users post in public
const maskSecrets = (text) =>
  text
    .replace(/(\bsid"?\s*[:=]\s*"?)[0-9a-f]{16}/gi, '$1***')
    .replace(/("New(?:UserName|Password|KeyPassphrase)"\s*:\s*")[^"]+/g, '$1***');

class Logger {
  constructor() {
    this.log = console;

    this.debugMode = false;
    this.warnMode = true;
    this.errorMode = true;
    this.extendedErrorMode = true;
    this.lastHints = new Map();
  }

  // Writes a plain-language hint, at most once per 10 minutes for the same hint
  hint(message, accessoryName) {
    const text = explain(message);

    if (!text) {
      return;
    }

    const now = Date.now();
    if (now - (this.lastHints.get(text) || 0) < HINT_INTERVAL_MS) {
      return;
    }

    this.lastHints.set(text, now);
    this.log.warn(this.formatMessage('Hint: ' + text, accessoryName, 'warn'));
  }

  configure(logger, config) {
    this.log = logger;

    this.debugMode = config.debug;
    this.warnMode = config.warn === undefined ? true : config.warn;
    this.errorMode = config.error === undefined ? true : config.error;
    this.extendedErrorMode = config.extendedError === undefined ? true : config.extendedError;
  }

  formatMessage(message, accessoryName, mode) {
    let formatted = mode === 'debug' ? '[DEBUG] ' : '';

    if (accessoryName) {
      formatted += accessoryName + ': ';
    }

    if (message instanceof Error) {
      if (this.extendedErrorMode) {
        formatted = message;
      } else {
        formatted += message.message;
      }
    } else if (typeof message === 'object') {
      formatted += maskSecrets(String(JSON.stringify(message)));
    } else {
      formatted += maskSecrets(String(message));
    }

    return formatted;
  }

  info(message, accessoryName) {
    this.log.info(this.formatMessage(message, accessoryName, 'info'));
  }

  warn(message, accessoryName) {
    if (isTransientNetworkError(message)) {
      this.debug(message, accessoryName);
      return;
    }

    if (this.warnMode) {
      this.log.warn(this.formatMessage(message, accessoryName, 'warn'));
    }
  }

  error(message, accessoryName) {
    if (isTransientNetworkError(message)) {
      this.debug(message, accessoryName);
      return;
    }

    if (this.errorMode) {
      this.log.error(this.formatMessage(message, accessoryName, 'error'));
      this.hint(message, accessoryName);
    }
  }

  debug(message, accessoryName) {
    if (this.debugMode) {
      this.log.info(this.formatMessage(message, accessoryName, 'debug'));
    }
  }
}

const logger = new Logger();
module.exports = logger;
