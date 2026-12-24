'use strict';

const { unix } = require('../../utils/time');
const logger = require('../../utils/logger');
const { getPhonebook, getBlackbook, parseMessage } = require('./callmonitor.utils');
const Callmonitor = require('../../lib/callmonitor');
const Telegram = require('../../lib/telegram');

class Handler {
  constructor() {
    this.call = {};
    this.from = {};
    this.incomingState = 0;
    this.outgoingState = 0;

    this.callerNr = null;
    this.callerName = null;
    this.denyCall = null;
    this.inbound = null;
    this.outgoing = null;
    this.homeNr = null;

    this.configured = false;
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

    setTimeout(() => this.poll(), 1000);

    return this;
  }

  async change(context, accessory, subtype, historyService) {
    if (context.oldValue !== context.newValue) {
      if (!this.configured) {
        logger.debug(
          'Handler not configured yet. Skipping CHANGE event.',
          `${accessory.displayName} (${accessory.context.config.subtype})`
        );
        return;
      }

      subtype = subtype || accessory.context.config.subtype;

      if (context.newValue) {
        accessory.context.timesOpened = accessory.context.timesOpened || 0;
        accessory.context.timesOpened += 1;

        let lastActivation = unix() - historyService.getInitialTime();
        let closeDuration = unix() - historyService.getInitialTime();

        accessory
          .getService(this.api.hap.Service.ContactSensor)
          .getCharacteristic(this.api.hap.Characteristic.LastActivation)
          .updateValue(lastActivation);

        accessory
          .getService(this.api.hap.Service.ContactSensor)
          .getCharacteristic(this.api.hap.Characteristic.TimesOpened)
          .updateValue(accessory.context.timesOpened);

        accessory
          .getService(this.api.hap.Service.ContactSensor)
          .getCharacteristic(this.api.hap.Characteristic.ClosedDuration)
          .updateValue(closeDuration);
      } else {
        let openDuration = unix() - historyService.getInitialTime();

        accessory
          .getService(this.api.hap.Service.ContactSensor)
          .getCharacteristic(this.api.hap.Characteristic.OpenDuration)
          .updateValue(openDuration);
      }

      historyService.addEntry({ time: unix(), status: context.newValue ? 1 : 0 });

      if (!this.denyCall) {
        let dest;

        if (context.newValue) {
          dest = this.inbound ? 'incoming' : 'outgoing';
        } else {
          dest = 'disconnected';
        }

        Telegram.send(
          'callmonitor',
          dest,
          this.callerName ? `${this.callerName} (${this.callerNr})` : this.callerNr,
          this.homeNr
        );
      }
    }
  }

  // eslint-disable-next-line no-unused-vars
  async get(accessory, subtype, ownCharacteristic) {
    if (!this.configured) {
      logger.debug(
        'Handler not configured yet. Skipping GET event.',
        `${accessory.displayName} (${accessory.context.config.subtype})`
      );
      return 0;
    }

    subtype = subtype || accessory.context.config.subtype;

    let state = accessory
      .getService(this.api.hap.Service.ContactSensor)
      .getCharacteristic(this.api.hap.Characteristic.ContactSensorState).value;

    if (subtype === 'incoming') {
      state = this.incomingState;

      if (this.from.caller) {
        accessory
          .getService(this.api.hap.Service.ContactSensor)
          .getCharacteristic(this.api.hap.Characteristic.Caller)
          .updateValue(this.from.caller);
      }
    } else if (subtype === 'outgoing') {
      state = this.outgoingState;

      if (this.from.called) {
        accessory
          .getService(this.api.hap.Service.ContactSensor)
          .getCharacteristic(this.api.hap.Characteristic.Called)
          .updateValue(this.from.called);
      }
    } else if (subtype === 'group') {
      state = this.incomingState || this.outgoingState;

      if (this.from.caller) {
        accessory
          .getService(this.api.hap.Service.ContactSensor)
          .getCharacteristic(this.api.hap.Characteristic.Caller)
          .updateValue(this.from.caller);
      }

      if (this.from.called) {
        accessory
          .getService(this.api.hap.Service.ContactSensor)
          .getCharacteristic(this.api.hap.Characteristic.Called)
          .updateValue(this.from.called);
      }
    } else {
      logger.warn(`Can not handle GET event. Unknown subtype (${subtype})`, `${accessory.displayName} (${subtype})`);
    }

    accessory
      .getService(this.api.hap.Service.ContactSensor)
      .getCharacteristic(this.api.hap.Characteristic.ContactSensorState)
      .updateValue(state);

    return state;
  }

  // eslint-disable-next-line no-unused-vars
  async set(state, accessory, subtype, ownCharacteristic) {}

  async poll() {
    let accessory, text, message;
    let buffer = '';
    let queue = Promise.resolve();

    const onMessage = async (line) => {
      let data = parseMessage(line);

      if (data[1] === 'ring') {
        accessory =
          this.accessories.find((accessory) => accessory.context.config.subtype === 'incoming') ||
          this.accessories.find((accessory) => accessory.context.config.subtype === 'group');

        this.call[data[2]] = {
          accessory: accessory,
          type: 'inbound',
          start: data[0],
          caller: data[3],
          called: data[4],
        };

        message = {
          time: data[0],
          caller: data[3],
          called: data[4],
        };

        let called = message.called.replace(/\+/g, '00').replace(/\D/g, '');
        let caller = message.caller.replace(/\+/g, '00').replace(/\D/g, '');

        this.callerNr = caller;
        this.callerName = false;
        this.denyCall = false;
        this.inbound = true;
        this.outgoing = false;
        this.homeNr = called;

        text = `Incoming call from: ${
          this.callerName ? this.callerName + ' (' + this.callerNr + ')' : this.callerNr
        } to ${this.homeNr}`;

        let phoneBook = await getPhonebook(this.api.user.storagePath());
        let blackBook = await getBlackbook(this.api.user.storagePath());

        phoneBook.forEach((entry) => {
          let callerToNr = entry.number.find((nr) => nr === message.caller || nr === this.callerNr);

          if (callerToNr) {
            this.callerName = entry.name;
            text = `Incoming call from: ${this.callerName} (${this.callerNr}) to ${this.homeNr}`;
          }
        });

        this.denyCall = blackBook.some((entry) =>
          entry.number.some((nr) => nr === message.caller || nr === this.callerNr)
        );

        if (accessory.context.config.incomingFrom.length) {
          if (
            accessory.context.config.incomingFrom.includes(message.caller) ||
            accessory.context.config.incomingFrom.includes(this.callerNr)
          ) {
            logger.debug(
              '"incomingFrom" nr matched!',
              `${accessory.displayName} (${accessory.context.config.subtype})`
            );
            logger.info(text, `${accessory.displayName} (${accessory.context.config.subtype})`);

            this.denyCall = false;
            this.from = { caller: this.callerNr };
            this.call[data[2]].matched = true;
            this.incomingState = 1;
            this.outgoingState = 0;

            return await this.get(accessory, 'incoming');
          } else {
            logger.info(
              `"incomingFrom" nr not matched. Receiving new call from ${
                this.callerName ? this.callerName + ' (' + this.callerNr + ')' : this.callerNr
              } to ${this.homeNr}`,
              `${accessory.displayName} (${accessory.context.config.subtype})`
            );

            this.denyCall = true;
          }
        } else {
          if (accessory.context.config.incomingTo.length) {
            if (
              accessory.context.config.incomingTo.includes(message.called) ||
              accessory.context.config.incomingTo.includes(this.homeNr)
            ) {
              logger.debug(
                '"incomingTo" nr matched!',
                `${accessory.displayName} (${accessory.context.config.subtype})`
              );
              logger.info(text, `${accessory.displayName} (${accessory.context.config.subtype})`);

              if (this.denyCall) {
                logger.debug(
                  `Blocking notification for ${
                    this.callerName ? this.callerName + ' (' + this.callerNr + ')' : this.callerNr
                  }`,
                  `${accessory.displayName} (${accessory.context.config.subtype})`
                );

                return;
              }

              this.from = { caller: this.callerNr };
              this.call[data[2]].matched = true;
              this.incomingState = 1;
              this.outgoingState = 0;

              await this.get(accessory, 'incoming');
            } else {
              logger.info(
                `"incomingTo" nr not matched. Receiving new call from ${
                  this.callerName ? this.callerName + ' (' + this.callerNr + ')' : this.callerNr
                } to ${this.homeNr}`,
                `${accessory.displayName} (${accessory.context.config.subtype})`
              );
            }
          } else {
            logger.info(
              `Receiving new call from ${
                this.callerName ? this.callerName + ' (' + this.callerNr + ')' : this.callerNr
              } to ${this.homeNr}`,
              `${accessory.displayName} (${accessory.context.config.subtype})`
            );

            this.from = { caller: this.callerNr };
            this.call[data[2]].matched = true;
            this.incomingState = 1;
            this.outgoingState = 0;

            await this.get(accessory, 'incoming');
          }
        }
      }

      if (data[1] === 'call') {
        accessory =
          this.accessories.find((accessory) => accessory.context.config.subtype === 'outgoing') ||
          this.accessories.find((accessory) => accessory.context.config.subtype === 'group');

        this.call[data[2]] = {
          accessory: accessory,
          type: 'outbound',
          start: data[0],
          extension: data[3],
          caller: data[4],
          called: data[5],
        };

        message = {
          time: data[0],
          extension: data[3],
          caller: data[4],
          called: data[5],
        };

        let caller = message.caller.replace(/\D/g, '');
        let called = message.called.replace(/\D/g, '');

        this.callerName = false;
        this.callerNr = called;
        this.denyCall = false;
        this.outgoing = true;
        this.inbound = false;
        this.homeNr = caller;

        text = `Outgoing call from: ${this.homeNr} to ${
          this.callerName ? this.callerName + ' (' + this.callerNr + ')' : this.callerNr
        }`;

        const phoneBook = await getPhonebook(this.api.user.storagePath());
        const blackBook = await getBlackbook(this.api.user.storagePath());

        phoneBook.forEach((entry) => {
          let callerToNr = entry.number.find((nr) => nr === message.called || nr === this.callerNr);
          if (callerToNr) {
            this.callerName = entry.name;
            text = `Calling ${this.callerName} (${this.callerNr}) from ${this.homeNr}`;
          }
        });

        this.denyCall = blackBook.some((entry) =>
          entry.number.some((nr) => nr === message.called || nr === this.callerNr)
        );

        if (accessory.context.config.outgoingFrom.length) {
          if (
            accessory.context.config.outgoingFrom.includes(message.caller) ||
            accessory.context.config.outgoingFrom.includes(this.homeNr)
          ) {
            logger.debug(
              '"outgoingFrom" nr matched!',
              `${accessory.displayName} (${accessory.context.config.subtype})`
            );
            logger.info(text, `${accessory.displayName} (${accessory.context.config.subtype})`);

            if (this.denyCall) {
              logger.debug(
                `Blocking notification for ${this.homeNr}`,
                `${accessory.displayName} (${accessory.context.config.subtype})`
              );

              return;
            }

            this.from = { called: this.callerNr };
            this.incomingState = 0;
            this.call[data[2]].matched = true;
            this.outgoingState = 1;

            await this.get(accessory, 'outgoing');
          } else {
            logger.info(
              `"outgoingFrom" nr not matched. Calling from ${this.homeNr} to ${
                this.callerName ? this.callerName + ' (' + this.callerNr + ')' : this.callerNr
              }`,
              `${accessory.displayName} (${accessory.context.config.subtype})`
            );
          }
        } else {
          logger.info(
            `Calling from ${this.homeNr} to ${
              this.callerName ? this.callerName + ' (' + this.callerNr + ')' : this.callerNr
            }`,
            `${accessory.displayName} (${accessory.context.config.subtype})`
          );

          this.from = { called: this.callerNr };
          this.incomingState = 0;
          this.call[data[2]].matched = true;
          this.outgoingState = 1;

          await this.get(accessory, 'outgoing');
        }
      }

      if (data[1] === 'connect') {
        if (this.call[data[2]]) {
          this.call[data[2]]['connect'] = data[0];

          message = {
            time: data[0],
            extension: this.call[data[2]]['extension'],
            caller: this.call[data[2]]['caller'],
            called: this.call[data[2]]['called'],
          };

          logger.debug(
            `Connection established between: ${this.homeNr} and ${
              this.callerName ? this.callerName + ' (' + this.callerNr + ')' : this.callerNr
            }`,
            `${accessory.displayName} (${accessory.context.config.subtype})`
          );
        }
      }

      if (data[1] === 'disconnect') {
        const call = this.call[data[2]];

        if (call) {
          delete this.call[data[2]];

          const name = `${call.accessory.displayName} (${call.accessory.context.config.subtype})`;
          const partner = this.callerName ? this.callerName + ' (' + this.callerNr + ')' : this.callerNr;

          // The filters were already checked when the call started. Only a call that opened the sensor may close it,
          // and it always has to close it, no matter which filters are set.
          if (!call.matched) {
            logger.debug(`Call disconnected with ${partner} (ignored by the number filters)`, name);
            return;
          }

          logger.info(`Call disconnected with ${partner}`, name);

          this.from = {};
          this.incomingState = 0;
          this.outgoingState = 0;

          await this.get(call.accessory, call.type === 'inbound' ? 'incoming' : 'outgoing');
        }
      }
    };

    Callmonitor.on('connected', () => {
      buffer = '';
    });

    // The FRITZ!Box sends one message per line. A chunk can contain several lines or only a part of one.
    // The messages are processed one after another, so that a quick hang-up cannot overtake the ringing.
    // A malformed message or phonebook must never crash the plugin
    Callmonitor.on('data', (chunk) => {
      const lines = (buffer + chunk.toString()).split(/\r\n|\r|\n/);
      buffer = lines.pop();

      lines
        .filter((line) => line.trim())
        .forEach((line) => {
          queue = queue
            .then(() => onMessage(line))
            .catch((err) => {
              logger.error('Callmonitor: An error occured while processing a message!');
              logger.error(err);
            });
        });
    });
  }
}

const handler = new Handler();
module.exports = handler;
