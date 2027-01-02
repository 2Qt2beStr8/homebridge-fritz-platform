'use strict';

const debug = require('debug')('fritzbox:device');
const { URL } = require('url');

const logger = require('../../utils/logger');
const { httpRequest } = require('./http');
const { requestXml, hideSecrets } = require('./request');
const Service = require('./service');
const { convertTemp } = require('./utils');

const TR064_DESC_URL = '/tr64desc.xml';

// Waiting time after a failed switch to HTTPS
const SSL_RETRY_MS = 10 * 60 * 1000;
const WEB_CHECK_TIMEOUT_MS = 10 * 1000;

const isServiceList = (service) => Array.isArray(service);
// xml2js returns nothing for no entry, an object for one entry and an array for more
const toArray = (value) => (value === undefined ? [] : Array.isArray(value) ? value : [value]);
// "1" -> 1, everything else (also empty = unknown) -> 0
const flag = (value) => (parseInt(value) > 0 ? 1 : 0);
// Like "flag", but empty = unknown -> null. A smoke sensor must not say "no smoke" if the box does not know it.
const alarm = (value) => (isNaN(parseInt(value)) ? null : flag(value));
// "215" -> 21.5 (divided by 10). An empty value means "unknown" and must not become 0 (0 °C could start an automation)
const number = (value, divisor = 1) => (isNaN(parseInt(value)) ? null : parseInt(value) / divisor);
const isDeviceList = (device) => Array.isArray(device);

const DEFAULTS = {
  host: 'fritz.box',
  port: 49000,
  username: undefined,
  password: undefined,
  tr064: true,
  ssl: true,
};

class Fritzbox {
  constructor(options) {
    this.services = new Map();

    this.options = {
      ...DEFAULTS,
      ...options,
    };

    debug('Options set', hideSecrets(this.options));

    this.url = new URL(`http://${this.options.host}:${this.options.port}`);

    debug('Using url', this.url.toString());

    this.initialized = false;
    this.upgradingSsl = false;
    this.nextSslUpgrade = 0;

    this.webHttps = false;
    this.webCheck = null;
    this.nextWebCheck = 0;
  }

  // Homebridge writes the context of an accessory to its cache. The connection (with the login) must not end up there.
  toJSON() {
    return undefined;
  }

  async initialize() {
    if (!this.initialized) {
      if (this.options.tr064) {
        await this.parseDesc(TR064_DESC_URL);
      }

      this.initialized = true;
    }

    // "upgradingSsl": the upgrade itself sends a command and gets here again
    if (this.options.ssl && this.url.protocol !== 'https:' && !this.upgradingSsl && Date.now() >= this.nextSslUpgrade) {
      this.upgradingSsl = true;

      try {
        await this.upgradeSsl();
      } catch (err) {
        // go on with HTTP and try again later
        if (!this.nextSslUpgrade) {
          logger.warn(`Can not switch to HTTPS, using HTTP for now: ${err.message}`, this.options.name);
        }

        this.nextSslUpgrade = Date.now() + SSL_RETRY_MS;
      } finally {
        this.upgradingSsl = false;
      }
    }
  }

  /**
   * Address of the web interface, for the smart home (AHA) and data.lua requests: HTTPS if SSL is enabled. Some boxes do
   * not answer there, for example with another HTTPS port. HTTP is used for them, like for TR-064.
   */
  async getWebOrigin() {
    const { hostname } = this.url;

    if (this.options.ssl && !this.webHttps && Date.now() >= this.nextWebCheck) {
      this.webCheck = this.webCheck || this.checkWebHttps(hostname).finally(() => (this.webCheck = null));
      await this.webCheck;
    }

    return `${this.options.ssl && Date.now() >= this.nextWebCheck ? 'https' : 'http'}://${hostname}`;
  }

  async checkWebHttps(hostname) {
    const ask = (protocol) =>
      httpRequest(`${protocol}://${hostname}/login_sid.lua?version=2`, {
        https: { rejectUnauthorized: false },
        retries: 0,
        timeout: WEB_CHECK_TIMEOUT_MS,
      });

    try {
      await ask('https');
      this.webHttps = true;
    } catch (err) {
      // If HTTP does not answer either, the box is not reachable at all. This is no reason to give up the encryption.
      const reachable = await ask('http').then(
        () => true,
        () => false
      );
      if (!reachable) return;

      if (!this.nextWebCheck) {
        logger.warn(
          `The web interface does not answer with HTTPS, using HTTP for smart home devices for now: ${err.message}`,
          this.options.name
        );
      }
      this.nextWebCheck = Date.now() + SSL_RETRY_MS;
    }
  }

  getServices(device) {
    const serviceList = device.serviceList;
    delete device.serviceList;

    const deviceList = device.deviceList;
    delete device.deviceList;

    if (!isServiceList(serviceList.service)) {
      serviceList.service = [serviceList.service];
    }

    serviceList.service.forEach((service) =>
      this.services.set(service.serviceId, new Service(service, this.url, this.options))
    );

    if (deviceList) {
      if (!isDeviceList(deviceList.device)) {
        deviceList.device = [deviceList.device];
      }

      deviceList.device.forEach((dev) => {
        this.getServices(dev);
      });
    }
  }

  async parseDesc(url) {
    const uri = this.url.origin + url;
    const result = await requestXml(uri, {
      https: {
        rejectUnauthorized: false,
      },
    });

    this.getServices(result.root.device);

    return;
  }

  async exec(serviceId, actionName, pars) {
    await this.initialize();

    let service = this.services.get(serviceId);

    /*
     * If device only supports Wifi 2.4ghz and Wifi guest
     * - WLANConfiguration1 = Wifi 2.4ghz
     * - WLANConfiguration2 = Wifi Guest
     *
     * If device supports Wifi 2.4ghz, Wifi 5ghz and Wifi guest
     * - WLANConfiguration1 = Wifi 2.4ghz
     * - WLANConfiguration2 = Wifi 5ghz
     * - WLANConfiguration3 = Wifi Guest
     *
     * If device supports Wifi 2.4ghz, 2x Wifi 5ghz and Wifi guest etc
     * - WLANConfiguration1 = Wifi 2.4ghz
     * - WLANConfiguration2 = Wifi 5ghz
     * - WLANConfiguration3 = Wifi 5ghz
     * - WLANConfiguration4 = Wifi Guest
     */

    if (!service && serviceId.split('serviceId:')[1] === 'WLANConfiguration3') {
      serviceId = 'urn:WLANConfiguration-com:serviceId:WLANConfiguration2';
      service = this.services.get(serviceId);
    }

    if (!service) {
      debug('Available services', this.services.keys());
      throw new Error(`service with id ${serviceId} not known`);
    }
    return service.execAction(actionName, pars);
  }

  async getSecurityPort() {
    const result = await this.exec('urn:DeviceInfo-com:serviceId:DeviceInfo1', 'GetSecurityPort');
    debug('Response', result);

    return result.NewSecurityPort;
  }

  async upgradeSsl() {
    debug(`Current protocol is ${this.url.protocol}`);

    const port = parseInt(await this.getSecurityPort());

    if (!(port > 0)) {
      throw new Error('the FRITZ!Box did not return a port');
    }

    this.url.protocol = 'https:';
    this.url.port = port;

    return;
  }

  // Session id for the smart home interface and the web interface of the FRITZ!Box
  async getSid() {
    const response = await this.exec('urn:DeviceConfig-com:serviceId:DeviceConfig1', 'X_AVM-DE_CreateUrlSID');
    const sid = String(response['NewX_AVM-DE_UrlSID']).split('sid=')[1];

    if (!sid) {
      throw new Error('The FRITZ!Box did not return a session id. Check the rights of the FRITZ!Box user.');
    }

    return sid;
  }

  async getAllHostsV2() {
    await this.initialize();

    const response = await this.exec('urn:LanDeviceHosts-com:serviceId:Hosts1', 'X_AVM-DE_GetHostListPath');
    const uri = `${this.url.protocol}//${this.url.hostname}:${this.url.port}${response['NewX_AVM-DE_HostListPath']}`;
    const hosts = await requestXml(uri, { https: { rejectUnauthorized: false } });

    if (!hosts || hosts.List === undefined) {
      throw new Error('The FRITZ!Box did not return a list of network devices.');
    }

    return toArray(hosts.List.Item).map((entry) => ({
      mac: entry.MACAddress,
      ip: entry.IPAddress,
      active: entry.Active === '1',
      name: entry.HostName,
      interface: entry.InterfaceType,
    }));
  }

  // One of the lists of the smart home interface (AHA)
  async getSmarthomeList(switchcmd) {
    await this.initialize();

    const sid = await this.getSid();
    const origin = await this.getWebOrigin();
    const uri = `${origin}/webservices/homeautoswitch.lua?switchcmd=${switchcmd}&sid=${sid}`;

    return requestXml(uri, { https: { rejectUnauthorized: false } });
  }

  // Templates and scenarios. The FRITZ!Box creates templates for its own scenarios, these are hidden there, too.
  async getTemplates() {
    const list = await this.getSmarthomeList('gettemplatelistinfos');

    if (!list || list.templatelist === undefined) {
      throw new Error('The FRITZ!Box did not return a list of templates.');
    }

    const isHidden = ({ $, applymask }) =>
      $.autocreate === '1' && !(applymask && applymask.sub_templates !== undefined);

    return toArray(list.templatelist.template)
      .filter((template) => template.$ && template.$.identifier && !isHidden(template))
      .map((template) => ({ identifier: template.$.identifier, name: String(template.name || '') }));
  }

  // Routines, since FRITZ!OS 7.39
  async getRoutines() {
    const list = await this.getSmarthomeList('gettriggerlistinfos');

    if (!list || list.triggerlist === undefined) {
      throw new Error('The FRITZ!Box did not return a list of routines.');
    }

    return toArray(list.triggerlist.trigger)
      .filter((routine) => routine.$ && routine.$.identifier)
      .map((routine) => ({
        identifier: routine.$.identifier,
        name: String(routine.name || ''),
        active: routine.$.active === '1',
      }));
  }

  async getSmarthomeDevices() {
    const devices = await this.getSmarthomeList('getdevicelistinfos');

    if (!devices || devices.devicelist === undefined) {
      throw new Error('The FRITZ!Box did not return a list of smart home devices.');
    }

    const isUsable = (device) => device['$'] && device['$'].identifier && device['$'].functionbitmask !== '1';
    const deviceList = toArray(devices.devicelist.device).filter(isUsable);
    const groupList = toArray(devices.devicelist.group).filter(isUsable);

    const formattedDeviceList = deviceList.map((device) => {
      const formattedDevice = {
        name: String(device.name || ''),
        id: device['$'].id,
        ain: device['$'].identifier.replace(/\s/g, ''),
        online: parseInt(device.present),
        bitmask: device['$'].functionbitmask,
        busy: parseInt(device.txbusy),
        battery: false,
        alert: false,
        temperature: false,
        humidity: false,
        powermeter: false,
        switch: false,
        button: false,
        blind: false,
        thermostat: false,
        light: false,
        unit: device.etsiunitinfo ? parseInt(device.etsiunitinfo.unittype) || null : null,
      };

      if (device.battery) {
        formattedDevice.battery = {
          value: parseInt(device.battery) || 0,
          low: flag(device.batterylow),
        };
      }

      if (device.alert) {
        formattedDevice.alert = {
          state: alarm(device.alert.state),
        };
      }

      if (device.temperature) {
        formattedDevice.temperature = {
          value: number(device.temperature.celsius, 10),
          offset: parseInt(device.temperature.offset) || 0,
        };
      }

      if (device.humidity) {
        formattedDevice.humidity = {
          value: number(device.humidity.rel_humidity),
        };
      }

      if (device.powermeter) {
        formattedDevice.powermeter = {
          voltage: number(device.powermeter.voltage, 1000), // >> voltage   = 0.001V = 1V
          power: number(device.powermeter.power, 1000), // >> power     = 0.001W = 1W
          energy: number(device.powermeter.energy, 1000), // >> energy    = 1.00Wh = 0.001 kWh
        };
      }

      if (device.switch) {
        formattedDevice.switch = {
          state: flag(device.switch.state),
        };
      }

      if (device.button) {
        if (Array.isArray(device.button)) {
          if (device.button.length > 2) {
            // more than 1 button, only with short support

            formattedDevice.button = {
              top_right: device.button[0],
              bottom_right: device.button[1],
              bottom_left: device.button[2],
              top_left: device.button[3],
            };
          } else {
            // 1 button with short/long support

            formattedDevice.button = {
              short: device.button[0],
              long: device.button[1],
            };
          }
        } else {
          // 1 button, only with short support

          formattedDevice.button = {
            short: {
              ...device.button,
            },
          };
        }
      }

      if (device.etsiunitinfo && parseInt(device.etsiunitinfo.unittype) === 281) {
        formattedDevice.blind = {
          position: false,
        };

        if (device.levelcontrol) {
          formattedDevice.blind.position = {
            level: parseInt(device.levelcontrol.level), // 0 - 255
            levelpercentage: parseInt(device.levelcontrol.levelpercentage), // 0 - 100
          };
        }
      }

      if (device.hkr) {
        formattedDevice.thermostat = {
          current: convertTemp(device.hkr.tist),
          target: convertTemp(device.hkr.tsoll),
          windowOpen: flag(device.hkr.windowopenactiv),
          boost: device.hkr.boostactive === undefined ? null : flag(device.hkr.boostactive), // since FRITZ!OS 7.20
          error: parseInt(device.hkr.errorcode) || 0,
        };
      }

      if (device.simpleonoff && !device.switch) {
        formattedDevice.light = {
          state: flag(device.simpleonoff.state),
          brightness: false,
          color: false,
        };

        if (device.levelcontrol) {
          formattedDevice.light.brightness = {
            level: parseInt(device.levelcontrol.level), // 0 - 255
            levelpercentage: parseInt(device.levelcontrol.levelpercentage), // 0 - 100
          };
        }

        if (device.colorcontrol) {
          formattedDevice.light.color = {
            supported_modes: parseInt((device.colorcontrol['$'] || {}).supported_modes),
            current_mode: parseInt((device.colorcontrol['$'] || {}).current_mode),
            hue: parseInt(device.colorcontrol.hue), // 0 - 359
            saturation: parseInt(device.colorcontrol.saturation), // 0 - 100 (if current_mode === 1)
            temperature: parseInt(device.colorcontrol.temperature), // 2700 - 6500 Kelvin
          };
        }
      }

      return formattedDevice;
    });

    const formattedGroupList = groupList.map((device) => {
      const formattedGroup = {
        name: String(device.name || ''),
        id: device['$'].id,
        ain: device['$'].identifier.replace(/\s/g, ''),
        online: parseInt(device.present),
        bitmask: device['$'].functionbitmask,
        busy: parseInt(device.txbusy),
        associated: false,
        battery: false,
        alert: false,
        temperature: false,
        humidity: false,
        powermeter: false,
        switch: false,
        button: false,
        blind: false,
        thermostat: false,
        light: false,
      };

      //TODO: Rewrite in a later version
      if (device.groupinfo && device.groupinfo.members) {
        if (device.groupinfo.members.includes(',')) {
          formattedGroup.associated = device.groupinfo.members.split(',');
        } else {
          formattedGroup.associated = [device.groupinfo.members];
        }

        const types = [];

        formattedGroup.associated = formattedGroup.associated
          .map((id) => {
            const foundDevice = formattedDeviceList.filter((device) => {
              if (device.id === id) {
                if (device.light && !types.includes('light')) {
                  types.push('light');
                }

                if (device.switch && !types.includes('switch')) {
                  types.push('switch');
                }

                if (device.thermostat && !types.includes('thermostat')) {
                  types.push('thermostat');
                }
                return device;
              }
            });

            if (foundDevice) {
              return foundDevice[0];
            }
          })
          .filter((device) => device);

        if (types.length) {
          if (types.includes('thermostat')) {
            let batteryValues = formattedGroup.associated
              .map((device) => {
                if (device.battery) {
                  return device.battery.value;
                }
              })
              .filter((device) => !isNaN(device));

            let batteryLows = formattedGroup.associated
              .map((device) => {
                if (device.battery) {
                  return device.battery.low;
                }
              })
              .filter((device) => !isNaN(device));

            if (batteryValues.length) {
              formattedGroup.battery = {
                value: Math.round(batteryValues.reduce((p, c) => p + c, 0) / batteryValues.length),
                low: batteryLows.includes(1) ? 1 : 0, // one weak battery is enough
              };
            }
          }

          if (types.includes('switch') || types.includes('thermostat')) {
            let temps = formattedGroup.associated
              .map((device) => {
                if (device.temperature) {
                  return device.temperature.value;
                }
              })
              .filter((value) => typeof value === 'number');

            let offs = formattedGroup.associated
              .map((device) => {
                if (device.temperature) {
                  return device.temperature.offset;
                }
              })
              .filter((device) => !isNaN(device));

            let humids = formattedGroup.associated
              .map((device) => {
                if (device.humidity) {
                  return device.humidity.value;
                }
              })
              .filter((value) => typeof value === 'number');

            if (temps.length && offs.length) {
              formattedGroup.temperature = {
                value: Math.round((temps.reduce((p, c) => p + c, 0) / temps.length) * 10) / 10,
                offset: offs.reduce((p, c) => p + c, 0) / offs.length,
              };
            }

            if (humids.length) {
              formattedGroup.humidity = {
                value: Math.round(humids.reduce((p, c) => p + c, 0) / humids.length),
              };
            }
          }

          //light: on as long as one lamp of the group is on

          if (types.includes('light')) {
            formattedGroup.light = {
              state: formattedGroup.associated.some((device) => device.light && device.light.state) ? 1 : 0,
              brightness: false,
              color: false,
            };
          }

          //brightness

          let levels = formattedGroup.associated
            .map((device) => {
              if (device.light && device.light.brightness) {
                return device.light.brightness.level;
              }
            })
            .filter((device) => !isNaN(device));

          let levelpercentages = formattedGroup.associated
            .map((device) => {
              if (device.light && device.light.brightness) {
                return device.light.brightness.levelpercentage;
              }
            })
            .filter((device) => !isNaN(device));

          if (levels.length && levelpercentages.length) {
            formattedGroup.light.brightness = {
              level: Math.round(levels.reduce((p, c) => p + c, 0) / levels.length),
              levelpercentage: Math.round(levelpercentages.reduce((p, c) => p + c, 0) / levelpercentages.length),
            };
          }

          //color

          let hues = formattedGroup.associated
            .map((device) => {
              if (device.light && device.light.color) {
                return device.light.color.hue;
              }
            })
            .filter((device) => !isNaN(device));

          let sats = formattedGroup.associated
            .map((device) => {
              if (device.light && device.light.color) {
                return device.light.color.saturation;
              }
            })
            .filter((device) => !isNaN(device));

          let cTemps = formattedGroup.associated
            .map((device) => {
              if (device.light && device.light.color) {
                return device.light.color.temperature;
              }
            })
            .filter((device) => !isNaN(device));

          if (hues.length && sats.length) {
            formattedGroup.light.color = {
              hue: hues.reduce((p, c) => p + c, 0) / hues.length,
              saturation: sats.reduce((p, c) => p + c, 0) / sats.length,
              temperature: null,
            };
          } else if (cTemps.length) {
            formattedGroup.light.color = {
              hue: null,
              saturation: null,
              temperature: cTemps.reduce((p, c) => p + c, 0) / cTemps.length,
            };
          }
        }
      }

      if (device.battery) {
        formattedGroup.battery = {
          value: parseInt(device.battery) || 0,
          low: flag(device.batterylow),
        };
      }

      if (device.alert) {
        formattedGroup.alert = {
          state: alarm(device.alert.state),
        };
      }

      if (device.temperature) {
        formattedGroup.temperature = {
          value: number(device.temperature.celsius, 10),
          offset: parseInt(device.temperature.offset) || 0,
        };
      }

      if (device.humidity) {
        formattedGroup.humidity = {
          value: number(device.humidity.rel_humidity),
        };
      }

      if (device.powermeter) {
        formattedGroup.powermeter = {
          voltage: number(device.powermeter.voltage, 1000), // >> voltage   = 0.001V = 1V
          power: number(device.powermeter.power, 1000), // >> power     = 0.001W = 1W
          energy: number(device.powermeter.energy, 1000), // >> energy    = 1.00Wh = 0.001 kWh
        };
      }

      if (device.switch) {
        formattedGroup.switch = {
          state: flag(device.switch.state),
        };
      }

      if (device.button) {
        if (Array.isArray(device.button)) {
          if (device.button.length > 2) {
            // more than 1 button, only with short support

            formattedGroup.button = {
              top_right: device.button[0],
              bottom_right: device.button[1],
              bottom_left: device.button[2],
              top_left: device.button[3],
            };
          } else {
            // 1 button with short/long support

            formattedGroup.button = {
              short: device.button[0],
              long: device.button[1],
            };
          }
        } else {
          // 1 button, only with short support

          formattedGroup.button = {
            short: {
              ...device.button,
            },
          };
        }
      }

      if (device.etsiunitinfo && parseInt(device.etsiunitinfo.unittype) === 281) {
        formattedGroup.blind = {
          position: false,
        };

        if (device.levelcontrol) {
          formattedGroup.blind.position = {
            level: parseInt(device.levelcontrol.level), // 0 - 255
            levelpercentage: parseInt(device.levelcontrol.levelpercentage), // 0 - 100
          };
        }
      }

      if (device.hkr) {
        formattedGroup.thermostat = {
          current: convertTemp(device.hkr.tist),
          target: convertTemp(device.hkr.tsoll),
          windowOpen: flag(device.hkr.windowopenactiv),
        };

        if (formattedGroup.associated) {
          //If multiple HKR devices are in a group, we need to find the average current temperature

          const associatedDevices = formattedDeviceList.filter((hkrDevice) =>
            formattedGroup.associated.find((associatedDevice) => associatedDevice.id === hkrDevice.id)
          );

          const currentTemps = associatedDevices
            .map((associatedDevice) => parseFloat(associatedDevice.thermostat.current))
            .filter((temp) => !isNaN(temp));

          const sum = currentTemps.reduce((a, b) => a + b, 0);
          const avg = currentTemps.length ? sum / currentTemps.length : null;

          formattedGroup.thermostat.current = avg;
        }
      }

      if (device.simpleonoff && !device.switch) {
        // without own values the ones of the members are kept
        formattedGroup.light = {
          brightness: false,
          color: false,
          ...formattedGroup.light,
          state: flag(device.simpleonoff.state),
        };

        if (device.levelcontrol) {
          formattedGroup.light.brightness = {
            level: parseInt(device.levelcontrol.level), // 0 - 255
            levelpercentage: parseInt(device.levelcontrol.levelpercentage), // 0 - 100
          };
        }

        if (device.colorcontrol) {
          formattedGroup.light.color = {
            supported_modes: parseInt((device.colorcontrol['$'] || {}).supported_modes),
            current_mode: parseInt((device.colorcontrol['$'] || {}).current_mode),
            hue: parseInt(device.colorcontrol.hue), // 0 - 359
            saturation: parseInt(device.colorcontrol.saturation), // 0 - 100 (if current_mode === 1)
            temperature: parseInt(device.colorcontrol.temperature), // 2700 - 6500 Kelvin
          };
        }
      }

      return formattedGroup;
    });

    return {
      devices: formattedDeviceList,
      groups: formattedGroupList,
    };
  }
}

module.exports = Fritzbox;
