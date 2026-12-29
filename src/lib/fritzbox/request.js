'use strict';

const debug = require('debug')('fritzbox:request');
const querystring = require('querystring');
const { parseStringPromise } = require('xml2js');

const { httpRequest } = require('./http');
const connection = require('../../utils/connection');

// the session id must not end up in logs
const maskSid = (url) => String(url).replace(/([?&]sid=)[0-9a-f]+/gi, '$1***');

// Copy of an object for debug output, without password and session id
exports.hideSecrets = (value) => {
  if (!value || typeof value !== 'object') {
    return typeof value === 'string' ? maskSid(value) : value;
  }

  if (Array.isArray(value)) {
    return value.map(exports.hideSecrets);
  }

  return Object.fromEntries(
    Object.entries(value).map(([key, entry]) => [
      key,
      /^(password|sid)$/i.test(key) && entry ? '***' : exports.hideSecrets(entry),
    ])
  );
};

const decodeEntities = (value) =>
  value
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, dec) => String.fromCodePoint(parseInt(dec, 10)))
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, String.fromCharCode(39))
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&');

/**
 * Returns the attributes (names in lower case) of all <input> tags of a html document.
 */
exports.parseInputs = (html) => {
  const inputs = [];
  const tagRegex = /<input\b([^>]*)>/gi;
  const attributeRegex = /([^\s"'<>/=]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;
  let tag;

  while ((tag = tagRegex.exec(String(html))) !== null) {
    const attribs = {};
    let attribute;

    while ((attribute = attributeRegex.exec(tag[1])) !== null) {
      const value =
        attribute[2] !== undefined ? attribute[2] : attribute[3] !== undefined ? attribute[3] : attribute[4];
      attribs[attribute[1].toLowerCase()] = value !== undefined ? decodeEntities(value) : '';
    }

    inputs.push({ attribs });
  }

  return inputs;
};

exports.parseOutput = (data, target, value) => {
  const inputs = exports.parseInputs(data);

  if (target && value) {
    const elements = inputs.filter((input) => input.attribs.name === target);
    const element = elements.find((el) => el.attribs.value === value);
    return element ? element.attribs : {};
  }

  if (target) {
    return inputs.filter((input) => input.attribs.name === target);
  }

  return data;
};

const toError = async (err, uri, options = {}, withSoap = false) => {
  if (err.response) {
    connection.success(); // the box answered, so it is reachable

    const error = new Error(`${err.response.statusCode} - ${err.response.statusMessage}`);
    const extra = {
      title: 'Invalid Response',
      code: err.response.statusCode,
      message: err.response.statusMessage,
      url: maskSid(err.response.url || uri),
    };

    if (withSoap) {
      let soapError = {};

      try {
        const result = await parseStringPromise(err.response.body);
        const upnp = result['s:Envelope']['s:Body'][0]['s:Fault'][0].detail[0].UPnPError[0];

        soapError = {
          errorCode: upnp.errorCode[0],
          errorDescription: upnp.errorDescription[0],
          action: options.headers && options.headers.SoapAction ? options.headers.SoapAction : 'unknown',
        };
      } catch {
        //unhandled
      }

      extra.soap = soapError;
    }

    return Object.assign(error, extra);
  }

  if (err.isNetworkError) {
    connection.failure();

    const error = new Error(`${err.message} - ${err.code}`);
    const extra = {
      title: 'No Response',
      code: err.code,
      message: err.message,
      url: maskSid(err.requestUrl || uri),
    };

    if (withSoap) {
      extra.soap = {
        action: options.headers && options.headers.SoapAction ? options.headers.SoapAction : 'unknown',
      };
    }

    return Object.assign(error, extra);
  }

  return err instanceof Error ? err : new Error(err);
};

exports.request = async (uri, options = {}) => {
  try {
    const response = await httpRequest(uri, options);
    connection.success();
    return response;
  } catch (err) {
    throw await toError(err, uri, options, true);
  }
};

// "origin": see Fritzbox.getWebOrigin(), a plain host means HTTP
const toOrigin = (origin) => (/^https?:\/\//.test(origin) ? origin : `http://${origin}`);

// The certificate of a FRITZ!Box is self-signed
const TLS = { rejectUnauthorized: false };

exports.requestAHA = async (origin, cmd) => {
  const uri = `${toOrigin(origin)}/webservices/homeautoswitch.lua`;

  debug('Request AHA', exports.hideSecrets({ uri, ...cmd }));

  try {
    const response = await httpRequest(uri, {
      method: 'GET',
      searchParams: cmd,
      https: TLS,
    });

    connection.success();
    return response.body;
  } catch (err) {
    throw await toError(err, uri);
  }
};

exports.requestLUA = async (params, origin, path, target, exec, value) => {
  const uri = `${toOrigin(origin)}${path}`;

  debug('Request LUA', exports.hideSecrets({ uri, params, target, exec }));

  try {
    const response = await httpRequest(uri, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: querystring.stringify(params),
      https: TLS,
    });

    connection.success();

    if (target && !exec) {
      return exports.parseOutput(response.body, target, value);
    }

    let body = response.body;

    try {
      body = JSON.parse(response.body);
    } catch {
      //unhandled
    }

    return body;
  } catch (err) {
    throw await toError(err, uri);
  }
};

exports.requestXml = async (uri, options) => {
  debug('Request XML', exports.hideSecrets({ uri, ...options }));

  const response = await exports.request(uri, options);

  return await parseStringPromise(response.body, {
    explicitArray: false,
  });
};
