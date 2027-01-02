'use strict';

const Config = (smarthomeConfig) => {
  const validTypes = [
    'switch',
    'contact',
    'thermostat',
    'lightbulb',
    'temperature',
    'window',
    'blind',
    'button',
    'smoke',
    'meter',
  ];
  const validTypesGroup = ['switch', 'lightbulb', 'thermostat', 'switch-lightbulb'];
  const validButtons = [1, 4];

  return {
    active: smarthomeConfig.active || false,
    name: smarthomeConfig.name,
    type: 'smarthome',
    subtype: `smarthome-${smarthomeConfig.group ? smarthomeConfig.accTypeGroup : smarthomeConfig.accType}`,
    group: smarthomeConfig.group || false,
    ain: smarthomeConfig.ain ? String(smarthomeConfig.ain).replace(/\s/g, '') : false,
    accType: validTypes.find((el) => el === smarthomeConfig.accType) || false,
    accTypeGroup: validTypesGroup.find((el) => el === smarthomeConfig.accTypeGroup) || false,
    readOnly: smarthomeConfig.readOnly || false,
    energy: smarthomeConfig.energy || false,
    startValue: parseInt(smarthomeConfig.startValue) > 0 ? parseInt(smarthomeConfig.startValue) : false,
    temperature: smarthomeConfig.temperature || false,
    externTemperatureSensor: smarthomeConfig.externTemperatureSensor || false,
    humidity: smarthomeConfig.humidity || false,
    window: smarthomeConfig.window || false,
    openWindow: smarthomeConfig.openWindow || false,
    boost: smarthomeConfig.boost || false,
    boostMinutes: parseInt(smarthomeConfig.boostMinutes) > 0 ? parseInt(smarthomeConfig.boostMinutes) : 10,
    brightness: smarthomeConfig.brightness || smarthomeConfig.color || false, // a color lamp always has both
    color: smarthomeConfig.color || false,
    battery: smarthomeConfig.battery || false,
    buttons: validButtons.find((el) => el === smarthomeConfig.buttons) || false,
    longPress: smarthomeConfig.longPress || false,
  };
};

module.exports = Config;
