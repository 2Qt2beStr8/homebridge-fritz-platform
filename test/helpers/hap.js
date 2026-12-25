'use strict';

// Small stand-in for HAP-NodeJS with only the parts the plugin uses. It behaves strictly:
// invalid values (undefined, NaN) are collected in `problems`, just like HAP-NodeJS would warn about them.

const { EventEmitter } = require('node:events');

exports.createApi = (storagePath) => {
  const problems = [];

  class Characteristic extends EventEmitter {
    constructor(displayName, UUID) {
      super();
      this.displayName = displayName;
      this.UUID = UUID;
      this.props = {};
      this.value = 0;
    }
    setProps(props) {
      Object.assign(this.props, props);
      return this;
    }
    getDefaultValue() {
      return 0;
    }
    onGet(handler) {
      this.getHandler = handler;
      return this;
    }
    onSet(handler) {
      this.setHandler = handler;
      return this;
    }
    updateValue(value) {
      if (value === undefined || value === null || Number.isNaN(value)) {
        problems.push(`${this.displayName}: invalid value ${value}`);
        return this;
      }
      const oldValue = this.value;
      this.value = value;
      if (oldValue !== value) this.emit('change', { oldValue, newValue: value });
      return this;
    }
    setValue(value) {
      this.updateValue(value);
      if (this.setHandler) this.setHandler(value);
      return this;
    }
  }

  class Service {
    constructor(displayName, UUID, subtype) {
      this.displayName = displayName;
      this.UUID = UUID;
      this.subtype = subtype;
      this.characteristics = [];
    }
    testCharacteristic(type) {
      return this.characteristics.some((c) => c.UUID === type.UUID);
    }
    addCharacteristic(type) {
      const characteristic = new type();
      this.characteristics.push(characteristic);
      return characteristic;
    }
    addOptionalCharacteristic() {}
    getCharacteristic(type) {
      if (!type) throw new Error('unknown characteristic requested');
      return this.characteristics.find((c) => c.UUID === type.UUID) || this.addCharacteristic(type);
    }
    setCharacteristic(type, value) {
      this.getCharacteristic(type).updateValue(value);
      return this;
    }
    removeCharacteristic(characteristic) {
      this.characteristics = this.characteristics.filter((c) => c !== characteristic);
    }
  }

  // Standard types are created on first use
  const withStandardTypes = (Base, make) =>
    new Proxy(Base, {
      get(target, key, receiver) {
        if (typeof key === 'string' && /^[A-Z]/.test(key) && key !== 'UUID' && !(key in target)) {
          target[key] = make(key);
        }
        return Reflect.get(target, key, receiver);
      },
    });

  const constants = {
    Active: { INACTIVE: 0, ACTIVE: 1 },
    CurrentHeaterCoolerState: { INACTIVE: 0, IDLE: 1, HEATING: 2, COOLING: 3 },
    ChargingState: { NOT_CHARGING: 0, CHARGING: 1, NOT_CHARGEABLE: 2 },
  };

  const hap = {
    Characteristic: withStandardTypes(Characteristic, (name) => {
      const type = class extends Characteristic {
        constructor() {
          super(name, `std-${name}`);
        }
      };
      type.UUID = `std-${name}`;
      return Object.assign(type, constants[name]);
    }),
    Service: withStandardTypes(Service, (name) => {
      const type = class extends Service {
        constructor(displayName, subtype) {
          super(displayName, `std-${name}`, subtype);
        }
      };
      type.UUID = `std-${name}`;
      return type;
    }),
    Formats: {},
    Perms: {},
    Units: {},
    AdaptiveLightingControllerMode: { AUTOMATIC: 1 },
    AdaptiveLightingController: class {
      isAdaptiveLightingActive() {
        return false;
      }
      disableAdaptiveLighting() {}
    },
    ColorUtils: { colorTemperatureToHueAndSaturation: () => ({ hue: 30, saturation: 50 }) },
  };

  class PlatformAccessory extends EventEmitter {
    constructor(displayName, UUID) {
      super();
      this.displayName = displayName;
      this.UUID = UUID;
      this.context = {};
      this.services = [new hap.Service.AccessoryInformation(displayName)];
    }
    // like HAP-NodeJS: only a name or a service class is accepted, not a service object
    getService(type) {
      return this.services.find((s) =>
        typeof type === 'string' ? s.displayName === type : typeof type === 'function' && s.UUID === type.UUID
      );
    }
    getServiceById(type, subtype) {
      return this.services.find((s) => s.UUID === type.UUID && s.subtype === subtype);
    }
    addService(type, displayName, subtype) {
      const service = typeof type === 'function' ? new type(displayName, subtype) : type;
      this.services.push(service);
      return service;
    }
    removeService(service) {
      this.services = this.services.filter((s) => s !== service);
    }
    configureController() {}
  }

  const api = new EventEmitter();
  api.hap = hap;
  api.user = { storagePath: () => storagePath };
  api.platformAccessory = PlatformAccessory;
  api.registered = [];
  api.registerPlatformAccessories = (plugin, platform, accessories) => api.registered.push(...accessories);
  api.unregisterPlatformAccessories = (plugin, platform, accessories) => {
    api.registered = api.registered.filter((a) => !accessories.includes(a));
  };

  return { api, problems };
};
