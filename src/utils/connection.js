'use strict';

const logger = require('./logger');

const DEFAULT_THRESHOLD_MS = 5 * 60 * 1000;

/**
 * Remembers whether the FRITZ!Box can be reached.
 * Short outages (box restart, Wi-Fi hiccup) stay quiet. If the box is gone longer than the threshold,
 * exactly one warning is logged, and one info line when it is back.
 */
class ConnectionState {
  constructor({ thresholdMs = DEFAULT_THRESHOLD_MS, now = () => Date.now(), log = logger } = {}) {
    this.thresholdMs = thresholdMs;
    this.now = now;
    this.log = log;
    this.failingSince = null;
    this.announced = false;
  }

  failure() {
    const time = this.now();

    if (this.failingSince === null) {
      this.failingSince = time;
    }

    if (!this.announced && time - this.failingSince >= this.thresholdMs) {
      this.announced = true;
      const minutes = Math.round((time - this.failingSince) / 60000);
      this.log.warn(
        `FRITZ!Box not reachable for ${minutes} minutes. The plugin keeps trying and will report when it is back.`
      );
    }
  }

  success() {
    if (this.announced) {
      this.log.info('FRITZ!Box is reachable again.');
    }

    this.failingSince = null;
    this.announced = false;
  }
}

module.exports = new ConnectionState();
module.exports.ConnectionState = ConnectionState;
