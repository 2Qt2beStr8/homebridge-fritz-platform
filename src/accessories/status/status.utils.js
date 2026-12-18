'use strict';

// Pure helper functions, kept free of dependencies so that they can be tested easily.

const WAN_SERVICES = [
  'urn:WANIPConnection-com:serviceId:WANIPConnection1',
  'urn:WANPPPConnection-com:serviceId:WANPPPConnection1',
];

// WAN GetInfo/GetStatusInfo answer -> true (online), false (offline) or null (unknown)
const parseInternetStatus = (info) => {
  if (!info || typeof info.NewConnectionStatus !== 'string') {
    return null;
  }

  return info.NewConnectionStatus === 'Connected';
};

// UserInterface GetInfo answer -> { available, version } or null (unknown)
const parseUpdateInfo = (info) => {
  if (!info || info.NewUpgradeAvailable === undefined || info.NewUpgradeAvailable === null) {
    return null;
  }

  const raw = String(info.NewUpgradeAvailable).toLowerCase();

  return {
    available: raw === '1' || raw === 'true',
    version: info['NewX_AVM-DE_Version'] ? String(info['NewX_AVM-DE_Version']) : '',
  };
};

// HomeKit ContactSensorState: 0 = contact detected (everything fine), 1 = not detected (alert)
const toContactState = (ok) => (ok ? 0 : 1);

module.exports = { WAN_SERVICES, parseInternetStatus, parseUpdateInfo, toContactState };
