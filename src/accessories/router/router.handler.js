'use strict';

const { requestLUA } = require('../../lib/fritzbox/request');
const logger = require('../../utils/logger');
const { initReboot } = require('./router.utils');
const Telegram = require('../../lib/telegram');
const { formatRate, formatDuration } = require('../../utils/format');

// The FRITZ!Box still answers for some seconds after the reboot command
const REBOOT_GRACE = 30 * 1000;

class Handler {
  constructor() {
    this.configured = false;
    this.reboots = new Map();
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

      subtype = subtype || accessory.context.config.subtype;

      switch (subtype) {
        case 'dsl':
        case 'cable':
        case 'repeater':
          if (!accessory.context.config.readOnly) {
            Telegram.send('reboot', context.newValue ? 'finish' : 'start', accessory.displayName);
          }
          break;
        case 'wifi_2ghz':
          break;
        case 'wifi_5ghz':
          break;
        case 'wifi_guest':
          break;
        case 'wps':
          break;
        case 'reconnect':
          break;
        case 'led':
          break;
        case 'lock':
          break;
        case 'broadband':
          break;
        case 'deflection':
          break;
        case 'aw':
          break;
        case 'dect':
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

    // otherwise it would be reported as "back again" before it even went down
    if (
      ['dsl', 'cable', 'repeater'].includes(subtype) &&
      Date.now() - this.reboots.get(accessory.UUID) < REBOOT_GRACE
    ) {
      return state;
    }

    switch (subtype) {
      case 'dsl': {
        try {
          const response = await fritzbox.exec('urn:WANPPPConnection-com:serviceId:WANPPPConnection1', 'GetInfo');
          logger.debug(response, `${accessory.displayName} (${subtype})`);

          state = response.NewConnectionStatus === 'Connected';

          if (accessory.context.restart) {
            accessory.context.restart = false;

            if (accessory.context.config.master && accessory.context.config.reboot.off) {
              try {
                logger.info('Executing OFF script...', `${accessory.displayName} (${subtype})`);

                await initReboot(accessory.context.config.reboot.off);

                logger.info('OFF script executed successfully!', `${accessory.displayName} (${subtype})`);
              } catch (err) {
                logger.error('An error occured during executing OFF script!', `${accessory.displayName} (${subtype})`);
                logger.error(err, `${accessory.displayName} (${subtype})`);
              }
            }
          }
        } catch (err) {
          logger.warn('An error occured during getting state!', `${accessory.displayName} (${subtype})`);
          logger.error(err, `${accessory.displayName} (${subtype})`);
        }

        accessory.getService(this.api.hap.Service.Switch).getCharacteristic(characteristic).updateValue(state);

        return state;
      }
      case 'cable': {
        try {
          const response = await fritzbox.exec('urn:WANIPConnection-com:serviceId:WANIPConnection1', 'GetInfo');
          logger.debug(response, `${accessory.displayName} (${subtype})`);

          state = response.NewConnectionStatus === 'Connected';

          if (accessory.context.restart) {
            accessory.context.restart = false;

            if (accessory.context.config.reboot.off && accessory.context.config.master) {
              try {
                logger.info('Executing OFF script...', `${accessory.displayName} (${subtype})`);

                await initReboot(accessory.context.config.reboot.off);

                logger.info('OFF script executed successfully!', `${accessory.displayName} (${subtype})`);
              } catch (err) {
                logger.error('An error occured during executing OFF script!', `${accessory.displayName} (${subtype})`);
                logger.error(err, `${accessory.displayName} (${subtype})`);
              }
            }
          }
        } catch (err) {
          logger.warn('An error occured during getting state!', `${accessory.displayName} (${subtype})`);
          logger.error(err, `${accessory.displayName} (${subtype})`);
        }

        accessory.getService(this.api.hap.Service.Switch).getCharacteristic(characteristic).updateValue(state);

        return state;
      }
      case 'repeater': {
        try {
          const response = await fritzbox.exec('urn:WLANConfiguration-com:serviceId:WLANConfiguration1', 'GetInfo');
          logger.debug(response, `${accessory.displayName} (${subtype})`);

          state = response.NewEnable === '1';

          if (accessory.context.restart) {
            accessory.context.restart = false;
          }
        } catch (err) {
          logger.warn('An error occured during getting state!', `${accessory.displayName} (${subtype})`);
          logger.error(err, `${accessory.displayName} (${subtype})`);
        }

        accessory.getService(this.api.hap.Service.Switch).getCharacteristic(characteristic).updateValue(state);

        return state;
      }
      case 'wifi_2ghz': {
        try {
          let wifiUnit2ghz = 1;

          const response = await fritzbox.exec(
            `urn:WLANConfiguration-com:serviceId:WLANConfiguration${wifiUnit2ghz}`,
            'GetInfo'
          );
          logger.debug(response, `${accessory.displayName} (${subtype})`);

          state = response.NewEnable === '1';
        } catch (err) {
          logger.warn('An error occured during getting state!', `${accessory.displayName} (${subtype})`);
          logger.error(err, `${accessory.displayName} (${subtype})`);
        }

        accessory.getService(this.api.hap.Service.Switch).getCharacteristic(characteristic).updateValue(state);

        return state;
      }
      case 'wifi_5ghz': {
        try {
          let promises = [];
          let startUnit = 2;
          let wifiUnit5ghz = accessory.context.config.wifiUnits - 1;

          if (wifiUnit5ghz === 0) {
            return false; // reported once at the start, see router.setup.js
          }

          for (let i = 0; i < wifiUnit5ghz; i++) {
            promises.push(
              fritzbox.exec(`urn:WLANConfiguration-com:serviceId:WLANConfiguration${startUnit}`, 'GetInfo')
            );

            startUnit++;
          }

          const responses = await Promise.all(promises);
          logger.debug(responses, `${accessory.displayName} (${subtype})`);

          state = responses.some((response) => response && response.NewEnable === '1');
        } catch (err) {
          logger.warn('An error occured during getting state!', `${accessory.displayName} (${subtype})`);
          logger.error(err, `${accessory.displayName} (${subtype})`);
        }

        accessory.getService(this.api.hap.Service.Switch).getCharacteristic(characteristic).updateValue(state);

        return state;
      }
      case 'wifi_guest': {
        try {
          let wifiUnitGuest = accessory.context.config.wifiUnits + 1;

          const response = await fritzbox.exec(
            `urn:WLANConfiguration-com:serviceId:WLANConfiguration${wifiUnitGuest}`,
            'GetInfo'
          );
          logger.debug(response, `${accessory.displayName} (${subtype})`);

          state = response.NewEnable === '1';
        } catch (err) {
          logger.warn('An error occured during getting state!', `${accessory.displayName} (${subtype})`);
          logger.error(err, `${accessory.displayName} (${subtype})`);
        }

        accessory.getService(this.api.hap.Service.Switch).getCharacteristic(characteristic).updateValue(state);

        return state;
      }
      case 'wps': {
        try {
          const response = await fritzbox.exec(
            'urn:WLANConfiguration-com:serviceId:WLANConfiguration1',
            'X_AVM-DE_GetWPSInfo'
          );
          logger.debug(response, `${accessory.displayName} (${subtype})`);

          state = response['NewX_AVM-DE_WPSStatus'] !== 'off';
        } catch (err) {
          logger.warn('An error occured during getting state!', `${accessory.displayName} (${subtype})`);
          logger.error(err, `${accessory.displayName} (${subtype})`);
        }

        accessory.getService(this.api.hap.Service.Switch).getCharacteristic(characteristic).updateValue(state);

        return state;
      }
      case 'reconnect': {
        return false;
      }
      case 'dect': {
        try {
          const sid = await fritzbox.getSid();

          let formData = {
            xhr: '1',
            sid: sid,
            page: 'dectSet',
            no_sidrenew: '',
          };

          logger.debug(`GET CMD: ${JSON.stringify(formData)}`, `${accessory.displayName} (${subtype})`);
          const body = await requestLUA(formData, await fritzbox.getWebOrigin(), '/data.lua', 'dect_activ');
          logger.debug(body, `${accessory.displayName} (${subtype})`);

          if (body.length) {
            state = 'checked' in body[0].attribs;
          }
        } catch (err) {
          logger.warn('An error occured during getting state!', `${accessory.displayName} (${subtype})`);
          logger.error(err, `${accessory.displayName} (${subtype})`);
        }

        accessory.getService(this.api.hap.Service.Switch).getCharacteristic(characteristic).updateValue(state);

        return state;
      }
      case 'aw': {
        try {
          const response = await fritzbox.exec('urn:X_AVM-DE_TAM-com:serviceId:X_AVM-DE_TAM1', 'GetInfo', {
            NewIndex: '0',
          });
          logger.debug(response, `${accessory.displayName} (${subtype})`);

          state = response.NewEnable === '1';
        } catch (err) {
          logger.warn('An error occured during getting state!', `${accessory.displayName} (${subtype})`);
          logger.error(err, `${accessory.displayName} (${subtype})`);
        }

        accessory.getService(this.api.hap.Service.Switch).getCharacteristic(characteristic).updateValue(state);

        return state;
      }
      case 'deflection': {
        try {
          let response = await fritzbox.exec(
            'urn:X_AVM-DE_OnTel-com:serviceId:X_AVM-DE_OnTel1',
            'GetNumberOfDeflections'
          );
          logger.debug(response, `${accessory.displayName} (${subtype})`);
          const amount = parseInt(response.NewNumberOfDeflections) || 0;

          // the switch changes all deflections, so it is on as long as one of them is active
          state = false;

          for (let id = 0; id < amount && !state; id++) {
            response = await fritzbox.exec('urn:X_AVM-DE_OnTel-com:serviceId:X_AVM-DE_OnTel1', 'GetDeflection', {
              NewDeflectionId: String(id),
            });
            logger.debug(response, `${accessory.displayName} (${subtype})`);
            state = response.NewEnable === '1';
          }
        } catch (err) {
          logger.warn('An error occured during getting state!', `${accessory.displayName} (${subtype})`);
          logger.error(err, `${accessory.displayName} (${subtype})`);
        }

        accessory.getService(this.api.hap.Service.Switch).getCharacteristic(characteristic).updateValue(state);

        return state;
      }
      case 'led': {
        try {
          const sid = await fritzbox.getSid();

          let formData = {
            xhr: '1',
            xhrId: 'all',
            sid: sid,
            page: 'led',
          };

          logger.debug(`GET CMD: ${JSON.stringify(formData)}`, `${accessory.displayName} (${subtype})`);
          const body = await requestLUA(formData, await fritzbox.getWebOrigin(), '/data.lua');
          logger.debug(body, `${accessory.displayName} (${subtype})`);

          if (body && body.data) {
            if (body.data.ledSettings) {
              state = parseInt(body.data.ledSettings.ledDisplay) === 0;
            } else if (body.data.led_display !== undefined) {
              //old fw
              state = parseInt(body.data.led_display) === 0;
            }
          }
        } catch (err) {
          logger.warn('An error occured during getting state!', `${accessory.displayName} (${subtype})`);
          logger.error(err, `${accessory.displayName} (${subtype})`);
        }

        accessory.getService(this.api.hap.Service.Switch).getCharacteristic(characteristic).updateValue(state);

        return state;
      }
      case 'lock': {
        try {
          const sid = await fritzbox.getSid();

          let formData = {
            xhr: '1',
            xhrId: 'all',
            sid: sid,
            page: 'keyLo',
            no_sidrenew: '',
          };

          logger.debug(`GET CMD: ${JSON.stringify(formData)}`, `${accessory.displayName} (${subtype})`);
          const body = await requestLUA(formData, await fritzbox.getWebOrigin(), '/data.lua');
          logger.debug(body, `${accessory.displayName} (${subtype})`);

          if (body && body.data) {
            state = body.data.keylock_checked || false;
          }
        } catch (err) {
          logger.warn('An error occured during getting state!', `${accessory.displayName} (${subtype})`);
          logger.error(err, `${accessory.displayName} (${subtype})`);
        }

        accessory.getService(this.api.hap.Service.Switch).getCharacteristic(characteristic).updateValue(state);

        return state;
      }
      case 'broadband': {
        const service = accessory.getService(this.api.hap.Service.Switch);
        const Characteristic = this.api.hap.Characteristic;

        try {
          const response = await fritzbox.exec(
            'urn:WANCIfConfig-com:serviceId:WANCommonInterfaceConfig1',
            'X_AVM-DE_GetOnlineMonitor',
            { NewSyncGroupIndex: 0 }
          );
          logger.debug(response, `${accessory.displayName} (${subtype})`);

          service.getCharacteristic(Characteristic.Download).updateValue(formatRate(response.Newmax_ds));
          service.getCharacteristic(Characteristic.Upload).updateValue(formatRate(response.Newmax_us));

          Object.entries({
            CurrentDownload: response.Newds_current_bps,
            CurrentUpload: response.Newus_current_bps,
          }).forEach(([name, rate]) => {
            if (service.testCharacteristic(Characteristic[name])) {
              service.getCharacteristic(Characteristic[name]).updateValue(formatRate(rate));
            }
          });
        } catch (err) {
          logger.warn('An error occured during getting state!', `${accessory.displayName} (${subtype})`);
          logger.error(err, `${accessory.displayName} (${subtype})`);
        }

        await this.updateConnection(accessory, fritzbox, subtype);

        return service.getCharacteristic(Characteristic.Download).value;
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

  // Public IP address and online time (both optional, never throws)
  async updateConnection(accessory, fritzbox, subtype) {
    const service = accessory.getService(this.api.hap.Service.Switch);
    const Characteristic = this.api.hap.Characteristic;
    const name = `${accessory.displayName} (${subtype})`;

    const update = (characteristic, value) => {
      if (service.testCharacteristic(characteristic)) {
        service.getCharacteristic(characteristic).updateValue(value);
      }
    };

    const services = [
      'urn:WANIPConnection-com:serviceId:WANIPConnection1',
      'urn:WANPPPConnection-com:serviceId:WANPPPConnection1',
    ];

    for (const serviceId of services) {
      try {
        const info = await fritzbox.exec(serviceId, 'GetInfo');

        if (info.NewConnectionStatus !== 'Connected') {
          continue; // the other service may be the one in use
        }

        if (info.NewExternalIPAddress) {
          if (accessory.context.publicIp && accessory.context.publicIp !== info.NewExternalIPAddress) {
            logger.info(`Public IP changed to ${info.NewExternalIPAddress}`, name);
          }

          accessory.context.publicIp = info.NewExternalIPAddress;
          update(Characteristic.PublicIp, info.NewExternalIPAddress);
        }

        update(Characteristic.OnlineTime, formatDuration(info.NewUptime));
        break;
      } catch (err) {
        logger.debug(err, name);
      }
    }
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
      case 'dsl':
      case 'cable':
      case 'repeater': {
        logger.info(`${state ? 'ON' : 'OFF'}`, `${accessory.displayName} (${subtype})`);

        if (state) {
          logger.info('ON not supported!', `${accessory.displayName} (${subtype})`);

          setTimeout(
            () =>
              accessory.getService(this.api.hap.Service.Switch).getCharacteristic(characteristic).updateValue(!state),
            1000
          );
        } else {
          if (accessory.context.config.master && accessory.context.config.reboot.on) {
            try {
              logger.info('Executing ON script...', `${accessory.displayName} (${subtype})`);

              await initReboot(accessory.context.config.reboot.on);

              logger.info('ON script executed successfully!', `${accessory.displayName} (${subtype})`);
            } catch (err) {
              logger.error('An error occured during executing ON script!', `${accessory.displayName} (${subtype})`);
              logger.error(err, `${accessory.displayName} (${subtype})`);
            }
          }

          try {
            logger.debug(
              'Service: urn:DeviceConfig-com:serviceId:DeviceConfig1 - Command: Reboot - Actions: null',
              `${accessory.displayName} (${subtype})`
            );
            await fritzbox.exec('urn:DeviceConfig-com:serviceId:DeviceConfig1', 'Reboot');

            accessory.context.restart = true;
            this.reboots.set(accessory.UUID, Date.now());
          } catch (err) {
            logger.warn('An error occured during setting state!', `${accessory.displayName} (${subtype})`);
            logger.error(err, `${accessory.displayName} (${subtype})`);

            setTimeout(
              () =>
                accessory.getService(this.api.hap.Service.Switch).getCharacteristic(characteristic).updateValue(!state),
              1000
            );
          }
        }
        break;
      }
      case 'wifi_2ghz': {
        logger.info(`${state ? 'ON' : 'OFF'}`, `${accessory.displayName} (${subtype})`);

        let wifiUnit2ghz = 1;

        try {
          logger.debug(
            `Service: urn:WLANConfiguration-com:serviceId:WLANConfiguration${wifiUnit2ghz} - Command: SetEnable - Actions: ${JSON.stringify(
              {
                NewEnable: state,
              }
            )}`,
            `${accessory.displayName} (${subtype})`
          );
          await fritzbox.exec(`urn:WLANConfiguration-com:serviceId:WLANConfiguration${wifiUnit2ghz}`, 'SetEnable', {
            NewEnable: state,
          });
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
      case 'wifi_5ghz': {
        logger.info(`${state ? 'ON' : 'OFF'}`, `${accessory.displayName} (${subtype})`);

        try {
          let promises = [];
          let startUnit = 2;
          let wifiUnit5ghz = accessory.context.config.wifiUnits - 1;

          if (wifiUnit5ghz === 0) {
            logger.warn(
              'Can not handle SET event, specified wifiUnits too low!',
              `${accessory.displayName} (${subtype})`
            );

            setTimeout(
              () =>
                accessory.getService(this.api.hap.Service.Switch).getCharacteristic(characteristic).updateValue(!state),
              1000
            );

            return;
          }

          for (let i = 0; i < wifiUnit5ghz; i++) {
            logger.debug(
              `Service: urn:WLANConfiguration-com:serviceId:WLANConfiguration${startUnit} - Command: SetEnable - Actions: ${JSON.stringify(
                {
                  NewEnable: state,
                }
              )}`,
              `${accessory.displayName} (${subtype})`
            );
            promises.push(
              fritzbox.exec(`urn:WLANConfiguration-com:serviceId:WLANConfiguration${startUnit}`, 'SetEnable', {
                NewEnable: state,
              })
            );

            startUnit++;
          }

          await Promise.all(promises);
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
      case 'wifi_guest': {
        logger.info(`${state ? 'ON' : 'OFF'}`, `${accessory.displayName} (${subtype})`);

        try {
          let wifiUnitGuest = accessory.context.config.wifiUnits + 1;

          logger.debug(
            `Service: urn:WLANConfiguration-com:serviceId:WLANConfiguration${wifiUnitGuest} - Command: SetEnable - Actions: ${JSON.stringify(
              {
                NewEnable: state,
              }
            )}`,
            `${accessory.displayName} (${subtype})`
          );
          await fritzbox.exec(`urn:WLANConfiguration-com:serviceId:WLANConfiguration${wifiUnitGuest}`, 'SetEnable', {
            NewEnable: state,
          });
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
      case 'wps': {
        logger.info(`${state ? 'ON' : 'OFF'}`, `${accessory.displayName} (${subtype})`);
        let status = state ? '1' : '0';

        try {
          logger.debug(
            `Service: urn:WLANConfiguration-com:serviceId:WLANConfiguration1 - Command: X_AVM-DE_SetWPSEnable - Actions: ${JSON.stringify(
              {
                'NewX_AVM-DE_WPSEnable': status,
              }
            )}`,
            `${accessory.displayName} (${subtype})`
          );
          await fritzbox.exec('urn:WLANConfiguration-com:serviceId:WLANConfiguration1', 'X_AVM-DE_SetWPSEnable', {
            'NewX_AVM-DE_WPSEnable': status,
          });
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
      case 'reconnect': {
        logger.info(`${state ? 'ON' : 'OFF'}`, `${accessory.displayName} (${subtype})`);

        try {
          let isDsl = accessory.context.config.connection === 'dsl';
          let service = isDsl
            ? 'urn:WANPPPConnection-com:serviceId:WANPPPConnection1'
            : 'urn:WANIPConnection-com:serviceId:WANIPConnection1';

          logger.debug(
            `Service: ${service} - Command: ForceTermination - Actions: null`,
            `${accessory.displayName} (${subtype})`
          );
          await fritzbox.exec(service, 'ForceTermination');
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
        break;
      }
      case 'dect': {
        logger.info(`${state ? 'ON' : 'OFF'}`, `${accessory.displayName} (${subtype})`);

        try {
          const sid = await fritzbox.getSid();

          let formData;

          if (state) {
            formData = {
              xhr: '1',
              sid: sid,
              no_sidrenew: '',
              dect_activ: 'on',
              dect_pin: '****',
              dect_eco_modi: '1',
              starthh: '00',
              startmm: '00',
              endhh: '00',
              endmm: '00',
              dect_security: '0',
              protectpin: '',
              protectdiversion: 'on',
              dect_problems: 'on',
              catiq_problems: 'on',
              dect_assi: '0',
              btnSave: '',
              oldpage: '/dect/dect_settings.lua',
            };
          } else {
            formData = {
              xhr: '1',
              sid: sid,
              no_sidrenew: '',
              dect_assi: '0',
              btnSave: '',
              oldpage: '/dect/dect_settings.lua',
            };
          }

          logger.debug(`SET CMD: ${JSON.stringify(formData)}`, `${accessory.displayName} (${subtype})`);
          await requestLUA(formData, await fritzbox.getWebOrigin(), '/data.lua');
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
      case 'aw': {
        logger.info(`${state ? 'ON' : 'OFF'}`, `${accessory.displayName} (${subtype})`);

        try {
          logger.debug(
            `Service: urn:X_AVM-DE_TAM-com:serviceId:X_AVM-DE_TAM1 - Command: SetEnable - Actions: ${JSON.stringify({
              NewIndex: 0,
              NewEnable: state ? '1' : '0',
            })}`,
            `${accessory.displayName} (${subtype})`
          );
          await fritzbox.exec('urn:X_AVM-DE_TAM-com:serviceId:X_AVM-DE_TAM1', 'SetEnable', {
            NewIndex: 0,
            NewEnable: state ? '1' : '0',
          });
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
      case 'deflection': {
        logger.info(`${state ? 'ON' : 'OFF'}`, `${accessory.displayName} (${subtype})`);

        try {
          logger.debug(
            'Service: urn:X_AVM-DE_OnTel-com:serviceId:X_AVM-DE_OnTel1 - Command: GetNumberOfDeflections - Actions: null',
            `${accessory.displayName} (${subtype})`
          );
          let data = await fritzbox.exec('urn:X_AVM-DE_OnTel-com:serviceId:X_AVM-DE_OnTel1', 'GetNumberOfDeflections');
          logger.debug(data, `${accessory.displayName} (${subtype})`);

          if (parseInt(data.NewNumberOfDeflections)) {
            try {
              const amountDeflections = parseInt(data.NewNumberOfDeflections);
              const deflectionIds = [];

              for (let i = 0; i < amountDeflections; i++) {
                deflectionIds.push(i);
              }

              for (const id of deflectionIds) {
                logger.debug(
                  `Service: urn:X_AVM-DE_OnTel-com:serviceId:X_AVM-DE_OnTel1 - Command: SetDeflectionEnable - Actions: ${JSON.stringify(
                    {
                      NewDeflectionId: id,
                      NewEnable: state ? 1 : 0,
                    }
                  )}`,
                  `${accessory.displayName} (${subtype})`
                );
                await fritzbox.exec('urn:X_AVM-DE_OnTel-com:serviceId:X_AVM-DE_OnTel1', 'SetDeflectionEnable', {
                  NewDeflectionId: id,
                  NewEnable: state ? 1 : 0,
                });
              }
            } catch (err) {
              logger.warn('An error occured during setting state!', `${accessory.displayName} (${subtype})`);
              logger.error(err, `${accessory.displayName} (${subtype})`);

              setTimeout(
                () =>
                  accessory
                    .getService(this.api.hap.Service.Switch)
                    .getCharacteristic(characteristic)
                    .updateValue(!state),
                1000
              );
            }
          } else {
            logger.warn('Can not set state, no deflections found', `${accessory.displayName} (${subtype})`);

            setTimeout(
              () =>
                accessory.getService(this.api.hap.Service.Switch).getCharacteristic(characteristic).updateValue(!state),
              1000
            );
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
      case 'led': {
        logger.info(`${state ? 'ON' : 'OFF'}`, `${accessory.displayName} (${subtype})`);

        try {
          const sid = await fritzbox.getSid();

          let formData = {
            xhr: '1',
            led_brightness: '2',
            environment_light: '1',
            led_display: state ? '0' : '2',
            envLight: '1',
            dimValue: '2',
            ledDisplay: state ? '0' : '2',
            apply: '',
            sid: sid,
            page: 'led',
          };

          if (accessory.context.config.oldFW) {
            formData = {
              xhr: '1',
              led_display: state ? '0' : '2',
              apply: '',
              sid: sid,
              page: 'led',
            };
          }

          logger.debug(`SET CMD: ${JSON.stringify(formData)}`, `${accessory.displayName} (${subtype})`);
          await requestLUA(formData, await fritzbox.getWebOrigin(), '/data.lua');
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
      case 'lock': {
        logger.info(`${state ? 'ON' : 'OFF'}`, `${accessory.displayName} (${subtype})`);

        try {
          const sid = await fritzbox.getSid();

          let formData = {
            xhr: '1',
            keylock_enabled: state ? '1' : '0',
            sid: sid,
            menu_active_page: 'keyLo',
            apply: '',
            page: 'keyLo',
          };

          logger.debug(`SET CMD: ${JSON.stringify(formData)}`, `${accessory.displayName} (${subtype})`);
          await requestLUA(formData, await fritzbox.getWebOrigin(), '/data.lua');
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
      case 'broadband': {
        //no SET event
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
    const ExtrasHandler = require('../extras/extras.handler');

    try {
      const characteristics = {
        '0026e147-5d51-4f42-b157-6aca6050be8e': {
          name: 'WifiTwo',
          subtype: 'wifi_2ghz',
        },
        'a72aeeca-c6ce-45ce-b026-5d400aab5fc9': {
          name: 'WifiFive',
          subtype: 'wifi_5ghz',
        },
        'a87bbf2b-885c-4713-8169-22abdbf0b2a1': {
          name: 'WifiGuest',
          subtype: 'wifi_guest',
        },
        '991dd58c-7d8c-46b1-acd1-411d8f6902ac': {
          name: 'WifiWPS',
          subtype: 'wps',
        },
        '1718fc65-453b-403a-ab81-79a1c96ba195': {
          name: 'DECT',
          subtype: 'dect',
        },
        'd19ef9d5-3bc6-47ac-b6bb-7bdcf0df20b0': {
          name: 'AnsweringMachine',
          subtype: 'aw',
        },
        '658086c7-274c-4988-bd5e-3c720fa3054d': {
          name: 'Deflection',
          subtype: 'deflection',
        },
        'fd81f0dc-4324-457e-8164-289743873fb1': {
          name: 'DeviceLED',
          subtype: 'led',
        },
        '56af4239-46bc-4bae-b55b-dbc5be2d0897': {
          name: 'DeviceLock',
          subtype: 'lock',
        },
        'cab7d43e-422c-4452-bc9a-11c89454332b': {
          name: 'RingLock',
          subtype: 'ringlock',
          extra: true,
        },
        '37574b8e-2d7c-47ee-8b5e-6bfc42f195d9': {
          name: 'Download',
          subtype: 'broadband',
        },
        'c34f1eb0-92bb-44a8-b399-17f2599639f1': {
          name: 'DNSServer',
          subtype: 'dnsServer',
          extra: true,
        },
        'ef088934-4ec8-4174-b550-e8a8faaed88c': {
          name: 'FallbackInternet',
          subtype: 'fallbackInternet',
          extra: true,
        },
      };

      const accessories = this.accessories.filter(
        (accessory) =>
          accessory && accessory.context && accessory.context.config && accessory.context.config.type === 'router'
      );

      for (const accessory of accessories) {
        if (!this.polling.exclude.includes(accessory.displayName)) {
          await this.get(accessory);
        }

        for (const service of accessory.services) {
          if (service.subtype === 'dsl' || service.subtype === 'cable' || service.subtype === 'repeater') {
            for (const characteristic of service.characteristics) {
              const entry = characteristics[characteristic.UUID];

              if (entry && !this.polling.exclude.includes(entry.subtype)) {
                await (entry.extra ? ExtrasHandler : this).get(
                  accessory,
                  entry.subtype,
                  this.api.hap.Characteristic[entry.name]
                );
              }
            }
          }
        }
      }
    } catch (err) {
      logger.warn('An error occurred during polling router/characteristics!');
      logger.error(err);
    } finally {
      setTimeout(() => this.poll(), this.polling.timer * 1000);
    }
  }
}

const handler = new Handler();
module.exports = handler;
