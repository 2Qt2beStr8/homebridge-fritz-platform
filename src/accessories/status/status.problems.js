'use strict';

const logger = require('../../utils/logger');

const MINUTE = 60 * 1000;

// How long something has to last until it counts as a problem, and how long it has to be fine until it is solved.
// So a short interruption or a battery right at the limit does not send one message after the other.
const DELAYS = {
  battery: { on: 10 * MINUTE, off: 10 * MINUTE },
  valve: { on: 10 * MINUTE, off: 10 * MINUTE },
  offline: { on: 30 * MINUTE, off: 0 },
};

// Error codes of a radiator controller. 4 to 6 only mean that it is being mounted.
const VALVE_ERRORS = {
  1: 'can not adapt to the valve. Is it mounted correctly on the radiator?',
  2: 'reports a valve stroke that is too short or a battery that is too weak. Move the valve pin by hand a few times or replace the batteries.',
  3: 'can not move the valve. Does the valve pin move freely?',
};

const normalize = (value) => String(value).replace(/\s/g, '').toLowerCase();

/**
 * The problems of the smart home devices as a map: "kind:AIN" -> text. Devices in "ignored" (name or AIN) are left out.
 */
const findProblems = (devices, ignored = []) => {
  const skip = new Set(ignored.map(normalize));
  const problems = new Map();

  devices
    .filter((device) => !skip.has(normalize(device.ain)) && !skip.has(normalize(device.name)))
    .forEach((device) => {
      const name = device.name || device.ain;
      const add = (kind, text) => problems.set(`${kind}:${device.ain}`, `"${name}" ${text}`);

      if (device.battery && device.battery.low) {
        add('battery', 'has a low battery. Please replace it.');
      }

      if (device.thermostat && VALVE_ERRORS[device.thermostat.error]) {
        add('valve', VALVE_ERRORS[device.thermostat.error]);
      }

      if (device.online === 0) {
        add('offline', 'can not be reached by the FRITZ!Box. Has it power, or is it too far away?');
      }
    });

  return problems;
};

/**
 * Remembers the problems over time. "known" are the ones from before a restart of Homebridge: they stay a problem at
 * once, so that the sensor does not close and open again.
 */
class ProblemList {
  constructor(known = [], { now = () => Date.now(), log = logger } = {}) {
    this.now = now;
    this.log = log;
    this.entries = new Map(known.map((key) => [key, { active: true, since: 0, fineSince: null, logged: false }]));
  }

  get active() {
    return [...this.entries].filter(([, entry]) => entry.active).map(([key]) => key);
  }

  update(problems) {
    const now = this.now();

    problems.forEach((text, key) => {
      const entry = this.entries.get(key) || { active: false, since: now, logged: false };
      Object.assign(entry, { text, fineSince: null });
      entry.active = entry.active || now - entry.since >= DELAYS[key.split(':')[0]].on;
      this.entries.set(key, entry);

      if (entry.active && !entry.logged) {
        entry.logged = true;
        this.log.warn(text, 'Problem sensor');
      }
    });

    [...this.entries]
      .filter(([key]) => !problems.has(key))
      .forEach(([key, entry]) => {
        const { off } = DELAYS[key.split(':')[0]] || { off: 0 };
        entry.fineSince = entry.fineSince ?? now;

        if (!entry.active || now - entry.fineSince >= off) {
          this.entries.delete(key);

          if (entry.logged) {
            this.log.info(`Solved: ${entry.text}`, 'Problem sensor');
          }
        }
      });

    return this.active;
  }
}

module.exports = { DELAYS, findProblems, ProblemList };
