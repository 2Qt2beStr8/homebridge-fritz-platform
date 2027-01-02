'use strict';

// Small fake FRITZ!Box: TR-064 (SOAP), host list, smart home (AHA) and the web interface (data.lua)

const http = require('node:http');

const xml = (name, value) =>
  value !== null && typeof value === 'object'
    ? `<${name}>${Object.entries(value)
        .map(([k, v]) => xml(k, v))
        .join('')}</${name}>`
    : `<${name}>${value}</${name}>`;

exports.startFritzbox = (box) =>
  new Promise((resolve) => {
    const calls = [];
    const ids = Object.keys(box.services);

    const server = http.createServer((req, res) => {
      let body = '';
      req.on('data', (chunk) => (body += chunk));
      req.on('end', () => {
        const url = new URL(req.url, 'http://box');
        const reply = (text, status = 200) => {
          res.writeHead(status);
          res.end(text);
        };

        if (url.pathname === '/tr64desc.xml') {
          const services = ids
            .map(
              (id, i) =>
                `<service><serviceType>urn:type:${i}</serviceType><serviceId>${id}</serviceId>` +
                `<controlURL>/control/${i}</controlURL><SCPDURL>/scpd/${i}</SCPDURL></service>`
            )
            .join('');
          return reply(
            `<root><device><deviceType>box</deviceType><serviceList>${services}</serviceList></device></root>`
          );
        }

        const [, area, index] = url.pathname.split('/');

        if (area === 'scpd') {
          const argument = (name, direction) =>
            `<argument><name>${name}</name><direction>${direction}</direction></argument>`;
          const actions = Object.entries(box.services[ids[index]])
            .map(
              ([name, out]) =>
                `<action><name>${name}</name><argumentList>${argument('NewDummy', 'in')}${Object.keys(out)
                  .map((key) => argument(key, 'out'))
                  .join('')}</argumentList></action>`
            )
            .join('');
          return reply(`<scpd><actionList>${actions}<action><name>Dummy</name></action></actionList></scpd>`);
        }

        if (area === 'control') {
          const action = req.headers.soapaction.split('#')[1];
          calls.push({ action, body });
          const out = (box.reply && box.reply(action, body)) || box.services[ids[index]][action];
          return reply(
            `<s:Envelope><s:Body><u:${action}Response xmlns:u="urn:type:${index}">${Object.entries(out)
              .map(([k, v]) => xml(k, v))
              .join('')}</u:${action}Response></s:Body></s:Envelope>`
          );
        }

        if (url.pathname === '/hosts.xml') return reply(box.hosts());

        if (url.pathname === '/webservices/homeautoswitch.lua') {
          calls.push({ action: url.searchParams.get('switchcmd'), sid: url.searchParams.get('sid'), url: req.url });
          const command = url.searchParams.get('switchcmd');
          const other = (box.aha && box.aha[command]) || (() => '1');
          return reply(command === 'getdevicelistinfos' ? box.smarthome() : other(url.searchParams));
        }

        if (url.pathname === '/data.lua') {
          const page = new URLSearchParams(body);
          calls.push({ action: 'data.lua', page: page.toString() });
          return reply(box.lua(page));
        }

        if (url.pathname === '/phonebook.xml') return reply(box.phonebook());

        reply('not found', 404);
      });
    });

    server.listen(0, '127.0.0.1', () => resolve({ server, calls, port: server.address().port }));
  });
