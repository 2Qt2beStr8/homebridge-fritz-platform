'use strict';

const fs = require('fs-extra');
const { requestLUA, requestXml } = require('../../lib/fritzbox/request');
const { normalizeCountryPrefix, normalizeCityPrefix, parseContacts } = require('./extras.utils');
const logger = require('../../utils/logger');
const Telegram = require('../../lib/telegram');

class Handler {
  constructor() {
    this.callTimeouts = new Map();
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
    this.configPath = api.user.storagePath();
    this.cityPrefix = meshMaster.cityPrefix;
    this.countryPrefix = meshMaster.countryPrefix;

    this.configured = true;

    setTimeout(() => this.poll(), 1000);

    return this;
  }

  // Hangs up after the configured duration. Without a duration the call lasts until the switch is turned off.
  scheduleHangup(accessory, subtype, characteristic) {
    this.cancelHangup(subtype);

    const duration = parseInt(accessory.context.config.extras[subtype].duration);

    if (duration > 0) {
      const timeout = setTimeout(() => {
        this.callTimeouts.delete(subtype);

        const current = accessory.getService(this.api.hap.Service.Switch).getCharacteristic(characteristic);

        if (current.value) {
          current.setValue(false);
        }
      }, duration * 1000);

      this.callTimeouts.set(subtype, timeout);
    }
  }

  cancelHangup(subtype) {
    clearTimeout(this.callTimeouts.get(subtype));
    this.callTimeouts.delete(subtype);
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

      subtype = subtype || accessory.context.config.subtype;

      switch (subtype) {
        case 'alarm':
          Telegram.send('alarm', context.newValue ? 'activated' : 'deactivated', accessory.displayName);
          break;
        case 'phoneBook':
          break;
        case 'ringlock':
          break;
        case 'wakeup':
          break;
        case 'dnsServer':
          break;
        case 'fallbackInternet':
          break;
        default:
          logger.warn(
            `Can not handle CHANGE event. Unknown accessory subtype (${subtype})`,
            `${accessory.displayName} (${subtype})`
          );
          break;
      }
    }
  }

  async get(accessory, subtype, ownCharacteristic) {
    if (!this.configured) {
      logger.debug(
        'Handler not configured yet. Skipping GET event.',
        `${accessory.displayName} (${accessory.context.config.subtype})`
      );
      return false;
    }

    subtype = subtype || accessory.context.config.subtype;

    let fritzbox = accessory.context.config.fritzbox || this.fritzbox;
    let characteristic = ownCharacteristic ? ownCharacteristic : this.api.hap.Characteristic.On;
    let state = accessory.getService(this.api.hap.Service.Switch).getCharacteristic(characteristic).value;

    switch (subtype) {
      case 'alarm':
        break;
      case 'phoneBook':
        break;
      case 'ringlock': {
        try {
          const response = await fritzbox.exec('urn:DeviceConfig-com:serviceId:DeviceConfig1', 'X_AVM-DE_CreateUrlSID');

          let sid = response['NewX_AVM-DE_UrlSID'].split('sid=')[1];
          let phonesFormData = [];
          let actives = [];

          for (let count = 1; count <= accessory.context.config.extras[subtype].DECTphones; count++)
            phonesFormData.push({
              xhr: '1',
              idx: count.toString(),
              sid: sid,
              no_sidrenew: '',
              popup_url: '',
              oldpage: '/fon_devices/edit_dect_ring_block.lua',
            });

          for (const formData of phonesFormData) {
            logger.debug(`GET CMD: ${JSON.stringify(formData)}`, `${accessory.displayName} (${subtype})`);
            const body = await requestLUA(formData, fritzbox.url.hostname, '/data.lua', 'nightsetting');
            logger.debug(body, `${accessory.displayName} (${subtype})`);

            actives.push(body.length && 'checked' in body[0].attribs ? 1 : 0);
          }

          state = actives.includes(1) ? true : false;
        } catch (err) {
          logger.warn('An error occured during getting state!', `${accessory.displayName} (${subtype})`);
          logger.error(err, `${accessory.displayName} (${subtype})`);
        }

        accessory.getService(this.api.hap.Service.Switch).getCharacteristic(characteristic).updateValue(state);

        return state;
      }
      case 'wakeup':
        break;
      case 'dnsServer': {
        try {
          const response = await fritzbox.exec('urn:DeviceConfig-com:serviceId:DeviceConfig1', 'X_AVM-DE_CreateUrlSID');
          const sid = response['NewX_AVM-DE_UrlSID'].split('sid=')[1];

          let formData = {
            xhr: '1',
            xhrId: 'all',
            sid: sid,
            page: 'dnsSrv',
          };

          logger.debug(`GET CMD: ${JSON.stringify(formData)}`, `${accessory.displayName} (${subtype})`);
          const body = await requestLUA(formData, fritzbox.url.hostname, '/data.lua');
          logger.debug(body, `${accessory.displayName} (${subtype})`);

          if (body && body.data && body.data.vars && body.data.vars.ipv4 && body.data.vars.ipv4.userdns) {
            state = parseInt(body.data.vars.ipv4.userdns.value) === 1;
          }
        } catch (err) {
          logger.warn('An error occured during getting state!', `${accessory.displayName} (${subtype})`);
          logger.error(err, `${accessory.displayName} (${subtype})`);
        }

        accessory.getService(this.api.hap.Service.Switch).getCharacteristic(characteristic).updateValue(state);

        return state;
      }
      case 'fallbackInternet': {
        try {
          const response = await fritzbox.exec('urn:DeviceConfig-com:serviceId:DeviceConfig1', 'X_AVM-DE_CreateUrlSID');
          const sid = response['NewX_AVM-DE_UrlSID'].split('sid=')[1];

          let formData = {
            xhr: '1',
            xhrId: 'all',
            sid: sid,
            page: 'mobile',
          };

          const validStates = [1, 2, 3, 4];

          const values = {
            enabled: 1,
            fallback: 2,
            advanced_fallback: 3,
            disabled: 4,
          };

          const onState =
            validStates.find((el) => el === Number(accessory.context.config.extras[subtype].onState)) || 1;

          logger.debug(`GET CMD: ${JSON.stringify(formData)}`, `${accessory.displayName} (${subtype})`);
          const body = await requestLUA(formData, fritzbox.url.hostname, '/data.lua', 'activation');
          logger.debug(body, `${accessory.displayName} (${subtype})`);

          const checkedElement = body.find((el) => 'checked' in el.attribs);

          if (checkedElement) {
            state = onState === values[checkedElement.attribs.value];
          }
        } catch (err) {
          logger.warn('An error occured during getting state!', `${accessory.displayName} (${subtype})`);
          logger.error(err, `${accessory.displayName} (${subtype})`);
        }

        accessory.getService(this.api.hap.Service.Switch).getCharacteristic(characteristic).updateValue(state);

        return state;
      }
      default:
        logger.warn(
          `Can not handle GET event. Unknown accessory subtype (${subtype})`,
          `${accessory.displayName} (${subtype})`
        );
        break;
    }

    return state;
  }

  async set(state, accessory, subtype, ownCharacteristic) {
    if (!this.configured) {
      logger.debug(
        'Handler not configured yet. Skipping SET event.',
        `${accessory.displayName} (${accessory.context.config.subtype})`
      );
      return;
    }

    subtype = subtype || accessory.context.config.subtype;

    let fritzbox = accessory.context.config.fritzbox || this.fritzbox;
    let characteristic = ownCharacteristic ? ownCharacteristic : this.api.hap.Characteristic.On;

    switch (subtype) {
      case 'alarm': {
        try {
          if (state) {
            logger.info('ON', `${accessory.displayName} (${subtype})`);

            await fritzbox.exec('urn:X_VoIP-com:serviceId:X_VoIP1', 'X_AVM-DE_DialNumber', {
              'NewX_AVM-DE_PhoneNumber': accessory.context.config.extras[subtype].telNr,
            });

            this.scheduleHangup(accessory, subtype, characteristic);
          } else {
            logger.info('OFF', `${accessory.displayName} (${subtype})`);

            this.cancelHangup(subtype);

            await fritzbox.exec('urn:X_VoIP-com:serviceId:X_VoIP1', 'X_AVM-DE_DialHangup');
          }
        } catch (err) {
          logger.warn('An error occured during setting state!', `${accessory.displayName} (${subtype})`);
          logger.error(err, `${accessory.displayName} (${subtype})`);

          setTimeout(
            () =>
              accessory.getService(this.api.hap.Service.Switch).getCharacteristic(characteristic).updateValue(!state),
            1000
          );
        }
        break;
      }
      case 'phoneBook': {
        if (!state) {
          return;
        } else {
          try {
            let countryPrefix = this.countryPrefix;
            let cityPrefix = this.cityPrefix;

            if (!countryPrefix) {
              const answer = await fritzbox.exec(
                'urn:X_VoIP-com:serviceId:X_VoIP1',
                'X_AVM-DE_GetVoIPCommonCountryCode'
              );
              countryPrefix = answer['NewX_AVM-DE_LKZ']; //49 => 0049 => +49
            }

            if (!cityPrefix) {
              const answer = await fritzbox.exec('urn:X_VoIP-com:serviceId:X_VoIP1', 'X_AVM-DE_GetVoIPCommonAreaCode');
              cityPrefix = answer['NewX_AVM-DE_OKZ']; //531
            }

            countryPrefix = normalizeCountryPrefix(countryPrefix);
            cityPrefix = normalizeCityPrefix(cityPrefix);

            const telBook = [];
            const blackBook = [];
            const blacklists =
              accessory.context.config.extras[subtype].blacklists &&
              accessory.context.config.extras[subtype].blacklists.length
                ? accessory.context.config.extras[subtype].blacklists
                : [];

            let books = await fritzbox.exec('urn:X_AVM-DE_OnTel-com:serviceId:X_AVM-DE_OnTel1', 'GetPhonebookList');
            books = books.NewPhonebookList.split(',');

            if (!Array.isArray(books)) {
              books = [books];
            }

            logger.debug(
              `Found ${books.length} phonebook(s). Fetching entries...`,
              `${accessory.displayName} (${subtype})`
            );

            for (const id of books) {
              let data = await fritzbox.exec('urn:X_AVM-DE_OnTel-com:serviceId:X_AVM-DE_OnTel1', 'GetPhonebook', {
                NewPhonebookID: id,
              });

              let bookName = data.NewPhonebookName;
              let uri = data.NewPhonebookURL;
              let book = await requestXml(uri, { https: { rejectUnauthorized: false } });
              const contacts = parseContacts(book, countryPrefix, cityPrefix);

              if (contacts.length) {
                telBook.push(...contacts);

                if (blacklists.includes(bookName)) {
                  blackBook.push(...contacts);
                }
              } else {
                logger.debug(
                  `Phonebook [${id}] does not contain any contacts. Skipping..`,
                  `${accessory.displayName} (${subtype})`
                );
              }
              logger.debug(`Phone book [${id}] done.`, `${accessory.displayName} (${subtype})`);
            }

            logger.info(
              `Storing phonebook results to ${this.configPath}/fritzbox/phonebook.json`,
              `${accessory.displayName} (${subtype})`
            );

            await fs.ensureFile(`${this.configPath}/fritzbox/phonebook.json`);
            await fs.writeJson(`${this.configPath}/fritzbox/phonebook.json`, telBook, { spaces: 2 });

            // also write an empty list, otherwise removed entries would stay blocked
            if (blackBook.length || (await fs.pathExists(`${this.configPath}/fritzbox/blackbook.json`))) {
              logger.info(
                `Storing blackbook results to ${this.configPath}/fritzbox/blackbook.json`,
                `${accessory.displayName} (${subtype})`
              );
              await fs.ensureFile(`${this.configPath}/fritzbox/blackbook.json`);
              await fs.writeJson(`${this.configPath}/fritzbox/blackbook.json`, blackBook, { spaces: 2 });
            }

            logger.info('Done!', `${accessory.displayName} (${subtype})`);
          } catch (err) {
            logger.warn('An error occured during setting state!', `${accessory.displayName} (${subtype})`);
            logger.error(err, `${accessory.displayName} (${subtype})`);
          } finally {
            setTimeout(
              () =>
                accessory.getService(this.api.hap.Service.Switch).getCharacteristic(characteristic).updateValue(false),
              1000
            );
          }
        }
        break;
      }
      case 'ringlock': {
        try {
          let phonesFormData = [];
          let now = new Date();
          let hour = now.getHours();
          let minute = now.getMinutes();
          let endhour = (hour + 12) % 24;
          let endminute = '00';

          /*
          let dayForm;
          let today = new Date();
          if(today.getDay() === 6 || today.getDay() === 0){
            dayForm = 'weekend';
          } else {
            dayForm = 'weekday';
          }
          */

          if (accessory.context.config.extras[subtype].start && accessory.context.config.extras[subtype].end) {
            let s = accessory.context.config.extras[subtype].start.split(':');
            let e = accessory.context.config.extras[subtype].end.split(':');

            hour = s[0];
            minute = s[1];
            endhour = e[0];
            endminute = e[1];
          } else {
            if (hour < 10 && hour >= 0) {
              hour = '0' + hour;
            }

            if (minute < 10 && minute >= 0) {
              minute = '0' + minute;
            }

            if (endhour < 10 && endhour >= 0) {
              endhour = '0' + endhour;
            }
          }

          let data = await fritzbox.exec('urn:DeviceConfig-com:serviceId:DeviceConfig1', 'X_AVM-DE_CreateUrlSID');
          let sid = data['NewX_AVM-DE_UrlSID'].split('sid=')[1];

          for (let count = 1; count <= accessory.context.config.extras[subtype].DECTphones; count++) {
            if (state) {
              logger.info('ON', `${accessory.displayName} (${subtype})`);

              phonesFormData.push({
                idx: count.toString(),
                xhr: '1',
                nightsetting: '1',
                lockmode: '0',
                lockday: 'everyday',
                starthh: hour.toString(),
                startmm: minute.toString(),
                endhh: endhour.toString(),
                endmm: endminute.toString(),
                event: 'on',
                popup_url: '',
                apply: '',
                sid: sid,
                page: 'edit_dect_ring_block',
              });
            } else {
              logger.info('OFF', `${accessory.displayName} (${subtype})`);

              phonesFormData.push({
                idx: count.toString(),
                xhr: '1',
                popup_url: '',
                apply: '',
                sid: sid,
                page: 'edit_dect_ring_block',
              });
            }
          }

          for (const formData of phonesFormData) {
            logger.debug(`SET CMD: ${JSON.stringify(formData)}`, `${accessory.displayName} (${subtype})`);
            await requestLUA(formData, fritzbox.url.hostname, '/data.lua', 'nightsetting', true);
          }
        } catch (err) {
          logger.warn('An error occured during setting state!', `${accessory.displayName} (${subtype})`);
          logger.error(err, `${accessory.displayName} (${subtype})`);

          setTimeout(
            () =>
              accessory.getService(this.api.hap.Service.Switch).getCharacteristic(characteristic).updateValue(!state),
            1000
          );
        }
        break;
      }
      case 'wakeup': {
        try {
          if (state) {
            logger.info('ON', `${accessory.displayName} (${subtype})`);

            await fritzbox.exec('urn:X_VoIP-com:serviceId:X_VoIP1', 'X_AVM-DE_DialNumber', {
              'NewX_AVM-DE_PhoneNumber': accessory.context.config.extras[subtype].internNr,
            });

            this.scheduleHangup(accessory, subtype, characteristic);
          } else {
            logger.info('OFF', `${accessory.displayName} (${subtype})`);

            this.cancelHangup(subtype);

            await fritzbox.exec('urn:X_VoIP-com:serviceId:X_VoIP1', 'X_AVM-DE_DialHangup');
          }
        } catch (err) {
          logger.warn('An error occured during setting state!', `${accessory.displayName} (${subtype})`);
          logger.error(err, `${accessory.displayName} (${subtype})`);

          setTimeout(
            () =>
              accessory.getService(this.api.hap.Service.Switch).getCharacteristic(characteristic).updateValue(!state),
            1000
          );
        }
        break;
      }
      case 'dnsServer': {
        logger.info(`${state ? 'ON' : 'OFF'}`, `${accessory.displayName} (${subtype})`);

        try {
          const response = await fritzbox.exec('urn:DeviceConfig-com:serviceId:DeviceConfig1', 'X_AVM-DE_CreateUrlSID');
          const sid = response['NewX_AVM-DE_UrlSID'].split('sid=')[1];

          const preferredDns = accessory.context.config.extras[subtype].preferredDns.split('.');
          const alternateDns = accessory.context.config.extras[subtype].alternateDns.split('.');

          let formData = {
            xhr: '1',
            ipv4_use_user_dns: '0',
            dot_enabled: '0',
            dot_strict: '1',
            dot_udp_fallback: '1',
            dot_fqdn_list: '',
            apply: '',
            sid: sid,
            page: 'dnsSrv',
          };

          if (state) {
            formData = {
              ...formData,
              ipv4_use_user_dns: '1',
              ipv4_user_firstdns0: preferredDns[0],
              ipv4_user_firstdns1: preferredDns[1],
              ipv4_user_firstdns2: preferredDns[2],
              ipv4_user_firstdns3: preferredDns[3],
              ipv4_user_seconddns0: alternateDns[0],
              ipv4_user_seconddns1: alternateDns[1],
              ipv4_user_seconddns2: alternateDns[2],
              ipv4_user_seconddns3: alternateDns[3],
            };
          }

          logger.debug(`SET CMD: ${JSON.stringify(formData)}`, `${accessory.displayName} (${subtype})`);
          await requestLUA(formData, fritzbox.url.hostname, '/data.lua');
        } catch (err) {
          logger.warn('An error occured during setting state!', `${accessory.displayName} (${subtype})`);
          logger.error(err, `${accessory.displayName} (${subtype})`);

          setTimeout(
            () =>
              accessory.getService(this.api.hap.Service.Switch).getCharacteristic(characteristic).updateValue(!state),
            1000
          );
        }
        break;
      }
      case 'fallbackInternet': {
        logger.info(`${state ? 'ON' : 'OFF'}`, `${accessory.displayName} (${subtype})`);

        try {
          const response = await fritzbox.exec('urn:DeviceConfig-com:serviceId:DeviceConfig1', 'X_AVM-DE_CreateUrlSID');
          const sid = response['NewX_AVM-DE_UrlSID'].split('sid=')[1];

          const validStates = [1, 2, 3, 4];

          const onState =
            validStates.find((el) => el === Number(accessory.context.config.extras[subtype].onState)) || 1;
          const offState =
            validStates.find((el) => el === Number(accessory.context.config.extras[subtype].offState)) || 4;
          const provider = accessory.context.config.extras[subtype].provider;

          const generateFormdata = (targetState) => {
            if (targetState !== 4) {
              return {
                xhr: '1',
                activation: targetState === 1 ? 'enabled' : targetState === 2 ? 'fallback' : 'advanced_fallback',
                account: provider,
                idle: '60',
                on_demand: '0',
                apply: '',
                oldpage: '/internet/umts_settings.lua',
                sid: sid,
              };
            } else {
              return {
                xhr: '1',
                activation: 'disabled',
                apply: '',
                oldpage: '/internet/umts_settings.lua',
                sid: sid,
              };
            }
          };

          let formData = generateFormdata(state ? onState : offState);

          logger.debug(`SET CMD: ${JSON.stringify(formData)}`, `${accessory.displayName} (${subtype})`);
          await requestLUA(formData, fritzbox.url.hostname, '/data.lua');
        } catch (err) {
          logger.warn('An error occured during setting state!', `${accessory.displayName} (${subtype})`);
          logger.error(err, `${accessory.displayName} (${subtype})`);

          setTimeout(
            () =>
              accessory.getService(this.api.hap.Service.Switch).getCharacteristic(characteristic).updateValue(!state),
            1000
          );
        }
        break;
      }
      default:
        logger.warn(
          `Can not handle SET event. Unknown accessory subtype (${subtype})`,
          `${accessory.displayName} (${subtype})`
        );
        break;
    }
  }

  async poll() {
    const RouterHandler = require('../router/router.handler');

    const validOptionsSwitches = [
      'wifi_2ghz',
      'wifi_5ghz',
      'wifi_guest',
      'wps',
      'led',
      'lock',
      'dect',
      'aw',
      'deflection',
      'reconnect',
    ];

    try {
      const accessories = this.accessories.filter(
        (accessory) =>
          accessory && accessory.context && accessory.context.config && accessory.context.config.type === 'extra'
      );

      for (const accessory of accessories) {
        if (!this.polling.exclude.includes(accessory.context.config.subtype)) {
          if (validOptionsSwitches.includes(accessory.context.config.subtype)) {
            await RouterHandler.get(accessory);
          } else {
            await this.get(accessory);
          }
        }
      }
    } catch (err) {
      logger.warn('An error occurred during polling extras!');
      logger.error(err);
    } finally {
      setTimeout(() => this.poll(), this.polling.timer * 1000);
    }
  }
}

const handler = new Handler();
module.exports = handler;
