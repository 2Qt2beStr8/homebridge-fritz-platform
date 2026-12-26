'use strict';

const { unix } = require('../../utils/time');
const logger = require('../../utils/logger');
const { getPhonebook, getBlackbook, parseMessage } = require('./callmonitor.utils');
const Callmonitor = require('../../lib/callmonitor');
const Telegram = require('../../lib/telegram');

// "+49 941 123" -> "0049941123"
const digits = (number) =>
  String(number || '')
    .replace(/\+/g, '00')
    .replace(/\D/g, '');

// Is the number (as sent by the FRITZ!Box or digits only) part of the configured list? "0941 123" is fine, too.
const isListed = (list, raw, number) =>
  list.some((entry) => entry === raw || (digits(entry) !== '' && digits(entry) === number));

// The other end of the line, with the name from the phonebook
const partner = (call) => (call.name ? `${call.name} (${call.number})` : call.number);

class Handler {
  constructor() {
    this.calls = new Map(); // active calls by the connection id of the FRITZ!Box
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

  // eslint-disable-next-line no-unused-vars
  async change(context, accessory, subtype, historyService) {
    if (context.oldValue !== context.newValue) {
      if (!this.configured) {
        logger.debug(
          'Handler not configured yet. Skipping CHANGE event.',
          `${accessory.displayName} (${accessory.context.config.subtype})`
        );
        return;
      }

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

    // open as long as at least one call is active
    const state = [...this.calls.values()].some((call) => call.matched && call.accessory === accessory) ? 1 : 0;

    accessory
      .getService(this.api.hap.Service.ContactSensor)
      .getCharacteristic(this.api.hap.Characteristic.ContactSensorState)
      .updateValue(state);

    return state;
  }

  // eslint-disable-next-line no-unused-vars
  async set(state, accessory, subtype, ownCharacteristic) {}

  findAccessory(subtype) {
    return (
      this.accessories.find((accessory) => accessory.context.config.subtype === subtype) ||
      this.accessories.find((accessory) => accessory.context.config.subtype === 'group')
    );
  }

  // Name from the phonebook and "denied" for numbers of the blacklist
  async lookup(call, raw) {
    const storagePath = this.api.user.storagePath();
    const hasNumber = (entry) => entry.number.some((nr) => nr === raw || nr === call.number);

    const entries = (await getPhonebook(storagePath)).filter(hasNumber);
    call.name = entries.length ? entries[entries.length - 1].name : false;
    call.denied = (await getBlackbook(storagePath)).some(hasNumber);
  }

  // The call passed the number filters: open the sensor and tell it to Telegram, unless the number is on the blacklist
  async open(call) {
    const { Service, Characteristic } = this.api.hap;
    const incoming = call.type === 'inbound';

    if (call.denied) {
      logger.debug(
        `Blocking notification for ${partner(call)}`,
        `${call.accessory.displayName} (${call.accessory.context.config.subtype})`
      );
      return;
    }

    call.matched = true;

    call.accessory
      .getService(Service.ContactSensor)
      .getCharacteristic(incoming ? Characteristic.Caller : Characteristic.Called)
      .updateValue(call.number);

    await this.get(call.accessory);

    Telegram.send('callmonitor', incoming ? 'incoming' : 'outgoing', partner(call), call.home);
  }

  async onRing([, , id, caller, called]) {
    const accessory = this.findAccessory('incoming');

    if (!accessory) {
      return; // it could not be created, see the log at the start
    }

    const call = { accessory, type: 'inbound', number: digits(caller) || 'Unknown', home: digits(called) };
    this.calls.set(id, call);

    await this.lookup(call, caller);

    const name = `${accessory.displayName} (${accessory.context.config.subtype})`;
    const { incomingFrom, incomingTo } = accessory.context.config;
    const text = `Incoming call from: ${partner(call)} to ${call.home}`;

    if (incomingFrom.length) {
      if (!isListed(incomingFrom, caller, call.number)) {
        logger.info(`"incomingFrom" nr not matched. Receiving new call from ${partner(call)} to ${call.home}`, name);
        return;
      }

      logger.debug('"incomingFrom" nr matched!', name);
      logger.info(text, name);

      call.denied = false; // chosen on purpose, more important than the blacklist
    } else if (incomingTo.length) {
      if (!isListed(incomingTo, called, call.home)) {
        logger.info(`"incomingTo" nr not matched. Receiving new call from ${partner(call)} to ${call.home}`, name);
        return;
      }

      logger.debug('"incomingTo" nr matched!', name);
      logger.info(text, name);
    } else {
      logger.info(`Receiving new call from ${partner(call)} to ${call.home}`, name);
    }

    await this.open(call);
  }

  async onCall([, , id, , caller, called]) {
    const accessory = this.findAccessory('outgoing');

    if (!accessory) {
      return;
    }

    const call = { accessory, type: 'outbound', number: digits(called) || 'Unknown', home: digits(caller) };
    this.calls.set(id, call);

    await this.lookup(call, called);

    const name = `${accessory.displayName} (${accessory.context.config.subtype})`;
    const { outgoingFrom } = accessory.context.config;

    if (outgoingFrom.length) {
      if (!isListed(outgoingFrom, caller, call.home)) {
        logger.info(`"outgoingFrom" nr not matched. Calling from ${call.home} to ${partner(call)}`, name);
        return;
      }

      logger.debug('"outgoingFrom" nr matched!', name);
      logger.info(`Calling ${partner(call)} from ${call.home}`, name);
    } else {
      logger.info(`Calling from ${call.home} to ${partner(call)}`, name);
    }

    await this.open(call);
  }

  onConnect([, , id]) {
    const call = this.calls.get(id);

    if (call) {
      logger.debug(
        `Connection established between: ${call.home} and ${partner(call)}`,
        `${call.accessory.displayName} (${call.accessory.context.config.subtype})`
      );
    }
  }

  async onDisconnect([, , id]) {
    const call = this.calls.get(id);

    if (!call) {
      return;
    }

    this.calls.delete(id);

    const name = `${call.accessory.displayName} (${call.accessory.context.config.subtype})`;

    // The filters were already checked when the call started. Only a call that opened the sensor may close it,
    // and it always has to close it, no matter which filters are set.
    if (!call.matched) {
      logger.debug(`Call disconnected with ${partner(call)} (ignored by the number filters or the blacklist)`, name);
      return;
    }

    logger.info(`Call disconnected with ${partner(call)}`, name);

    await this.get(call.accessory);

    Telegram.send('callmonitor', 'disconnected', partner(call), call.home);
  }

  // After a (new) connection nothing is known about calls that started before. Their end may have been missed,
  // so a sensor that is still open would never close.
  async reset() {
    this.calls.clear();

    for (const accessory of this.accessories.filter((acc) => acc.context.config.type === 'callmonitor')) {
      await this.get(accessory);
    }
  }

  async poll() {
    let buffer = '';
    let queue = Promise.resolve();

    const onMessage = async (line) => {
      const data = parseMessage(line);

      switch (data[1]) {
        case 'ring':
          return this.onRing(data);
        case 'call':
          return this.onCall(data);
        case 'connect':
          return this.onConnect(data);
        case 'disconnect':
          return this.onDisconnect(data);
        default:
          return;
      }
    };

    // The messages are processed one after another, so that a quick hang-up cannot overtake the ringing.
    // A malformed message or phonebook must never crash the plugin
    const run = (task) => {
      queue = queue.then(task).catch((err) => {
        logger.error('Callmonitor: An error occured while processing a message!');
        logger.error(err);
      });
    };

    Callmonitor.on('connected', () => {
      buffer = '';
      run(() => this.reset());
    });

    // The FRITZ!Box sends one message per line. A chunk can contain several lines or only a part of one.
    Callmonitor.on('data', (chunk) => {
      const lines = (buffer + chunk.toString()).split(/\r\n|\r|\n/);
      buffer = lines.pop();

      lines.filter((line) => line.trim()).forEach((line) => run(() => onMessage(line)));
    });

    if (Callmonitor.connected) {
      run(() => this.reset()); // the connection was faster
    }
  }
}

const handler = new Handler();
module.exports = handler;
