'use strict';

const { requestAHA } = require('../../lib/fritzbox/request');
const { commandFailed, hintError } = require('../../utils/command');
const logger = require('../../utils/logger');

// Routines are only switched on or off by hand, so they do not have to be read as often as the devices
const MIN_POLLING_SECONDS = 60;

const label = (accessory) => `${accessory.displayName} (${accessory.context.config.subtype})`;

// The identifier is unique. A name is enough, too.
const findEntry = (list, { identifier }) =>
  list.find((entry) => entry.identifier === identifier) || list.find((entry) => entry.name === identifier);

/**
 * Templates and scenarios of the FRITZ!Box (applied with a switch) and routines (activated or deactivated).
 */
class Handler {
  constructor() {
    this.configured = false;
    this.missing = new Set();
    this.failing = false;
  }

  configure(api, accessories, polling, meshMaster) {
    if (this.configured) {
      return this;
    }

    this.api = api;
    this.accessories = accessories;
    this.polling = polling;
    this.fritzbox = meshMaster.fritzbox;

    this.configured = true;

    setTimeout(() => this.poll(), 3000);

    return this;
  }

  characteristic(accessory) {
    return accessory.getService(this.api.hap.Service.Switch).getCharacteristic(this.api.hap.Characteristic.On);
  }

  list(subtype) {
    return subtype === 'routine' ? this.fritzbox.getRoutines() : this.fritzbox.getTemplates();
  }

  async set(state, accessory) {
    const { subtype } = accessory.context.config;
    const isTemplate = subtype === 'template';

    // switching off does nothing, a template can not be undone
    if (isTemplate && !state) {
      return;
    }

    try {
      logger.info(isTemplate ? 'Apply' : state ? 'ON' : 'OFF', label(accessory));

      const entry = findEntry(await this.list(subtype), accessory.context.config);

      if (!entry) {
        throw hintError(`The FRITZ!Box has no ${subtype} "${accessory.context.config.identifier}".`);
      }

      const cmd = {
        ain: entry.identifier,
        sid: await this.fritzbox.getSid(),
        ...(isTemplate ? { switchcmd: 'applytemplate' } : { switchcmd: 'settriggeractive', active: state ? 1 : 0 }),
      };

      const answer = await requestAHA(await this.fritzbox.getWebOrigin(), cmd);

      if (/^\s*inval/i.test(answer)) {
        throw hintError(`The FRITZ!Box refused the ${subtype} "${entry.name}".`);
      }
    } catch (err) {
      throw commandFailed(this.api, err, label(accessory));
    }

    if (isTemplate) {
      setTimeout(() => this.characteristic(accessory).updateValue(false), 1000);
    }
  }

  // The first time everything is checked, so that a wrong name shows up in the log. After that only routines are read.
  async refresh(subtypes) {
    for (const subtype of subtypes) {
      const accessories = this.accessories.filter(
        ({ context }) =>
          context && context.config && context.config.type === 'template' && context.config.subtype === subtype
      );

      if (!accessories.length) {
        continue;
      }

      const list = await this.list(subtype);

      accessories.forEach((accessory) => {
        const entry = findEntry(list, accessory.context.config);

        if (entry) {
          this.missing.delete(accessory.UUID);

          if (subtype === 'routine') {
            this.characteristic(accessory).updateValue(entry.active);
          }
        } else if (!this.missing.has(accessory.UUID)) {
          this.missing.add(accessory.UUID);
          logger.warn(
            `The FRITZ!Box has no ${subtype} "${accessory.context.config.identifier}". Check the name in the settings.`,
            label(accessory)
          );
        }
      });
    }
  }

  async poll() {
    try {
      await this.refresh(this.checked ? ['routine'] : ['template', 'routine']);
      this.checked = true;
      this.failing = false;
    } catch (err) {
      // only once, for example because FRITZ!OS is too old for routines
      if (this.failing) {
        logger.debug(err, 'Templates and routines');
      } else {
        logger.warn('Can not read the templates and routines of the FRITZ!Box. Routines need FRITZ!OS 7.39 or later.');
        logger.error(err);
      }
      this.failing = true;
    } finally {
      setTimeout(() => this.poll(), Math.max(this.polling.timer, MIN_POLLING_SECONDS) * 1000);
    }
  }
}

module.exports = new Handler();
