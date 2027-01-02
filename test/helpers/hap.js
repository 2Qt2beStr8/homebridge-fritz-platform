'use strict';

// Small stand-in for HAP-NodeJS with only the parts the plugin uses. It behaves strictly:
// invalid values (undefined, NaN, wrong type, out of range) are collected in `problems`,
// just like HAP-NodeJS would warn about them.

const { EventEmitter } = require('node:events');

const Formats = { BOOL: 'bool', STRING: 'string', FLOAT: 'float', INT: 'int', DATA: 'data' };
['UINT8', 'UINT16', 'UINT32', 'UINT64'].forEach((name) => (Formats[name] = name.toLowerCase()));

// The standard characteristics the plugin writes to: format, smallest and largest value
const STANDARD = {
  On: [Formats.BOOL],
  OutletInUse: [Formats.BOOL],
  MotionDetected: [Formats.BOOL],
  OccupancyDetected: [Formats.UINT8, 0, 1],
  ContactSensorState: [Formats.UINT8, 0, 1],
  SmokeDetected: [Formats.UINT8, 0, 1],
  BatteryLevel: [Formats.UINT8, 0, 100],
  StatusLowBattery: [Formats.UINT8, 0, 1],
  ChargingState: [Formats.UINT8, 0, 2],
  CurrentTemperature: [Formats.FLOAT, -270, 100],
  CurrentRelativeHumidity: [Formats.FLOAT, 0, 100],
  CurrentAmbientLightLevel: [Formats.FLOAT, 0.0001, 100000],
  Brightness: [Formats.INT, 0, 100],
  Hue: [Formats.FLOAT, 0, 360],
  Saturation: [Formats.FLOAT, 0, 100],
  ColorTemperature: [Formats.INT, 140, 500],
  CurrentPosition: [Formats.UINT8, 0, 100],
  TargetPosition: [Formats.UINT8, 0, 100],
  PositionState: [Formats.UINT8, 0, 2],
  Active: [Formats.UINT8, 0, 1],
  CurrentHeaterCoolerState: [Formats.UINT8, 0, 3],
  TargetHeaterCoolerState: [Formats.UINT8, 0, 2],
  HeatingThresholdTemperature: [Formats.FLOAT, 0, 25],
  CoolingThresholdTemperature: [Formats.FLOAT, 10, 35],
  ServiceLabelIndex: [Formats.UINT8, 1, 255],
  ProgrammableSwitchEvent: [Formats.UINT8, 0, 2],
  Manufacturer: [Formats.STRING],
  Model: [Formats.STRING],
  SerialNumber: [Formats.STRING],
  FirmwareRevision: [Formats.STRING],
};

const complaint = (value, { format, minValue, maxValue, validValues }) => {
  if (value === undefined || value === null || Number.isNaN(value)) return `invalid value ${value}`;
  if (format === undefined) return 'the test helper does not know this characteristic';
  if (format === Formats.BOOL) {
    return typeof value === 'boolean' || value === 0 || value === 1 ? null : `${JSON.stringify(value)} is no boolean`;
  }
  if (format === Formats.STRING || format === Formats.DATA) {
    if (typeof value !== 'string') return `${JSON.stringify(value)} is no string`;
    return format === Formats.STRING && value.length > 64 ? 'text is too long' : null;
  }
  const number = typeof value === 'boolean' ? Number(value) : value;
  if (typeof number !== 'number' || !Number.isFinite(number)) return `${JSON.stringify(value)} is no number`;
  if (format !== Formats.FLOAT && !Number.isInteger(number)) return `${number} is no integer`;
  if (number < minValue || number > maxValue) return `${number} is out of range (${minValue} - ${maxValue})`;
  if (validValues && !validValues.includes(number)) return `${number} is not allowed`;
  return null;
};

exports.createApi = (storagePath) => {
  const problems = [];

  class Characteristic extends EventEmitter {
    constructor(displayName, UUID) {
      super();
      this.displayName = displayName;
      this.UUID = UUID;
      this.props = {};

      const [format, minValue, maxValue] = STANDARD[displayName] || [];
      if (format) Object.assign(this.props, { format, minValue, maxValue });
      this.value = this.getDefaultValue();
    }
    setProps(props) {
      Object.assign(this.props, props);
      return this;
    }
    getDefaultValue() {
      if (this.props.format === Formats.BOOL) return false;
      if (this.props.format === Formats.STRING) return '';
      return this.props.minValue > 0 ? this.props.minValue : 0;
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
      const problem = complaint(value, this.props);
      if (problem) {
        problems.push(`${this.displayName}: ${problem}`);
        return this;
      }
      const { format } = this.props;
      if (format === Formats.BOOL) value = Boolean(value);
      else if (typeof value === 'boolean') value = Number(value);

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

  class HapStatusError extends Error {
    constructor(status) {
      super(`HAP Status Error: ${status}`);
      this.hapStatus = status;
    }
  }

  const hap = {
    HapStatusError,
    HAPStatus: { SERVICE_COMMUNICATION_FAILURE: -70402 },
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
    Formats,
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
  api.updatePlatformAccessories = () => {};
  api.registerPlatformAccessories = (plugin, platform, accessories) => api.registered.push(...accessories);
  api.unregisterPlatformAccessories = (plugin, platform, accessories) => {
    api.registered = api.registered.filter((a) => !accessories.includes(a));
  };

  return { api, problems };
};
