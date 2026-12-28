'use strict';

const dgram = require('dgram');
const dns = require('dns');
const fs = require('fs');
const net = require('net');
const os = require('os');

const { cleanHost } = require('../utils/utils');
const { describe } = require('./box');

const SSDP_ADDRESS = '239.255.255.250';
const SSDP_PORT = 1900;
const SSDP_TARGETS = ['urn:dslforum-org:device:InternetGatewayDevice:1', 'upnp:rootdevice'];
const SSDP_TIME_MS = 3000;

const toNumber = (ip) => ip.split('.').reduce((sum, part) => sum * 256 + Number(part), 0);
const toAddress = (number) => [24, 16, 8, 0].map((bits) => Math.floor(number / 2 ** bits) % 256).join('.');

// Only addresses of the home network. "fritz.box" is a normal internet address if another router answers for it.
const isPrivate = (ip) => net.isIPv4(ip) && /^(10\.|192\.168\.|169\.254\.|172\.(1[6-9]|2\d|3[01])\.)/.test(ip);

const ownInterfaces = () =>
  Object.values(os.networkInterfaces())
    .flat()
    .filter((entry) => net.isIPv4(entry.address) && !entry.internal);

// First address of the own network, normally the router
const firstAddress = ({ address, netmask }) => {
  const size = 2 ** 32 - toNumber(netmask);
  return toAddress(Math.floor(toNumber(address) / size) * size + 1);
};

// Router of this computer (Linux only, elsewhere the other ways have to be enough)
const defaultGateways = () => {
  try {
    return fs
      .readFileSync('/proc/net/route', 'utf8')
      .split('\n')
      .map((line) => line.trim().split(/\s+/))
      .filter((fields) => fields[1] === '00000000' && /^[0-9A-F]{8}$/i.test(fields[2]))
      .map((fields) =>
        fields[2]
          .match(/../g)
          .reverse()
          .map((hex) => parseInt(hex, 16))
          .join('.')
      );
  } catch {
    return [];
  }
};

const resolveName = async (name) => {
  try {
    return (await dns.promises.lookup(name, { all: true, family: 4 })).map((entry) => entry.address);
  } catch {
    return [];
  }
};

// Asks the whole network who is there and returns the addresses of everything that calls itself FRITZ or AVM
const searchNetwork = (address) =>
  new Promise((resolve) => {
    const found = new Set();
    const socket = dgram.createSocket({ type: 'udp4', reuseAddr: true });
    let timers = [];

    const finish = () => {
      timers.forEach(clearTimeout);
      timers = [];
      socket.removeAllListeners('message');
      try {
        socket.close();
      } catch {
        // was never open
      }
      resolve([...found]);
    };

    const ask = () =>
      SSDP_TARGETS.forEach((target) => {
        const message = [
          'M-SEARCH * HTTP/1.1',
          `HOST: ${SSDP_ADDRESS}:${SSDP_PORT}`,
          'MAN: "ssdp:discover"',
          'MX: 2',
          `ST: ${target}`,
          '',
          '',
        ].join('\r\n');
        socket.send(message, SSDP_PORT, SSDP_ADDRESS, () => {});
      });

    socket.on('error', finish);
    socket.on('message', (message, sender) => {
      if (/fritz|avm/i.test(message.toString())) {
        found.add(sender.address);
      }
    });

    socket.bind({ address, port: 0 }, () => {
      try {
        socket.setMulticastInterface(address);
      } catch {
        // the system chooses the way
      }

      timers.push(setTimeout(ask, 700), setTimeout(finish, SSDP_TIME_MS));
      ask();
    });
  });

const findAddresses = async () => {
  const interfaces = ownInterfaces();
  const [answers, names] = await Promise.all([
    Promise.all(interfaces.map((entry) => searchNetwork(entry.address))),
    Promise.all(['fritz.box', 'fritz.repeater'].map(resolveName)),
  ]);

  return [
    ...defaultGateways(),
    ...interfaces.map(firstAddress),
    ...answers.flat(),
    ...names.flat(),
    '192.168.178.1',
  ].filter(isPrivate);
};

/**
 * Searches FRITZ!Boxes and FRITZ!Repeaters in the home network. "configured" are the devices from the settings.
 * They are always part of the result, even if they do not answer at the moment.
 */
exports.search = async (configured = [], find = findAddresses) => {
  const known = await Promise.all(
    configured.map(async (device) => {
      const host = cleanHost(device.host);
      const box = await describe(host, device.port).catch(() => null);
      const entry = box || { host, port: device.port, name: device.name, model: '', version: '', offline: true };
      return { ...entry, configured: { index: device.index, name: device.name, master: device.master } };
    })
  );

  const addresses = [...new Set(await find())].filter((address) => !known.some((box) => box.host === address));
  const others = await Promise.all(addresses.map((address) => describe(address).catch(() => null)));
  const result = [...known];

  // the same box can have several addresses
  others.filter(Boolean).forEach((box) => {
    if (!result.some((entry) => entry.host === box.host || (box.id && entry.id === box.id))) {
      result.push(box);
    }
  });

  return result;
};

exports.isPrivate = isPrivate;
exports.firstAddress = firstAddress;
