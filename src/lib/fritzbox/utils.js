'use strict';

// Value of a radiator controller -> °C, "on", "off" or null (unknown)
exports.convertTemp = (value) => {
  value = parseInt(value);
  if (isNaN(value)) return null;
  if (value == 254) return 'on';
  else if (value == 253) return 'off';
  else {
    return (value - 16) / 2 + 8;
  }
};
