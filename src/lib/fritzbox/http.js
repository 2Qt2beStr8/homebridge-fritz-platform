'use strict';

/*
 * Small HTTP client built on the Node.js core modules (http/https/crypto).
 * It replaces the former dependencies "got" and "@mreal/digest-auth" of @seydx/fritzbox.
 */

const http = require('http');
const https = require('https');
const crypto = require('crypto');
const { URL } = require('url');

const DEFAULT_TIMEOUT = 60000;
const MAX_REDIRECTS = 5;
const MAX_RETRIES = 2;

const RETRY_ERROR_CODES = new Set([
  'ETIMEDOUT',
  'ECONNRESET',
  'EADDRINUSE',
  'ECONNREFUSED',
  'EPIPE',
  'ENOTFOUND',
  'ENETUNREACH',
  'EAI_AGAIN',
]);
const RETRY_STATUS_CODES = new Set([408, 413, 429, 500, 502, 503, 504, 521, 522, 524]);

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const hash = (algorithm, value) => crypto.createHash(algorithm).update(value, 'utf8').digest('hex');

/**
 * Parses the parameters of a "WWW-Authenticate: Digest ..." header.
 * Returns false if the header contains no digest challenge.
 */
exports.parseDigestChallenge = (header) => {
  if (!header || typeof header !== 'string') {
    return false;
  }

  const start = header.search(/digest\s/i);
  if (start === -1) {
    return false;
  }

  const params = {};
  const regex = /([a-zA-Z0-9_-]+)\s*=\s*(?:"((?:[^"\\]|\\.)*)"|([^,\s]*))/g;
  const text = header.slice(start).replace(/^digest\s+/i, '');
  let match;

  while ((match = regex.exec(text)) !== null) {
    params[match[1].toLowerCase()] = match[2] !== undefined ? match[2].replace(/\\(.)/g, '$1') : match[3];
  }

  return params.nonce ? params : false;
};

/**
 * Builds the value of an "Authorization: Digest ..." header (RFC 2617 / RFC 7616).
 */
exports.buildDigestHeader = ({ challenge, username, password, method, uri, nc = 1, cnonce }) => {
  const algorithmName = (challenge.algorithm || 'MD5').toUpperCase();
  const session = algorithmName.endsWith('-SESS');
  const base = algorithmName.replace(/-SESS$/, '');
  const hashName = base === 'SHA-256' ? 'sha256' : 'md5';

  const qopOptions = (challenge.qop || '').split(',').map((q) => q.trim().toLowerCase());
  const qop = qopOptions.includes('auth') ? 'auth' : null;

  cnonce = cnonce || crypto.randomBytes(8).toString('hex');
  const ncValue = nc.toString(16).padStart(8, '0');

  let ha1 = hash(hashName, `${username}:${challenge.realm}:${password}`);
  if (session) {
    ha1 = hash(hashName, `${ha1}:${challenge.nonce}:${cnonce}`);
  }

  const ha2 = hash(hashName, `${method.toUpperCase()}:${uri}`);

  const response = qop
    ? hash(hashName, `${ha1}:${challenge.nonce}:${ncValue}:${cnonce}:${qop}:${ha2}`)
    : hash(hashName, `${ha1}:${challenge.nonce}:${ha2}`);

  const quote = (value) => `"${String(value).replace(/["\\]/g, '\\$&')}"`;

  const parts = [
    `username=${quote(username)}`,
    `realm=${quote(challenge.realm || '')}`,
    `nonce=${quote(challenge.nonce)}`,
    `uri=${quote(uri)}`,
    `algorithm=${algorithmName}`,
    `response=${quote(response)}`,
  ];

  if (challenge.opaque !== undefined) {
    parts.push(`opaque=${quote(challenge.opaque)}`);
  }

  if (qop) {
    parts.push(`qop=${qop}`, `nc=${ncValue}`, `cnonce=${quote(cnonce)}`);
  }

  return `Digest ${parts.join(', ')}`;
};

const send = (urlString, { method, headers, body, rejectUnauthorized, timeout }) =>
  new Promise((resolve, reject) => {
    const url = new URL(urlString);
    const lib = url.protocol === 'https:' ? https : http;

    const requestHeaders = { ...headers };
    if (body !== undefined && body !== null) {
      requestHeaders['Content-Length'] = Buffer.byteLength(body);
    }

    const req = lib.request(
      url,
      {
        method,
        headers: requestHeaders,
        ...(url.protocol === 'https:' ? { rejectUnauthorized } : {}),
      },
      (res) => {
        const chunks = [];
        res.on('data', (chunk) => chunks.push(chunk));
        res.on('error', reject);
        res.on('end', () => {
          resolve({
            statusCode: res.statusCode,
            statusMessage: res.statusMessage,
            headers: res.headers,
            body: Buffer.concat(chunks).toString('utf8'),
            url: url.toString(),
          });
        });
      }
    );

    req.setTimeout(timeout, () => {
      const err = new Error(`Timeout awaiting response from ${url.host}`);
      err.code = 'ETIMEDOUT';
      req.destroy(err);
    });

    req.on('error', (err) => {
      err.isNetworkError = true;
      err.requestUrl = url.toString();
      reject(err);
    });

    if (body !== undefined && body !== null) {
      req.write(body);
    }

    req.end();
  });

/**
 * Address of a redirect. The address can contain the session id, so it has to stay on the same device, and an encrypted
 * request must not go on without encryption.
 */
const getRedirectUrl = (location, current) => {
  const from = new URL(current);
  const to = new URL(location, from);
  const isAllowed = to.protocol === 'https:' || (to.protocol === 'http:' && from.protocol === 'http:');

  if (to.hostname !== from.hostname || !isAllowed) {
    // without path and parameters, because the message is written to the log
    throw new Error(`Redirect from ${from.protocol}//${from.host} to ${to.protocol}//${to.host} is not allowed`);
  }

  return to.toString();
};

const sendFollowingRedirects = async (urlString, options) => {
  let current = urlString;

  for (let i = 0; i <= MAX_REDIRECTS; i++) {
    const res = await send(current, options);

    const redirect = [301, 302, 303, 307, 308].includes(res.statusCode) && res.headers.location;
    if (!redirect || options.method !== 'GET') {
      return res;
    }

    current = getRedirectUrl(res.headers.location, current);
  }

  throw new Error(`Too many redirects for ${urlString}`);
};

/**
 * Executes an HTTP request.
 *
 * options: method, headers, body, searchParams (object), username/password (digest authentication),
 *          sendImmediately (disables digest handling), https.rejectUnauthorized, timeout (ms), retries
 *
 * Resolves with { statusCode, statusMessage, headers, body, url } for 2xx/3xx answers.
 * Rejects for HTTP errors with an error that carries `response` and for network errors with `isNetworkError`.
 */
exports.httpRequest = async (uri, options = {}) => {
  const method = (options.method || 'GET').toUpperCase();
  const url = new URL(uri);

  if (options.searchParams) {
    Object.entries(options.searchParams).forEach(([key, value]) => url.searchParams.set(key, value));
  }

  // credentials are only used for digest authentication, never put into the url
  url.username = '';
  url.password = '';

  const headers = { ...(options.headers || {}) };
  const settings = {
    method,
    headers,
    body: options.body,
    rejectUnauthorized: options.https ? options.https.rejectUnauthorized !== false : true,
    timeout: options.timeout || DEFAULT_TIMEOUT,
  };

  const useDigest = !options.sendImmediately && options.username && options.password;
  const retries = method === 'GET' ? (options.retries ?? MAX_RETRIES) : 0;

  let attempt = 0;

  for (;;) {
    try {
      let res = await sendFollowingRedirects(url.toString(), settings);

      if (useDigest && res.headers['www-authenticate']) {
        const challenge = exports.parseDigestChallenge(res.headers['www-authenticate']);

        if (challenge) {
          const authorization = exports.buildDigestHeader({
            challenge,
            username: options.username,
            password: options.password,
            method,
            uri: url.pathname + url.search,
          });

          res = await sendFollowingRedirects(url.toString(), {
            ...settings,
            headers: { ...headers, Authorization: authorization },
          });
        }
      }

      if (res.statusCode >= 400) {
        if (attempt < retries && RETRY_STATUS_CODES.has(res.statusCode)) {
          attempt++;
          await sleep(1000 * 2 ** (attempt - 1));
          continue;
        }

        const err = new Error(`Response code ${res.statusCode} (${res.statusMessage})`);
        err.response = res;
        throw err;
      }

      return res;
    } catch (err) {
      if (err.isNetworkError && attempt < retries && RETRY_ERROR_CODES.has(err.code)) {
        attempt++;
        await sleep(1000 * 2 ** (attempt - 1));
        continue;
      }

      throw err;
    }
  }
};
