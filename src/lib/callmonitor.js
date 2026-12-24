'use strict';

const net = require('net');
const { EventEmitter } = require('events');
const logger = require('../utils/logger');

const RETRY_MIN_MS = 10 * 1000;
const RETRY_MAX_MS = 5 * 60 * 1000;
const KEEPALIVE_MS = 30 * 1000;

// Connection to the FRITZ!Box call monitor (port 1012).
// Listeners are attached to this object ("data" event) and not to the socket, so they keep working
// when the connection is rebuilt, for example after the FRITZ!Box was restarted.
class Callmonitor extends EventEmitter {
  constructor() {
    super();

    this.client = false;
    this.configured = false;
    this.stopped = false;
    this.connected = false;
    this.retryMin = RETRY_MIN_MS;
    this.retryDelay = this.retryMin;
    this.retryTimer = null;
  }

  configure(options) {
    if (this.configured) {
      return;
    }

    this.ip = options.ip;
    this.port = options.port;

    this.configured = true;

    this.connect();
  }

  connect() {
    if (!this.configured) {
      throw new Error('Callmonitor is not configured!');
    }

    logger.debug('Connecting to Callmonitor...');

    const client = net.createConnection(this.port, this.ip, () => {
      this.connected = true;
      this.retryDelay = this.retryMin;
      this.emit('connected');

      logger.info(`Callmonitor connection established with ${this.ip}:${this.port}`);
    });

    this.client = client;

    // detects a connection that died without being closed (e.g. FRITZ!Box restart)
    client.setKeepAlive(true, KEEPALIVE_MS);

    client.on('data', (chunk) => this.emit('data', chunk));

    client.on('error', (error) => {
      logger.error('Callmonitor: An error occured!');

      if (error.errno == 'ECONNREFUSED' || error.code == 'ECONNREFUSED') {
        logger.warn(`Callmonitor: Can not connect to ${this.ip}:${this.port} - Dial #96*5* to enable port 1012`);
      } else if (error.errno == 'EHOSTUNREACH' || error.code == 'EHOSTUNREACH') {
        logger.warn(`Callmonitor: Can not connect to ${this.ip}:${this.port} - IP address seems to be wrong!`);
      } else if (error.errno == 'ENETUNREACH' || error.code == 'ENETUNREACH') {
        logger.warn('Callmonitor: Network currently not reachable!');
      } else {
        logger.error(error);
      }
    });

    client.on('close', () => {
      if (this.client !== client) {
        return; // an old connection that was replaced already
      }

      if (this.connected) {
        logger.info('Callmonitor: Connection closed!');
      }

      this.connected = false;

      if (!this.stopped) {
        this.reconnect();
      }
    });

    client.on('end', () => logger.debug('Callmonitor: Connection ended!'));

    return;
  }

  stop() {
    this.stopped = true;

    if (this.retryTimer) {
      clearTimeout(this.retryTimer);
      this.retryTimer = null;
    }

    if (this.client) {
      logger.info('Callmonitor: Shutting down...');
      this.client.destroy();
    }
  }

  reconnect() {
    if (this.stopped || this.retryTimer) {
      return;
    }

    logger.info(`Callmonitor: Reconnecting in ${Math.round(this.retryDelay / 1000)} seconds...`);

    this.retryTimer = setTimeout(() => {
      this.retryTimer = null;

      if (this.stopped) {
        return;
      }

      if (this.client) {
        this.client.removeAllListeners();
        this.client.on('error', () => {}); // an error of the old connection must not crash the plugin
        this.client.destroy();
      }

      this.connect();
    }, this.retryDelay);

    // wait longer after every failed attempt, up to 5 minutes
    this.retryDelay = Math.min(this.retryDelay * 2, RETRY_MAX_MS);
  }
}

const callmonitor = new Callmonitor();
module.exports = callmonitor;
