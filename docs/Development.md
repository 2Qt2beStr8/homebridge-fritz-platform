# Development

Normal users should install the plugin from the Homebridge UI or from npm, see the [README](../README.md).

## Installing from a local clone

Uninstall every other version of this plugin first. Only one package may provide the platform names `FritzBoxHome` and `FritzPlatform`.

```bash
git clone https://github.com/2Qt2beStr8/homebridge-fritz-platform.git
cd homebridge-fritz-platform
npm install
sudo npm link                # exposes the package globally
sudo npm link @2qt2bestr8/homebridge-fritz-platform   # in your homebridge user dir
sudo hb-service restart
```

On a Raspberry Pi (or any Linux machine running Homebridge as the `homebridge` user):

```bash
git clone https://github.com/2Qt2beStr8/homebridge-fritz-platform.git
cd homebridge-fritz-platform

npm install

sudo -u homebridge npm link

cd /var/lib/homebridge
sudo -u homebridge npm link /path/to/homebridge-fritz-platform

sudo hb-service restart
```

## Tests

```bash
npm test
npm run lint:check
```

The tests start the complete plugin with a simulated FRITZ!Box and a simulated Apple Home, so no real devices are needed. `test/everything.test.js` uses every kind of accessory with every option.

## Details about the connection

Start Homebridge with the environment variable `DEBUG=fritzbox:*` to see every request to the FRITZ!Box. Passwords and session ids are masked.

## Debugging with Visual Studio Code

Create the file `.vscode/launch.json` with this content:

```json
{
  "version": "0.2.0",
  "configurations": [
    {
      "name": "Launch Homebridge Debugging",
      "program": "<PATH_TO_YOUR_NODE_MODULES>/homebridge/bin/homebridge",
      "request": "launch",
      "skipFiles": ["<node_internals>/**"],
      "type": "node"
    }
  ]
}
```

Run `npm link` and then **Run > Start Debugging**.
