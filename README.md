# FritzBox Home for Homebridge

### 🇩🇪 [Deutsche Anleitung: hier klicken](https://github.com/2Qt2beStr8/homebridge-fritz-platform/blob/master/docs/README.de.md)

<br>

<p align="center">
    <img src="https://raw.githubusercontent.com/2Qt2beStr8/homebridge-fritz-platform/master/branding/icon.png" alt="FritzBox Home logo" width="160">
</p>

<p align="center">
    <strong>Bring your FRITZ!Box and your FRITZ! devices into Apple Home.</strong><br>
    Switch the Wi-Fi, control outlets, lamps and thermostats, and see who is at home.
</p>

<p align="center">
    <a href="https://github.com/homebridge/plugins/wiki/Certified-by-Homebridge"><img src="https://img.shields.io/endpoint?url=https://raw.githubusercontent.com/homebridge/plugins/latest/assets/badges/@2qt2bestr8/homebridge-fritz-platform.json&amp;style=for-the-badge&amp;logo=homebridge&amp;logoColor=white" alt="Certified by Homebridge"></a>
</p>

<p align="center">
    <a href="https://www.npmjs.com/package/@2qt2bestr8/homebridge-fritz-platform"><img src="https://img.shields.io/npm/v/@2qt2bestr8/homebridge-fritz-platform.svg?style=flat-square" alt="npm"></a>
    <a href="https://www.npmjs.com/package/@2qt2bestr8/homebridge-fritz-platform"><img src="https://img.shields.io/npm/dt/@2qt2bestr8/homebridge-fritz-platform.svg?style=flat-square" alt="npm"></a>
    <a href="https://github.com/2Qt2beStr8/homebridge-fritz-platform/actions/workflows/ci.yml"><img src="https://img.shields.io/github/actions/workflow/status/2Qt2beStr8/homebridge-fritz-platform/ci.yml?branch=master&amp;style=flat-square&amp;label=CI" alt="CI"></a>
    <a href="https://github.com/2Qt2beStr8/homebridge-fritz-platform"><img src="https://img.shields.io/github/last-commit/2Qt2beStr8/homebridge-fritz-platform.svg?style=flat-square" alt="GitHub last commit"></a>
    <a href="https://www.npmjs.com/package/@2qt2bestr8/homebridge-fritz-platform"><img src="https://img.shields.io/node/v/@2qt2bestr8/homebridge-fritz-platform.svg?style=flat-square" alt="node"></a>
    <a href="https://github.com/homebridge/homebridge"><img src="https://img.shields.io/badge/homebridge-1.6%2B%20%7C%202.x-0E94D2?style=flat-square" alt="Homebridge 1.6+ and 2.x"></a>
    <a href="https://github.com/2Qt2beStr8/homebridge-fritz-platform/blob/master/LICENSE"><img src="https://img.shields.io/npm/l/@2qt2bestr8/homebridge-fritz-platform.svg?style=flat-square" alt="license"></a>
</p>

> ⚠️ **This is a community fork** of the original [SeydX/homebridge-fritz-platform](https://github.com/SeydX/homebridge-fritz-platform), updated to work with **Homebridge v2**. The original project is no longer actively maintained for v2. It continues the community fork by [@minhtuannguyen](https://github.com/minhtuannguyen/homebridge-fritz-platform). All credit for the plugin goes to the original author [@SeydX](https://github.com/SeydX).

<p align="center">
    <img src="https://raw.githubusercontent.com/2Qt2beStr8/homebridge-fritz-platform/master/branding/overview.png" alt="Overview: the plugin connects the FRITZ!Box and AVM devices with Apple Home" width="900">
</p>

<p align="center">
    <img src="https://raw.githubusercontent.com/2Qt2beStr8/homebridge-fritz-platform/master/docs/images/apple-home.png" alt="Example from Apple Home: thermostats, outlet, Wi-Fi switches and presence" width="700"><br>
    <em>Example from Apple Home (German, names changed)</em>
</p>

## What the plugin can do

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
  - DNS Server,
  - Broadband (maximum speed; current speed, public IP address and online time are untested),
  - Reconnect,
  - Child Lock,
  - Fallback Internet (untested),
  - Status sensors: internet connection and FRITZ!OS update (see [Status sensors](#status-sensors-internet-and-update))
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
- **FRITZ!Smart Energy 250 (electricity meter)**, not tested on real devices yet
  - Current power and meter reading, separately for consumption and feed-in,
  - Apple Home shows the watts as a light sensor (1 lx = 1 W), the Eve app shows watts, kWh and the history,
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
  - Smoke detector,
  - FakeGato support
- **Presence**
  - Detect occupancy through wifi,
  - Detect occupancy through guest wifi,
  - Fakegato support
- **Wake on LAN**
  - Switch on computers and other devices in your network
- **Watch Network**
  - Telegram message when a device connects to or disconnects from your network
- **Telegram**
  - Receive custom messages for occupancy detection (presence), device detection (watch network), incoming/outgoing calls (callmonitor), alarm, router state and outlet usage

Any system capable of running [Homebridge](https://github.com/homebridge/homebridge) can be used to run **FritzBox Home**. The only need is network access to the device or program in question.


## Installation

> Compatible with **Homebridge v1.6+** and **Homebridge v2**. Requires **Node.js 20.15.1+, 22, 24 or 26** (Homebridge v2 itself needs at least Node.js 22).

### Updating from version 6

From version 7 on, the platform in the `config.json` is called `FritzBoxHome` instead of `FritzPlatform`. Everything keeps working with the old name, but the settings page can only be used after the switch:

1. Make a backup first (Homebridge UI → **Settings** → **Backup**).
2. Update the plugin and **restart Homebridge**.
3. Open the plugin settings and tap **Switch now**. Only the name is changed.
4. Restart Homebridge together with its user interface (in Docker the whole container).

Your settings, rooms and automations stay.

### Switching from another version of this plugin

Your existing configuration keeps working, and the accessories and history that Homebridge has stored are picked up again.

1. Make a backup first (Homebridge UI → **Settings** → **Backup**).
2. **Uninstall** the old package (`homebridge-fritz-platform` or `@minguyen68/homebridge-fritz-platform`). Do not keep two versions installed at the same time: Homebridge could not tell which one owns the old platform name `FritzPlatform` and would remove the cached accessories.
3. Install `@2qt2bestr8/homebridge-fritz-platform` (see below) and restart Homebridge.
4. Open the plugin settings, tap **Switch now** to change to the new platform name, and restart Homebridge together with its user interface (in Docker the whole container). Why this is needed is explained [above](#updating-from-version-6).

### Installing this fork

**Option 1: From Homebridge UI (easiest - recommended)**

1. Open Homebridge UI in your browser
2. Go to **Plugins** → **Install Plugin**
3. Search for `@2qt2bestr8/homebridge-fritz-platform`
4. Click **Install**
5. Open the plugin settings and set up your FRITZ!Box with the [assistant](#setup-assistant)
6. Restart Homebridge

**Option 2: From npm**

```bash
sudo npm install -g @2qt2bestr8/homebridge-fritz-platform
sudo hb-service restart
```

Installing from a local clone (for development or testing) is described in [docs/Development.md](docs/Development.md).

## Setup assistant

From version 6.6.0 on, the plugin settings start with **Set up a FRITZ!Box**. If the Homebridge UI is in German, the complete settings page is in German, too. All other languages get it in English.

1. **Search FRITZ!Box** finds FRITZ!Boxes and FRITZ!Repeaters in your network. Tap your device. If nothing is found, enter the address yourself.
2. Choose the FRITZ!Box user, enter the password and tap **Test connection**. The assistant shows if the login works and which rights are missing.
3. **Add** writes the FRITZ!Box to the settings.
4. **Read devices** lists your smart home devices and the devices in your network. Select radiator controls, outlets, lamps and so on, and phones for presence. AINs and MAC addresses are filled in for you.
5. Tap **Save** at the bottom and restart Homebridge.

<p align="center">
    <img src="https://raw.githubusercontent.com/2Qt2beStr8/homebridge-fritz-platform/master/docs/images/assistant.png" alt="Setup assistant with the connection test and the list of devices" width="380">
</p>

Existing entries are never changed, and devices that are already in the settings are marked. The normal form with all options is still there below the assistant. Groups from the FRITZ!Box have to be added there.

The search needs Homebridge in the same network as the FRITZ!Box. In Docker without host networking it may find nothing, then enter the address yourself.

## Quick start

1. In the FRITZ!Box open **Home Network → Network** and enable *Allow access for applications* and *Transmit status information via UPnP* ([details](docs/Installation.md)).
2. Create a FRITZ!Box user for Homebridge (**System → FRITZ!Box Users**) with the rights described in [docs/Installation.md](docs/Installation.md).
3. Install the plugin and use the [setup assistant](#setup-assistant) in the plugin settings. If you prefer to edit `config.json` yourself, a starting point for a FRITZ!Box 7690 is [example/example-config-7690.json](example/example-config-7690.json). Replace user name, password, device names and AINs with your own.
4. Restart Homebridge and check the log.

The example file is a template, not a tested configuration for your network.

## Status sensors (internet and update)

Two optional sensors show up in Apple Home as contact sensors. "Closed" means everything is fine, "open" means something needs your attention, so you can use them in automations and notifications.

| Sensor | Name in Apple Home | Opens when |
| --- | --- | --- |
| Internet | `<FRITZ!Box name> Internet` | the FRITZ!Box has no internet connection |
| Update | `<FRITZ!Box name> Update` | a new FRITZ!OS version is available (checked every 6 hours, written once to the log) |

Switch them on in the plugin settings under **Options → Status Sensors**, or in `config.json`:

```json
"options": {
  "status": { "internet": true, "update": true }
}
```

If the FRITZ!Box cannot be reached, the sensors keep their last value instead of raising a false alarm.

## More guides

- [Preparing the FRITZ!Box and its user](docs/Installation.md)
- [Call monitor](docs/Callmonitor.md): enable port 1012 on the FRITZ!Box
- [Telegram](docs/Telegram.md): create a bot and find the chat ID
- [Scripts for a reboot with several Homebridge instances](example/MultipleInstances.md)
- [Large example configuration](example/example-config.json) with almost every option
- [Tested devices](docs/Supported.md)

## Security

- Create a **separate FRITZ!Box user for Homebridge** (**System → FRITZ!Box Users**) with only the rights the plugin needs, as described in [docs/Installation.md](docs/Installation.md). Do not use your main account, and leave access from the Internet switched off for this user.
- The password is stored in the `config.json` of Homebridge, so keep your Homebridge backups private.
- When you report a problem, remove passwords and tokens from the config and the log first.

## Troubleshooting

| Problem | What to check |
| --- | --- |
| Plugin cannot log in | User name and password in the `devices` entry; the FRITZ!Box user needs the rights from [docs/Installation.md](docs/Installation.md). |
| No connection to the box | `host` and `port` (the example uses 49000); *Allow access for applications* and UPnP must be enabled in the FRITZ!Box. |
| Accessories disappear after switching to this plugin | Only one version of the plugin may be installed. Uninstall the old one first (see [Switching from another version](#switching-from-another-version-of-this-plugin)). |
| The settings page only shows "Switch now" or asks for a restart | The platform has a new name since version 7, see [Updating from version 6](#updating-from-version-6). |
| DNS over TLS is switched off | The "DNS Server" switch turns it off on the FRITZ!Box every time it is used. |
| Warning about the Node.js version | Supported: Node.js 20.15.1+, 22, 24 and 26. |
| Something else | Set `"debug": true` in the platform config, restart, and open an issue with the log (see [DEBUG.md](DEBUG.md)). Remove passwords and tokens from the log first! |

## Support

This is a community-maintained fork, offered **as is**. Bug reports are welcome on [GitHub](https://github.com/2Qt2beStr8/homebridge-fritz-platform/issues), but there is no guarantee of response time. Please include your FRITZ!Box model and FRITZ!OS version. You can write in English or German.

- [Report a bug](https://github.com/2Qt2beStr8/homebridge-fritz-platform/issues/new?template=bug_report.yml)
- [Request a feature](https://github.com/2Qt2beStr8/homebridge-fritz-platform/issues/new?template=feature_request.yml)

## Support the project

The plugin is free and stays free. If you like it, you can [buy me a coffee with PayPal](https://www.paypal.me/2Qt2beStr8). It is voluntary, and it does not unlock anything.

## Disclaimer

This plugin is an independent hobby project. It is **not an official product of FRITZ! (formerly AVM) or Apple**. Neither company is involved in it or responsible for it.

FRITZ!, FRITZ!Box, AVM, Apple, HomeKit and all other product and company names belong to their respective owners. They are only used to describe what the plugin works with.

You use the plugin at your own risk and without any warranty, see the [license](LICENSE).
