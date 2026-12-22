<p align="center">
    <img src="https://raw.githubusercontent.com/2Qt2beStr8/homebridge-fritz-platform/master/branding/icon.png" alt="homebridge-fritz-platform" height="160">
</p>

# homebridge-fritz-platform

[![npm](https://img.shields.io/npm/v/@2qt2bestr8/homebridge-fritz-platform.svg?style=flat-square)](https://www.npmjs.com/package/@2qt2bestr8/homebridge-fritz-platform)
[![npm](https://img.shields.io/npm/dt/@2qt2bestr8/homebridge-fritz-platform.svg?style=flat-square)](https://www.npmjs.com/package/@2qt2bestr8/homebridge-fritz-platform)
[![GitHub last commit](https://img.shields.io/github/last-commit/2Qt2beStr8/homebridge-fritz-platform.svg?style=flat-square)](https://github.com/2Qt2beStr8/homebridge-fritz-platform)

> ⚠️ **This is a community fork** of the original [SeydX/homebridge-fritz-platform](https://github.com/SeydX/homebridge-fritz-platform), updated to work with **Homebridge v2** (released May 2026) and HAP-NodeJS v1. The original project is no longer actively maintained for v2. It continues the community fork by [@minhtuannguyen](https://github.com/minhtuannguyen/homebridge-fritz-platform). All credit for the plugin goes to the original author [@SeydX](https://github.com/SeydX).

## Info

> Compatible with **Homebridge v1.6+** and **Homebridge v2**. Requires **Node.js 20.15+, 22, 24 or 26**.

### Switching from another version of this plugin

Your existing configuration keeps working: the platform is still called `FritzPlatform`, so `config.json` stays as it is, and the accessories and history that Homebridge has stored are picked up again.

1. Make a backup first (Homebridge UI → **Settings** → **Backup**).
2. **Uninstall** the old package (`homebridge-fritz-platform` or `@minguyen68/homebridge-fritz-platform`). Do not keep two versions installed at the same time: Homebridge could not tell which one owns `FritzPlatform` and would remove the cached accessories.
3. Install `@2qt2bestr8/homebridge-fritz-platform` (see below) and restart Homebridge.

### Installing this fork

**Option 1: From Homebridge UI (easiest - recommended)**

1. Open Homebridge UI in your browser
2. Go to **Plugins** → **Install Plugin**
3. Search for `@2qt2bestr8/homebridge-fritz-platform`
4. Click **Install**
5. Restart Homebridge
6. Configure the plugin with your FritzBox IP, username, and password

**Option 2: From npm**

```bash
sudo npm install -g @2qt2bestr8/homebridge-fritz-platform
sudo hb-service restart
```

**Option 3: Local clone (development / testing)**

```bash
git clone https://github.com/2Qt2beStr8/homebridge-fritz-platform.git
cd homebridge-fritz-platform
npm install
sudo npm link                # exposes the package globally
sudo npm link homebridge-fritz-platform   # in your homebridge user dir
sudo hb-service restart
```
#### On a Raspberry Pi (or any Linux machine running Homebridge as the `homebridge` user)

```bash
git clone https://github.com/2Qt2beStr8/homebridge-fritz-platform.git 
cd homebridge-fritz-platform

npm install

sudo -u homebridge npm link

cd /var/lib/homebridge
sudo -u homebridge npm link /path/to/homebridge-fritz-platform

sudo hb-service restart
```

After installing, you may need to **remove any old plugin entry** in the Homebridge UI from the original `homebridge-fritz-platform` package, as this scoped package uses a different namespace.

## Quick start / Schnellstart

**English**

1. In the FRITZ!Box open **Home Network → Network** and enable *Allow access for applications* and *Transmit status information via UPnP* ([details](docs/Installation.md)).
2. Create a FRITZ!Box user for Homebridge (**System → FRITZ!Box Users**) with the rights described in [docs/Installation.md](docs/Installation.md).
3. Install the plugin and add a platform to your `config.json` (or use the plugin settings in Homebridge UI). A starting point for a FRITZ!Box 7690: [example/example-config-7690.json](example/example-config-7690.json). Replace user name, password, device names and AINs with your own.
4. Restart Homebridge and check the log.

**Deutsch**

1. In der FRITZ!Box unter **Heimnetz → Netzwerk** *Zugriff für Anwendungen zulassen* und *Statusinformationen über UPnP übertragen* aktivieren ([Details](docs/Installation.md)).
2. Unter **System → FRITZ!Box-Benutzer** einen eigenen Benutzer für Homebridge anlegen, mit den Rechten aus [docs/Installation.md](docs/Installation.md).
3. Plugin installieren und eine Plattform in der `config.json` eintragen (oder die Plugin-Einstellungen in der Homebridge-Oberfläche benutzen). Als Vorlage für eine FRITZ!Box 7690 dient [example/example-config-7690.json](example/example-config-7690.json). Benutzer, Passwort, Gerätenamen und AINs durch eigene Werte ersetzen.
4. Homebridge neu starten und das Protokoll (Log) prüfen.

The example file is a template, not a tested configuration for your network. / Die Beispieldatei ist eine Vorlage, keine für dein Netz getestete Konfiguration.

## Troubleshooting / Fehlersuche

| Problem | What to check / Was prüfen |
| --- | --- |
| Plugin cannot log in / Anmeldung schlägt fehl | User name and password in the `devices` entry; the FRITZ!Box user needs the rights from [docs/Installation.md](docs/Installation.md). |
| No connection to the box / Keine Verbindung | `host` and `port` (the example uses 49000); *Allow access for applications* and UPnP must be enabled in the FRITZ!Box. |
| Accessories disappear after an update / Geräte verschwinden nach Update | Only one package may provide `FritzPlatform`. Uninstall the old plugin first (see *Switching from another version* above). |
| Warning about the Node.js version / Warnung zur Node-Version | Supported: Node.js 20.15+, 22, 24 and 26. |
| Something else / Etwas anderes | Set `"debug": true` in the platform config, restart, and open an issue with the log (see [DEBUG.md](DEBUG.md)). Remove passwords and tokens from the log first! |

## Support

This is a community-maintained fork, offered **as is**. Bug reports are welcome on [GitHub](https://github.com/2Qt2beStr8/homebridge-fritz-platform/issues), but there is no guarantee of response time. Please include your FRITZ!Box model and FRITZ!OS version.

This plugin allows almost full control of **AVM** hardware like:

- **Fritz!Box**
  - Router status and switch functionality,
  - WLAN 2.4Ghz,
  - WLAN 5Ghz, 
  - WLAN Guest,
  - WPS,
  - DECT,
  - Answering Machine,
  - Deflection,
  - Device LED,
  - Device Lock,
  - Ring Lock,
  - Phonebook,
  - Alarm,
  - Wakeup,
  - DNS Server
  - Broadband (maximum speed; current speed, public IP address and online time are untested)
  - Reconnect
  - Child Lock
  - Fallback Internet
- **Fritz!Repeater**
  - Repeater status and switch functionality,
  - WLAN 2.4Ghz,
  - WLAN 5Ghz,
  - WLAN Guest,
  - WPS,
  - Device LED,
  - Device Lock
- **Fritz!Fon**
  - Callmonitor (with adjustable filter for incoming/outgoing numbers),
  - FakeGato support
- **Fritz!DECT Buttons, Telekom Wandtaster**
  - Support for buttons with 1/4 channels
  - Temperature sensor with FakeGato,
  - Humidity sensor with FakeGato,
  - FakeGato support
- **Fritz!DECT Outlets, Fritz!Powerline Outlets**
  - Switch/Outlet status and switch functionality,
  - Power meter,
  - Temperature sensor with FakeGato,
  - Telegram notification when device is in use/not in use
  - FakeGato support
- **Fritz!DECT Lights**
  - Light status and switch functionality,
  - Brightness adjustment,
  - Color adjustment,
  - Apple adaptive lighting
- **Fritz!DECT Thermostats, Comet!DECT Thermostats**
  - Thermostat current state, target state, current temperature and target temperature state and switch functionality,
  - Temperature sensor,
  - Humidity sensor with FakeGato,
  - Window sensor (for window open functionality)
  - Open Window detection (to trigger manually open window)
  - FakeGato support
- **Rollotron DECT 1213/Blind/Shutter**
  - Position adjustment/status
- **HAN-FUN sensors (e.g. Deutsche Telekom)**
  - Contact state,
  - FakeGato support
- **Presence**
  - Detect occupancy through wifi,
  - Detect occupancy through guest wifi,
  - Fakegato support
- **Watch Network**
  - Control devices if connected or disconnected from network
- **Telegram**
  - Receive custom messages for occupancy detection (presence), device detection (watch network), incoming/outgoing calls (callmonitor), alarm, router state and outlet usage

Any system capable of running [Homebridge](https://github.com/nfarina/homebridge/) can be used to run **homebridge-fritz-platform**. The only need is network access to the device or program in question.



## Disclaimer

All product and company names are trademarks™ or registered® trademarks of their respective holders. Use of them does not imply any affiliation with or endorsement by them.
