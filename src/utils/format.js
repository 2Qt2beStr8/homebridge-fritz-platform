'use strict';

// "123,456,..." (bytes per second, newest first) -> "12.34 Mbit/s"
exports.formatRate = (list) => {
  const first = parseInt(String(list === undefined || list === null ? '' : list).split(',')[0]);
  return Number.isFinite(first) ? `${((first * 8) / 1000000).toFixed(2)} Mbit/s` : '-';
};

// seconds -> "3d 4h 5m"
exports.formatDuration = (seconds) => {
  const total = parseInt(seconds);

  if (!Number.isFinite(total) || total < 0) {
    return '-';
  }

  const days = Math.floor(total / 86400);
  const hours = Math.floor((total % 86400) / 3600);
  const minutes = Math.floor((total % 3600) / 60);

  return `${days ? days + 'd ' : ''}${hours}h ${minutes}m`;
};
