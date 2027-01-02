'use strict';

/*
 * Server part of the plugin settings. Homebridge starts it as an own process while the settings are open.
 * It never writes to the log what the page sends, because this contains the password.
 */

const logger = require('../src/utils/logger');
const { describe, listUsers } = require('../src/setup/box');
const { checkConnection, readDevices } = require('../src/setup/check');
const { addDevices, compareDevices } = require('../src/setup/devices');
const { SetupError, toSetupError } = require('../src/setup/errors');
const { search } = require('../src/setup/search');
const { addBox, getLogin, listConfigured } = require('../src/setup/settings');
const { canRename, hasNewName, hasOldName, readJson, renameInConfig } = require('../src/utils/platform-name');
const germanForm = require('../i18n/config.schema.de.json');

const silent = () => {};
logger.configure({ info: silent, warn: silent, error: silent }, {});

const routes = {
  '/names': (payload, server) => {
    const config = readJson(server.homebridgeConfigPath);
    return {
      oldName: hasOldName(config),
      newName: hasNewName(config),
      ready: canRename(config, server.homebridgeStoragePath),
    };
  },
  '/rename': (payload, server) => {
    const { homebridgeConfigPath, homebridgeStoragePath } = server;
    if (!canRename(readJson(homebridgeConfigPath), homebridgeStoragePath)) throw new SetupError('restartFirst');
    return { renamed: renameInConfig(homebridgeConfigPath, homebridgeStoragePath) };
  },
  '/search': async ({ settings }) => ({ boxes: await search(listConfigured(settings)) }),
  '/describe': async ({ host }) => ({ box: await describe(host) }),
  '/users': ({ host }) => listUsers(host),
  '/check': ({ host, port, username, password }) => checkConnection({ host, port, username, password, ssl: true }),
  '/check-configured': ({ settings, index }) => checkConnection(getLogin(settings, index)),
  '/devices': async ({ settings, index }) => compareDevices(settings, await readDevices(getLogin(settings, index))),
  '/add-devices': ({ settings, smarthome, templates, presence }) =>
    addDevices(settings, { smarthome, templates, presence }),
  '/german-form': () => germanForm,
  '/add': ({ settings, ...entry }) => addBox(settings, entry),
};

// This library can only be loaded with import()
import('@homebridge/plugin-ui-utils').then(({ HomebridgePluginUiServer, RequestError }) => {
  class SettingsServer extends HomebridgePluginUiServer {
    constructor() {
      super();

      Object.entries(routes).forEach(([path, handler]) =>
        this.onRequest(path, async (payload) => {
          try {
            return await handler(payload || {}, this);
          } catch (err) {
            const { code, detail } = toSetupError(err);
            throw new RequestError(detail || code, { code, detail });
          }
        })
      );

      this.ready();
    }
  }

  new SettingsServer();
});
