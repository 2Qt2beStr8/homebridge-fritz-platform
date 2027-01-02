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

> [!NOTE]
> This is a community fork of the original [homebridge-fritz-platform](https://github.com/SeydX/homebridge-fritz-platform) by [@SeydX](https://github.com/SeydX), which is no longer actively maintained for Homebridge 2. It continues the fork by [@minhtuannguyen](https://github.com/minhtuannguyen/homebridge-fritz-platform). Many thanks to both! See [Testing status](#testing-status) for what has been tested so far.

## Screenshots

<p>
  <img src="https://raw.githubusercontent.com/2Qt2beStr8/homebridge-fritz-platform/master/docs/images/apple-home.png" alt="Home app (in German, names changed): thermostats, outlet, Wi-Fi switches and presence" width="460">
  <img src="https://raw.githubusercontent.com/2Qt2beStr8/homebridge-fritz-platform/master/docs/images/assistant.png" alt="Settings page with sample devices: connection test and list of the devices" width="300">
</p>

## Why

The FRITZ!Box knows a lot about your home: who is there, whether the internet works, and what the radiators and outlets are doing. But it cannot show any of this in Apple Home. This plugin brings it into the Home app: with automations, Siri and notifications, next to all your other devices.

## At a glance

| Area | What you can do |
| --- | --- |
| **FRITZ!Box and FRITZ!Repeater** | Restart, switch the Wi-Fi (2.4 GHz, 5 GHz, guest), WPS, LEDs, key lock |
| **FRITZ!Box only** | DECT, answering machine, call deflection, ring lock, phonebook, alarm, wake-up call, DNS server, reconnect, broadband values, fallback internet, child lock |
| **Status** | Sensors for "the internet is down", "a FRITZ!OS update is available" and "a smart home device has a problem" |
| **Presence** | Shows over the Wi-Fi who is at home, also in the guest network |
| **Outlets** | FRITZ!DECT and FRITZ!Powerline: switch, power, temperature |
| **Electricity meter** | FRITZ!Smart Energy 250: power and meter reading, separately for consumption and feed-in |
| **Thermostats** | FRITZ!DECT and Comet DECT: temperature, humidity, open window, boost |
| **Templates and routines** | Apply templates and scenarios of the FRITZ!Box, activate or deactivate routines |
| **Buttons** | FRITZ!DECT 400 and 440, Telekom wall button, with 1 or 4 buttons, temperature and humidity |
| **Lamps** | On and off, brightness, color, adaptive lighting |
| **Blinds** | Rollotron DECT 1213 and similar |
| **Contact sensors and smoke detectors** | HAN-FUN sensors, for example from Telekom |
| **Call monitor** | A sensor for incoming and outgoing calls, with a filter for numbers |
| **Network** | Wake on LAN; a message when a device connects or disconnects |
| **Telegram** (optional) | Messages for calls, presence, devices, alarm, restarts and outlets |

- **Quick to set up:** an assistant finds your FRITZ!Box, tests the login and lists your devices.
- **Honest states:** if a command for a smart home device does not reach the FRITZ!Box, the Home app shows an error instead of a wrong state.
- **History:** many sensors, outlets and thermostats also have a history in the Eve app.
- **No cloud, no account:** the plugin talks to your FRITZ!Box directly in your network.

**What do you miss?** [Tell us your wish](https://github.com/2Qt2beStr8/homebridge-fritz-platform/issues/new?template=feature_request.yml). You are welcome to write in English or German.

## In 3 steps

| Step | What you do |
| :---: | --- |
| **1** | Create a user for Homebridge in the [FRITZ!Box](docs/Installation.md) and install `@2qt2bestr8/homebridge-fritz-platform` in Homebridge. |
| **2** | Open the plugin settings, tap **Search FRITZ!Box**, enter the login and choose your devices. |
| **3** | Tap **Save** and restart Homebridge. Your devices appear in the Home app. |

## How it works

<p align="center">
  <img src="https://raw.githubusercontent.com/2Qt2beStr8/homebridge-fritz-platform/master/docs/how-it-works.svg" alt="The plugin runs in Homebridge, talks to the FRITZ!Box in your network and shows its devices in the Home app." width="640">
</p>

## Contents

- [Requirements](#requirements)
- [Setup](#setup)
- [Setup assistant](#setup-assistant)
- [Updating from version 6](#updating-from-version-6)
- [Switching from another version of this plugin](#switching-from-another-version-of-this-plugin)
- [Status sensors](#status-sensors)
- [Boost](#boost)
- [Templates and routines](#templates-and-routines)
- [More guides](#more-guides)
- [Good to know](#good-to-know)
- [Configuration](#configuration)
- [Security](#security)
- [Troubleshooting](#troubleshooting)
- [Known limitations](#known-limitations)
- [Testing status](#testing-status)
- [Support the project](#support-the-project)
- [Disclaimer and license](#disclaimer-and-license)

## Requirements

| Component | Requirement |
| --- | --- |
| Homebridge | 1.6 or later, or 2.x |
| Node.js | 20.15.1 or later, 22, 24 or 26 (Homebridge 2 needs at least 22) |
| FRITZ!Box | In the same network as Homebridge |
| Setting in the FRITZ!Box | *Allow access for applications* and *Transmit status information via UPnP* are on |

## Setup

1. In the FRITZ!Box, open **Home Network > Network > Network Settings** and enable *Allow access for applications* and *Transmit status information via UPnP*.
2. Create a separate user for Homebridge under **System > FRITZ!Box Users**. The [guide](docs/Installation.md) shows which rights it needs.
3. In the Homebridge UI, go to **Plugins**, search for `@2qt2bestr8/homebridge-fritz-platform` and install it.
4. Open the plugin settings and set up your FRITZ!Box with the [assistant](#setup-assistant).
5. Tap **Save** at the bottom and restart Homebridge.

The settings page is in German if Homebridge is shown in German, and in English for every other language.

It is a good idea to run the plugin as a [child bridge](https://github.com/homebridge/homebridge/wiki/Child-Bridges). A restart then only affects this plugin. A child bridge has to be added to the Home app once.

<details>
<summary>Installation with npm</summary>

```bash
sudo npm install -g @2qt2bestr8/homebridge-fritz-platform
sudo hb-service restart
```

Installing from a local clone is described in [docs/Development.md](docs/Development.md).

</details>

## Setup assistant

The plugin settings start with **Set up a FRITZ!Box**.

1. **Search FRITZ!Box** finds FRITZ!Boxes and FRITZ!Repeaters in your network. Tap your device. If nothing is found, enter the address yourself.
2. Choose the FRITZ!Box user, enter the password and tap **Test connection**. The assistant shows if the login works and which rights are missing.
3. **Add** writes the FRITZ!Box to the settings.
4. **Read devices** lists your smart home devices and groups, your templates and routines and the devices in your network. Select radiator controls, outlets, lamps and so on, and phones for presence. AINs and MAC addresses are filled in for you.
5. Tap **Save** at the bottom and restart Homebridge.

Existing entries are never changed, and devices that are already in the settings are marked. The normal form with all options is still there below the assistant.

The search needs Homebridge in the same network as the FRITZ!Box. In Docker without host networking it may find nothing, then enter the address yourself.

## Updating from version 6

From version 7 on, the platform in the `config.json` is called `FritzBoxHome` instead of `FritzPlatform`. Everything keeps working with the old name, but the settings page can only be used after the switch:

1. Make a backup first (Homebridge UI → **Settings** → **Backup**).
2. Update the plugin and **restart Homebridge**.
3. Open the plugin settings and tap **Switch now**. Only the name is changed.
4. Restart Homebridge together with its user interface (in Docker the whole container).

Your settings, rooms and automations stay.

## Switching from another version of this plugin

Your existing configuration keeps working, and the accessories and history that Homebridge has stored are picked up again.

1. Make a backup first (Homebridge UI → **Settings** → **Backup**).
2. **Uninstall** the old package (`homebridge-fritz-platform` or `@minguyen68/homebridge-fritz-platform`). Do not keep two versions installed at the same time: Homebridge could not tell which one owns the old platform name `FritzPlatform` and would remove the cached accessories.
3. Install `@2qt2bestr8/homebridge-fritz-platform` (see below) and restart Homebridge.
4. Open the plugin settings, tap **Switch now** to change to the new platform name, and restart Homebridge together with its user interface (in Docker the whole container). Why this is needed is explained [above](#updating-from-version-6).

## Status sensors

Three optional sensors show up in Apple Home as contact sensors. "Closed" means everything is fine, "open" means something needs your attention, so you can use them in automations and notifications.

| Sensor | Name in Apple Home | Opens when |
| --- | --- | --- |
| Internet | `<FRITZ!Box name> Internet` | the FRITZ!Box has no internet connection |
| Update | `<FRITZ!Box name> Update` | a new FRITZ!OS version is available (checked every 6 hours, written once to the log) |
| Problem | `<FRITZ!Box name> Problem` | a smart home device has a low battery, a valve that does not move, or can not be reached |

Switch them on in the plugin settings under **Options → Status Sensors**, or in `config.json`:

```json
"options": {
  "status": { "internet": true, "update": true, "problem": true, "problemIgnore": ["Christmas lights"] }
}
```

The **problem sensor** checks all smart home devices of the FRITZ!Box every 5 minutes, also those that are not shown in Apple Home. Which device has which problem is written to the log. A low battery or a valve error counts after about 10 minutes, a device that can not be reached after 30 minutes. With **Ignored Devices** (`problemIgnore`) you leave out devices by name or AIN, for example an outlet that is only plugged in at Christmas.

If the FRITZ!Box cannot be reached, the sensors keep their last value instead of raising a false alarm.

## Boost

Turn on **Boost Switch** for a thermostat, and a second switch `<name> Boost` appears. It opens the radiator completely and goes back to the temperature from before after **Boost Duration** (10 minutes if empty). Switch it off to stop earlier. Needs FRITZ!OS 7.20 or later. It is available for single thermostats, not for groups.

## Templates and routines

What you have created in the FRITZ!Box under **Smart Home** can be started from Apple Home, for example in a scene or an automation.

- **Template or scenario:** a switch that applies it. It goes off again by itself.
- **Routine:** a switch that is on while the routine is active. Use it to activate or deactivate the routine. Needs FRITZ!OS 7.39 or later.

The assistant lists them with **Read devices**. By hand, add them under **Templates and Routines**, or in `config.json`:

```json
"templates": [
  { "active": true, "name": "Holiday", "kind": "template" },
  { "active": true, "name": "Night light", "kind": "routine" }
]
```

If the name in Apple Home should be different from the name in the FRITZ!Box, enter the name in the FRITZ!Box as `identifier`.

## More guides

- [Preparing the FRITZ!Box and its user](docs/Installation.md)
- [Call monitor](docs/Callmonitor.md): enable port 1012 on the FRITZ!Box
- [Telegram](docs/Telegram.md): create a bot and find the chat ID
- [Scripts for a reboot with several Homebridge instances](example/MultipleInstances.md)
- [Tested devices](docs/Supported.md)

## Good to know

- **Presence:** phones leave the Wi-Fi for a short time to save power. A delay of **180 seconds** before someone counts as away works well. The assistant enters it for you.
- **Electricity meter:** Apple Home has no electricity meters. The power is shown as a light sensor there, 350 lx mean 350 watts. The Eve app shows watts, kWh and the history. In the form, add `-1` to the AIN for consumption or `-2` for feed-in.
- **DNS server:** this switch turns off DNS over TLS on the FRITZ!Box every time it is used.
- **Box not reachable:** the sensors keep their last state, so there is no false alarm.

## Configuration

The settings page writes this for you. Example for `config.json`:

```json
{
  "platform": "FritzBoxHome",
  "name": "FritzBox",
  "devices": [
    {
      "active": true,
      "name": "FritzBox",
      "host": "192.168.178.1",
      "port": 49000,
      "username": "YOUR_FRITZBOX_USER",
      "password": "YOUR_FRITZBOX_PASSWORD",
      "ssl": true,
      "tr064": true,
      "connection": "dsl",
      "master": true,
      "wifiUnits": 2,
      "options": { "wifi_guest": "switch" }
    }
  ],
  "smarthome": [
    { "active": true, "name": "Outlet", "ain": "000000000000", "accType": "switch", "energy": true }
  ],
  "presence": [
    { "active": true, "name": "Anna", "address": "192.168.178.50", "accType": "occupancy", "offDelay": 180 }
  ]
}
```

| Setting | Meaning |
| --- | --- |
| `devices` | Your FRITZ!Box and your FRITZ!Repeaters. One FRITZ!Box has to be the `master`. |
| `connection` | `dsl`, `cable` or `repeater` |
| `ssl` | Encrypted connection to the FRITZ!Box |
| `smarthome` | FRITZ!DECT and other smart home devices, each with its AIN |
| `templates` | Templates, scenarios and routines of the FRITZ!Box |
| `presence` | Phones, with their IP or MAC address |
| `offDelay` | How many seconds to wait before someone counts as away |
| `debug` | Write more to the log |

More examples: [FRITZ!Box 7690](example/example-config-7690.json) and [almost every option](example/example-config.json).

## Security

- Create a **separate FRITZ!Box user for Homebridge** with only the rights the plugin needs, as described in the [guide](docs/Installation.md). Do not use your main account, and leave access from the internet switched off for this user.
- The password is stored in the `config.json` of Homebridge, so do not share your backups.
- With **SSL**, the connection to the FRITZ!Box is encrypted. If the box does not answer with HTTPS, the plugin uses HTTP and writes a warning to the log. The certificate of the box is not checked, because it is self-signed. So SSL protects against eavesdropping, but not against a device in your network that pretends to be the FRITZ!Box.
- Without Telegram, the plugin sends nothing to the internet. It collects no data.
- Remove passwords and tokens from the config and the log before you publish them.

## Troubleshooting

| Log | What to do |
| --- | --- |
| `The FRITZ!Box refused the login` | Check the user name, the password and the [rights of the user](docs/Installation.md). **Test connection** in the assistant shows what is missing. |
| `The FRITZ!Box does not know this address` | Enable *Allow access for applications* in the FRITZ!Box and check the address. |
| `The FRITZ!Box refuses the connection` | Check the port (49000) and *Allow access for applications*. |
| `The host name cannot be resolved` | Enter the IP address, usually `192.168.178.1`. |
| `The FRITZ!Box does not support this function` | Your FRITZ!Box or its FRITZ!OS version cannot do this. An update may help. |
| `does not answer with HTTPS, using HTTP` | Everything keeps working, but not encrypted. The plugin tries HTTPS again every 10 minutes. |

**Your accessories disappeared after switching to this plugin?** Only one version of the plugin may be installed. Uninstall the old one first, see [Switching from another version](#switching-from-another-version-of-this-plugin).

**The settings page only shows "Switch now" or asks for a restart?** The platform has a new name since version 7, see [Updating from version 6](#updating-from-version-6).

Still stuck? Turn on **Debug Log** in the plugin settings, restart Homebridge and [report a bug](https://github.com/2Qt2beStr8/homebridge-fritz-platform/issues/new?template=bug_report.yml) with the log. More tips are in [DEBUG.md](DEBUG.md). Please include your FRITZ!Box model and FRITZ!OS version. You can write in English or German. This is a hobby project, so there is no guaranteed response time.

## Known limitations

- The search for the FRITZ!Box needs Homebridge in the same network. In Docker without host networking it may find nothing. Then enter the address yourself.
- Apple Home only shows normal states. Extra values such as watts, kWh or the broadband speed need another app, for example Eve.
- Not every FRITZ!Box and every FRITZ!OS version supports every function.

## Testing status

| | Status |
| --- | --- |
| Automatic tests on Node.js 20, 22, 24 and 26 | Yes, with every change |
| FRITZ!Box 7690 with Homebridge 2: Wi-Fi, outlet, thermostats, temperature, presence, status sensors | Yes |
| FRITZ!Box 4060 and 7490 as a repeater in the mesh | Yes, reported by a user |
| FRITZ!Box 7690: boost, templates and routines | Yes |
| Problem sensor: reporting a problem | Not yet on real devices |
| Other devices | See the [list of tested devices](docs/Supported.md), most of it comes from the original plugin |
| FRITZ!Smart Energy 250 | Not yet on real devices |
| Broadband: current speed, public IP address and online time | Not yet on real devices |
| Fallback internet | Not yet on real devices |

Does another device work for you? [Tell us what works](https://github.com/2Qt2beStr8/homebridge-fritz-platform/issues/new/choose).

## Support the project

The plugin is free and stays free. If you like it, you can [buy me a coffee with PayPal](https://www.paypal.me/2Qt2beStr8). It is voluntary, and it does not unlock anything.

## Disclaimer and license

- This is an independent hobby project. It is **not an official product of FRITZ! (formerly AVM), Apple or Homebridge**. None of them is involved in it or responsible for it.
- FRITZ!, FRITZ!Box, AVM, Apple, Apple Home, HomeKit, Siri, Homebridge and all other product and company names belong to their respective owners. They are only used to describe what the plugin works with.
- The software is provided "as is", without warranty of any kind, and you use it at your own risk. See the [license](./LICENSE).

**License:** [MIT](./LICENSE). Release history: [CHANGELOG](./CHANGELOG.md).
