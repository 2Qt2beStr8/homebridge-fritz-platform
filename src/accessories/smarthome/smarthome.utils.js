'use strict';

exports.colortemp2api = (param) => {
  if (param > 6200) return 6500;
  else if (param > 5600) return 5900;
  else if (param > 5000) return 5300;
  else if (param > 4500) return 4700;
  else if (param > 4000) return 4200;
  else if (param > 3600) return 3800;
  else if (param > 3200) return 3400;
  else if (param > 2850) return 3000;
  else return 2700;
};

// The color temperature a lamp really shows for a HomeKit value (both in mired)
exports.nearestMired = (mired) => Math.round(1000000 / exports.colortemp2api(Math.round(1000000 / mired)));

// Read head of an electricity meter: the FRITZ!Box lists the head itself (battery) and one device per direction,
// "<AIN>-1" for consumption and "<AIN>-2" for feed-in. Both report the same power, negative means feed-in.
exports.readMeter = (devices, ain) => {
  const base = String(ain).replace(/-\d+$/, '');
  const find = (id) => devices.find((device) => device.ain === id);
  const own = find(ain);
  const meter = own && own.powermeter ? own : find(`${base}-1`);

  if (!meter || !meter.powermeter) {
    return null;
  }

  const direction = meter.ain.endsWith('-2') ? -1 : 1;

  return {
    online: meter.online,
    power: meter.powermeter.power === null ? null : Math.max(0, direction * meter.powermeter.power), // W
    energy: meter.powermeter.energy, // kWh
    battery: meter.battery || (find(base) || {}).battery || false,
  };
};

exports.getValidColor = (hue, sat) => {
  sat = Math.round(sat * 2.55);

  let hues = [35, 52, 92, 120, 160, 195, 212, 225, 266, 296, 335, 358];
  let sats = [
    [72, 140, 214],
    [51, 102, 153],
    [38, 79, 123],
    [38, 82, 160],
    [41, 84, 145],
    [59, 118, 179],
    [56, 110, 169],
    [67, 135, 204],
    [54, 110, 169],
    [46, 92, 140],
    [51, 107, 180],
    [54, 112, 180],
  ];

  let validHue = hues.reduce((prev, curr) => (Math.abs(curr - hue) < Math.abs(prev - hue) ? curr : prev));
  let indexHue = hues.indexOf(validHue);
  let satsByIndex = sats[indexHue];
  let validSaturation = satsByIndex.reduce((prev, curr) => (Math.abs(curr - sat) < Math.abs(prev - sat) ? curr : prev));

  return { hue: validHue, sat: validSaturation };
};
