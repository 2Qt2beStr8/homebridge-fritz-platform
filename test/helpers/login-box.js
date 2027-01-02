'use strict';

// Small fake FRITZ!Box for the setup assistant: description, login page, TR-064 with a real login (digest), smart home.
// The web interface of a FRITZ!Box has port 80. "useWebPort" sends these requests to the fake one.

const crypto = require('node:crypto');
const http = require('node:http');

const md5 = (value) => crypto.createHash('md5').update(value).digest('hex');
const REALM = 'F!Box SOAP-Auth';
const NONCE = '0123456789ABCDEF';
const SID = 'fedcba9876543210';

const SERVICES = {
  'urn:DeviceInfo-com:serviceId:DeviceInfo1': { GetInfo: { NewModelName: 'x' }, GetSecurityPort: null },
  'urn:DeviceConfig-com:serviceId:DeviceConfig1': { 'X_AVM-DE_CreateUrlSID': { 'NewX_AVM-DE_UrlSID': `sid=${SID}` } },
  'urn:LanDeviceHosts-com:serviceId:Hosts1': {
    'X_AVM-DE_GetHostListPath': { 'NewX_AVM-DE_HostListPath': '/hosts.xml' },
  },
  'urn:WLANConfiguration-com:serviceId:WLANConfiguration1': { GetInfo: { NewEnable: '1' } },
};

exports.startLoginBox = (settings = {}) =>
  new Promise((resolve) => {
    const box = {
      model: 'FRITZ!Box 7690',
      name: 'FRITZ!Box 7690',
      manufacturer: 'AVM Berlin',
      id: 'uuid:739f2409-bccb-40e7-8e6c-001122334455',
      wifi: 3,
      tr064: true,
      password: 'TopSecret1',
      users: '<User>anna</User><User last="1">homebridge</User>',
      blockTime: 0,
      rights: ['settings', 'smarthome'],
      devices:
        '<device identifier="09995 0000001" id="16" functionbitmask="320"><present>1</present>' +
        '<name>Thermostat</name></device>',
      templates: '',
      routines: '',
      hosts: [
        ['AA:BB:CC:00:00:01', '192.168.178.50', 1, 'iPhone-Anna'],
        ['AA:BB:CC:00:00:02', '', 0, 'Tablet'],
        ['AA:BB:CC:00:00:04', '192.168.178.9', 1, 'Fernseher'],
        ['AA:BB:CC:00:00:05', '', 0, 'Galaxy-S25'],
        ['AA:BB:CC:00:00:06', '192.168.178.1', 1, 'fritz.box'],
      ],
      requests: [],
      ...settings,
    };
    const ids = [
      ...Object.keys(SERVICES),
      ...Array.from({ length: Math.max(box.wifi - 1, 0) }, (_, i) => `urn:x:serviceId:WLANConfiguration${i + 2}`),
    ].filter((id) => box.wifi > 0 || !/WLAN/.test(id));

    const server = http.createServer((req, res) => {
      const url = new URL(req.url, 'http://box');
      const reply = (text, status = 200, headers = {}) => {
        res.writeHead(status, headers);
        res.end(text);
      };
      box.requests.push(`${req.method} ${url.pathname}`);
      req.resume();

      if (url.pathname === '/tr64desc.xml' && box.tr064) {
        const service = (id) => {
          const i = ids.indexOf(id);
          return (
            `<service><serviceType>urn:type:${i}</serviceType><serviceId>${id}</serviceId>` +
            `<controlURL>/control/${i}</controlURL><SCPDURL>/scpd/${i}</SCPDURL></service>`
          );
        };
        return reply(
          `<root><systemVersion><Display>285.08.20</Display></systemVersion><device><friendlyName>${box.name}</friendlyName>` +
            `<manufacturer>${box.manufacturer}</manufacturer><modelName>${box.model}</modelName><UDN>${box.id}</UDN>` +
            `<serviceList>${service(ids[0])}</serviceList><deviceList><device><serviceList>` +
            `${ids.slice(1).map(service).join('')}</serviceList></device></deviceList></device></root>`
        );
      }

      if (url.pathname === '/jason_boxinfo.xml' && box.manufacturer.startsWith('AVM')) {
        return reply(
          `<j:BoxInfo xmlns:j="x"><j:Name>${box.model}</j:Name><j:Version>285.08.20</j:Version></j:BoxInfo>`
        );
      }

      if (url.pathname === '/login_sid.lua' && box.users !== null) {
        return reply(
          `<SessionInfo><SID>0000000000000000</SID><BlockTime>${box.blockTime}</BlockTime><Users>${box.users}</Users></SessionInfo>`
        );
      }

      if (url.pathname === '/hosts.xml') {
        const item = ([mac, ip, active, name]) =>
          `<Item><MACAddress>${mac}</MACAddress><IPAddress>${ip}</IPAddress><Active>${active}</Active>` +
          `<HostName>${name}</HostName><InterfaceType>802.11</InterfaceType></Item>`;
        return reply(`<List>${box.hosts.map(item).join('')}</List>`);
      }

      if (url.pathname === '/webservices/homeautoswitch.lua') {
        if (url.searchParams.get('sid') !== SID || !box.rights.includes('smarthome')) return reply('', 403);
        const command = url.searchParams.get('switchcmd');
        if (command === 'gettemplatelistinfos')
          return reply(`<templatelist version="1">${box.templates}</templatelist>`);
        if (command === 'gettriggerlistinfos') return reply(`<triggerlist version="1">${box.routines}</triggerlist>`);
        return reply(`<devicelist version="1">${box.devices}</devicelist>`);
      }

      const [, area, index] = url.pathname.split('/');
      const actions = SERVICES[ids[index]];

      if (area === 'scpd' && actions) {
        const action = ([name, out]) =>
          `<action><name>${name}</name><argumentList>${Object.keys(out || { NewSecurityPort: 1 })
            .map((key) => `<argument><name>${key}</name><direction>out</direction></argument>`)
            .join('')}<argument><name>NewDummy</name><direction>in</direction></argument></argumentList></action>`;
        return reply(
          `<scpd><actionList>${Object.entries(actions).map(action).join('')}<action><name>Dummy</name></action></actionList></scpd>`
        );
      }

      if (area === 'control' && actions) {
        const name = req.headers.soapaction.split('#')[1];
        const answer = (out) =>
          reply(
            `<s:Envelope><s:Body><u:${name}Response>${Object.entries(out)
              .map(([key, value]) => `<${key}>${value}</${key}>`)
              .join('')}</u:${name}Response></s:Body></s:Envelope>`
          );

        // no HTTPS in this fake box, the plugin has to go on with HTTP
        if (name === 'GetSecurityPort') return answer({ NewSecurityPort: 0 });

        const login = Object.fromEntries(
          [...(req.headers.authorization || '').matchAll(/(\w+)=(?:"([^"]*)"|([^,\s]+))/g)].map((m) => [
            m[1],
            m[2] ?? m[3],
          ])
        );
        const ha1 = md5(`homebridge:${REALM}:${box.password}`);
        const expected = md5(`${ha1}:${NONCE}:${login.nc}:${login.cnonce}:auth:${md5(`POST:${login.uri}`)}`);

        if (login.username !== 'homebridge' || login.response !== expected) {
          if (login.username) box.wrongLogins = (box.wrongLogins || 0) + 1;
          return reply('', 401, { 'WWW-Authenticate': `Digest realm="${REALM}", nonce="${NONCE}", qop="auth"` });
        }

        if (/WLAN|Hosts1/.test(ids[index]) && !box.rights.includes('settings')) {
          return reply(
            '<s:Envelope><s:Body><s:Fault><detail><UPnPError><errorCode>606</errorCode>' +
              '<errorDescription>Action Not Authorized</errorDescription></UPnPError></detail></s:Fault></s:Body></s:Envelope>',
            500
          );
        }

        return answer(actions[name]);
      }

      reply('', 404);
    });

    server.listen(0, '127.0.0.1', () => resolve(Object.assign(box, { server, port: server.address().port })));
  });

exports.useWebPort = (port) => {
  const real = http.request;
  http.request = (target, ...args) => {
    if (target instanceof URL && target.port === '') target.port = port;
    return real(target, ...args);
  };
  return () => (http.request = real);
};

// started with "node --require": the settings server is an own process
if (process.env.TEST_WEB_PORT) exports.useWebPort(process.env.TEST_WEB_PORT);
