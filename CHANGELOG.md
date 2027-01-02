# Changelog

# v7.1.0-beta.1 - 2027-01-02 (test version)

## New
- **Problem sensor:** a contact sensor that opens when a smart home device has a low battery, a valve that does not move or can not be reached. The log says which device it is. Devices can be left out.
- **Boost:** an additional switch for a thermostat that opens the radiator completely for some minutes (FRITZ!OS 7.20 or later).
- **Templates and routines:** switches for the templates, scenarios and routines of the FRITZ!Box (routines need FRITZ!OS 7.39 or later).
- The setup assistant now offers groups, templates and routines, and it recognizes smoke detectors.

## Other Changes
- The plugin only follows redirects that stay on the same device, and never from HTTPS to HTTP.

All new functions are off until you switch them on. Existing settings are not changed.

# v7.0.4 - 2026-12-29

## Bug Fixes
- If a command does not reach the FRITZ!Box, Apple Home now shows an error and keeps the old state. Before, a thermostat could show "off" although it kept heating. This applies to thermostats, outlets, switches, lamps, blinds and the child lock.
- If a new temperature could not be sent, the thermostat shows the last temperature again.
- Smoke detectors and contact sensors keep their last state if the FRITZ!Box does not know the current one. Before, they showed "no smoke" or "closed".

Existing settings are not changed.

# v7.0.3 - 2026-12-29

## Bug Fixes
- With SSL enabled, the requests for smart home devices and for some switches (such as LED, DECT, DNS server) are now encrypted, too. Before, they always used HTTP, only TR-064 used HTTPS ([#70](https://github.com/2Qt2beStr8/homebridge-fritz-platform/issues/70)).
- If the web interface of a box does not answer with HTTPS on port 443, the plugin keeps working with HTTP, writes one warning to the log and tries HTTPS again every 10 minutes.

Without SSL nothing changes. Existing settings are not changed.

# v7.0.2 - 2026-12-29

## New
- The plugin is now **Certified by Homebridge**.
- A **Donate** button in the Homebridge UI, for everyone who wants to support the plugin. It is voluntary, and the plugin stays free.

## Other Changes
- Both guides have a section of their own for the update from version 6.

Existing settings are not changed.

# v7.0.1 - 2026-12-28

**Update from version 6: restart Homebridge first, then tap "Switch now".**

## Bug Fixes
- "Switch now" is only offered when version 7 is running. If it was tapped after an update from version 6 without a restart in between, and the plugin runs on the main bridge, the stored accessories did not get the new name and were removed. Until the restart the settings page asks for it.

## Other Changes
- DNS Server: the help text says that this switch also turns off DNS over TLS on the FRITZ!Box.

# v7.0.0 - 2026-12-28

## New Name
- The plugin is now called "FritzBox Home", and the platform in the `config.json` is called `FritzBoxHome` instead of `FritzPlatform`. So it can be told apart from the original plugin. The npm package keeps its name.

## What You Have to Do
- Nothing at first: configurations with the old name keep working after the update.
- To change the settings, restart Homebridge first, then open them and tap "Switch now". Only the name is changed, after a backup of the configuration. Then restart Homebridge together with its user interface (in Docker the whole container).
- Rooms, names and automations in Apple Home stay, because the stored accessories get the new name, too.

Please make a backup of Homebridge before the switch.

# v6.7.0 - 2026-12-28

## New
- The complete settings page is in German if Homebridge is set to German. This also works if the language of Homebridge is "Auto" and the browser is German. All other languages get the English page.

## Other Changes
- Settings page: better headings in the sections, for example "Wake on LAN" instead of "Wol".
- The German guide uses the German names of the settings.

Existing settings are not changed.

# v6.6.2 - 2026-12-28

## Bug Fixes
- Outlets and electricity meters: if the FRITZ!Box does not know the power, energy or voltage for a moment, the last value is kept. Before, it became 0.
- Host: a user name or other additions in the address (`user@192.168.178.1`, `192.168.178.1/?x`) are ignored.

# v6.6.1 - 2026-12-28

## Bug Fixes
- Thermostats: if the room was warm enough, Apple Home showed "cooling". A radiator control can not cool, so it now reports "idle".

## Other Changes
- The guides show an example from Apple Home.

# v6.6.0 - 2026-12-28

## New
- Setup assistant at the top of the plugin settings, in English and German. It searches FRITZ!Boxes and FRITZ!Repeaters in the network, offers the FRITZ!Box users to choose from, tests the login and adds the device to the settings.
- The assistant reads the smart home devices from the FRITZ!Box and adds the selected ones with AIN, type and options.
- Phones and other network devices can be selected for presence, the MAC address is filled in.
- Connection test, also for devices that are already in the settings. It shows if the login works and which rights the FRITZ!Box user is missing.
- If "Allow access for applications" is switched off in the FRITZ!Box, the assistant says so and tells where to switch it on.

## Other Changes
- The guides explain the assistant.
- New icon.

Existing settings are not changed. The normal form is still there below the assistant.

# v6.5.1 - 2026-12-26

The complete code and all guides were checked a third time. The plugin was started with every kind of accessory and every option, with more than 3000 configurations with wrong values and with more than 400 unusual answers of a simulated FRITZ!Box. Existing configurations keep working. Tested on a FRITZ!Box 7690 with Wi-Fi, outlet, thermostats, presence, temperature, humidity and status sensors. Everything else was only tested automatically.

## Bug Fixes
- Security: the password of the FRITZ!Box was also stored in the accessory cache of Homebridge.
- Security: the developer output (`DEBUG=fritzbox:*`, not the option "Debug Log" of the plugin) contained the password and the session id of the FRITZ!Box. Both are masked now, as well as the login of the internet provider in the debug log.
- Connection: if the switch to HTTPS failed at the start, the plugin used HTTP until the next restart. It now tries again every 10 minutes and writes a warning to the log.
- Temperature, humidity, thermostats and blinds: if the FRITZ!Box does not know a value, the last one is kept. Before, it became 0, which could start automations.
- Groups of the type "Switch & Lightbulb": the lamp was always shown as off. Groups of lamps also show brightness and color if the FRITZ!Box only reports them for the single lamps.
- Changing the type of a smart home device (for example from "Button" to "Temperature") or the number of buttons left the old tiles in the Home app.
- DNS server and fallback internet as "Characteristic": their state was never read from the FRITZ!Box.
- Call deflection: with several deflections only the first one was used for the state of the switch.
- Call monitor: two calls at the same time were mixed up. The sensor now stays open until the last call has ended, and the log and Telegram name the right number.
- Call monitor: if the connection was lost during a call, the sensor stayed open until the next call.
- Call monitor: numbers on the blacklist never trigger the sensor or a message. Before, this depended on the other filters. Only numbers under "Filter Incoming From number" are always reported.
- Call monitor: numbers in the filters may contain spaces. Calls without a number are shown as "Unknown".
- Mistakes in a manually edited `config.json` (for example a missing list or a number as name) no longer stop the plugin or Homebridge. They are reported in the log, and no accessory is removed because of them.
- Without the setting "TR064" in the `config.json` nothing worked. It is now switched on unless it is explicitly switched off.
- An error while creating one new accessory no longer stops the start of all others.

## Other Changes
- Broadband: the speed values are read with one request instead of two.
- Watch network: "Polling" can be set to 10 seconds, as the settings page already allowed.
- Plugin settings: clearer texts, the setting "IGD" without any effect was removed.
- Unused code of older versions was removed, including two files of the history module and four packages that were only needed for development.
- Guides: corrected Node.js versions, more links in the German guide, information for developers in one place, clearer disclaimer.

# v6.5.0 - 2026-12-26

The complete code and all guides were checked a second time. Existing configurations keep working. Tested on a FRITZ!Box 7690 with Wi-Fi, outlet, thermostats, presence, temperature, humidity and status sensors. Everything else was only tested automatically with a simulated FRITZ!Box.

## Notable Changes
- New device type "Electricity Meter" for the FRITZ!Smart Energy 250 (Smart Home > Accessory Type). Enter the AIN with `-1` at the end for consumption or `-2` for feed-in. The Eve app shows watts, kWh and the history. Apple Home has no type for meters and shows the power as a light sensor (1 lx = 1 W), which also works in automations. **Not tested on real devices yet**, feedback is welcome.
- Security: updated `xml2js`, `form-data` and `ping`. `npm audit` no longer reports any vulnerabilities for the installed plugin (before: 2 moderate).

## Bug Fixes
- Presence: a device that is not in the device list of the FRITZ!Box and is looked up by its address kept its last state forever.
- Presence: an error with one person no longer stops the update of all others.
- Presence with "Ping": a device that only answers a ping no longer switches between present and gone all the time. The ping is only used if the FRITZ!Box shows the device as disconnected.
- Lights: Apple's adaptive lighting was switched off again by the plugin after a few seconds (not tested on real devices).
- Lights: with "Color" but without "Brightness" the brightness slider had no effect.
- Groups of the type "Switch & Lightbulb": switching the lamp in the Home app had no effect.
- Thermostat groups: a weak battery is reported as soon as one thermostat has one. Before, all of them had to be weak.
- Temperature sensor with the option "Humidity Sensor": the humidity always stayed at 0.
- Wake up: the call ends after the configured duration. Before, this setting had no effect.
- Telegram: messages with a name like "Max_Mueller" got lost. They are now sent as plain text. Errors show the reason given by Telegram.
- FRITZ!Box switch: after a reboot command the box was sometimes reported as "back again" before it had restarted, and the script for the end of the reboot ran too early.
- Eve: an empty history file, for example after a power failure, blocked the history of this device.
- One accessory with an error no longer stops the setup of all others.
- The host of the FRITZ!Box may also be entered as `http://192.168.178.1`.
- Plugin settings: the option "Humidity Sensor" is now also shown for devices of the type "Temperature", for example a FRITZ!DECT 440.
- Plugin settings: the option "Read Only" for outlets and groups was never shown.

## Other Changes
- Plugin settings: spelling mistakes and wrong hints corrected, the two choices of "Fallback Internet" have the correct type.
- Guides for the call monitor and Telegram rewritten, `DEBUG.md` explains the most common errors, `CONTRIBUTING.md` explains how to help.
- `package.json` names SeydX as the author of the original plugin.

# v6.4.1 - 2026-12-25

The complete code was reviewed, and many bugs were fixed, most of them inherited from the original plugin. All accessories, services and settings keep their names, existing configurations keep working. Tested on a FRITZ!Box 7690 with Wi-Fi, outlet, thermostats, presence and status sensors. Call monitor, phonebook, light groups and watch network were only tested automatically with a simulated FRITZ!Box.

## Bug Fixes
- Call monitor: the connection to the FRITZ!Box is rebuilt automatically after it was lost, for example after a FRITZ!Box restart. Before, the call monitor stayed silent until Homebridge was restarted.
- Call monitor: a malformed message or phonebook can no longer crash the plugin.
- Watch network: without a value for "Polling" the FRITZ!Box was asked hundreds of times per second. It is now checked every 30 seconds.
- Call monitor: without a configured port the whole plugin could not start. It now uses 1012.
- Call monitor: the sensor could stay open after a call if only some of the number filters were set. Only the last entry of the blacklist was used. Several messages at once are now processed correctly.
- Smart home: a group of the type "Switch & Lightbulb" stopped the update of all smart home devices after it.
- Smart home: a group or device whose name or AIN is part of another one could be mixed up. An exact match is now preferred.
- Smart home: a FRITZ!Box with exactly one device in its network list or without smart home devices caused errors.
- Buttons: the very first press of a button was ignored.
- DECT, ring lock and LED (old firmware): the state of the switches was not read correctly.
- Fallback internet: the option "Switch" had no effect (not tested on real devices).
- Presence, Wake on LAN and watch network: MAC addresses in lower case or with "-" are accepted.
- Presence: a waiting time that began before a restart is no longer counted.
- Phonebook: a single contact, an empty number or a country prefix like "49" no longer cause wrong results or errors.
- Internet sensor: reports an outage only if neither of the two connection types of the FRITZ!Box is connected.
- Thermostat: the valve position goes back to 0 when the target temperature is reached.
- Eve: the open duration of contact sensors is written to the correct field.

## Other Changes
- New German guide (`docs/README.de.md`) with step-by-step installation, linked at the top of the README.
- README: overview graphic, new sections for the status sensors and for security, shorter installation part.
- The page about the FRITZ!Box user no longer recommends access from the Internet.
- Direct links to the forms for bug reports and feature requests in the README, in the plugin settings and in the plugin list of Homebridge.
- The help texts for the waiting times of presence and network devices explain what happens if they are empty.
- Session ids of the FRITZ!Box are masked in the log.
- Removed unused files and the dependency `rxjs`.
- New automatic test that starts the complete plugin with a simulated FRITZ!Box.

# v6.4.1-beta.4 - 2026-12-24 (test version)

The complete code was reviewed. All accessories, services and settings keep their names, existing configurations keep working.

## Bug Fixes
- Watch network: without a value for "Polling" the FRITZ!Box was asked hundreds of times per second. It is now checked every 30 seconds.
- Call monitor: without a configured port the whole plugin could not start. It now uses 1012.
- Call monitor: the sensor could stay open after a call if only some of the number filters were set. Only the last entry of the blacklist was used. Several messages at once are now processed correctly.
- Smart home: a group of the type "Switch & Lightbulb" stopped the update of all smart home devices after it.
- Smart home: a group or device whose name or AIN is part of another one could be mixed up. An exact match is now preferred.
- Smart home: a FRITZ!Box with exactly one device in its network list or without smart home devices caused errors.
- Buttons: the very first press of a button was ignored.
- DECT, ring lock and LED (old firmware): the state of the switches was not read correctly.
- Fallback internet: the option "Switch" had no effect (not tested on real devices).
- Presence, Wake on LAN and watch network: MAC addresses in lower case or with "-" are accepted.
- Presence: a waiting time that began before a restart is no longer counted.
- Phonebook: a single contact, an empty number or a country prefix like "49" no longer cause wrong results or errors.
- Internet sensor: reports an outage only if neither of the two connection types of the FRITZ!Box is connected.
- Thermostat: the valve position goes back to 0 when the target temperature is reached.
- Eve: the open duration of contact sensors is written to the correct field.

## Other Changes
- Session ids of the FRITZ!Box are masked in the log.
- The help texts for the waiting times of presence and network devices explain what happens if they are empty.
- Documentation: the page about the FRITZ!Box user no longer recommends access from the Internet. Links and images point to this repository, the example configuration is valid JSON.
- Removed unused files and the dependency `rxjs`.
- New automatic test that starts the complete plugin with a simulated FRITZ!Box.

# v6.4.1-beta.3 - 2026-12-23 (test version)

## Notable Changes
- Easier to report problems: the README (Support section), the "Bug-Report" link in the Homebridge plugin list and the footer of the plugin settings now link directly to the bug report and feature request forms. The forms remind you to remove passwords and tokens.
- No change to how the plugin works.

# v6.4.1-beta.2 - 2026-12-23 (test version)

## Notable Changes
- Documentation only, no change to how the plugin works:
  - README: new overview graphic, the list of supported devices is now at the top, new sections for the status sensors and for security (separate FRITZ!Box user), shorter installation part, more badges.
  - The instructions for installing from a local clone moved to `docs/Development.md`.

# v6.4.1-beta.1 - 2026-12-23 (test version)

## Notable Changes
- Call monitor (only if you use it): the connection to the FRITZ!Box is now rebuilt automatically after it was lost, for example after a FRITZ!Box restart, with a growing waiting time (10 seconds up to 5 minutes). Before, the call monitor stayed silent until Homebridge was restarted.
- Call monitor: a malformed message or phonebook can no longer crash the plugin; the error is written to the log instead.
- More search keywords for the plugin catalog (homekit, wifi, router, thermostat, ...).
- GitHub: issue forms for bug reports and feature requests.

# v6.4.0 - 2026-12-22

## Notable Changes
- New optional status sensors (Options > Status Sensors), shown in Apple Home as contact sensors that "open" when something needs attention:
  - **Internet Sensor**: no internet connection.
  - **Update Sensor**: a new FRITZ!OS update is available (checked every 6 hours, written once to the log).
  If the FRITZ!Box cannot be reached, the sensors keep their last value instead of reporting a false alarm. Tested on a FRITZ!Box 7690 for several days; the alarm states have not been triggered on a real device yet (no outage, no update in that time).
- If the FRITZ!Box cannot be reached for more than 5 minutes, one warning is written to the log, and one message when it is reachable again. Short interruptions stay quiet as before.
- Typical FRITZ!Box problems (wrong password, TR-064 switched off, missing user rights, unknown host) now get a short hint in the log in plain language, at most once per 10 minutes.
- Plugin settings page: help texts for all sections that had none; wrong title of the polling section fixed.
- Broadband option: besides the maximum speed it can show the current download and upload speed, the public IP address and the online time (Eve-style values). **These new values have not been tested on real devices.** They need the FRITZ!Box switch to be visible ("Hide Switch" off). A change of the public IP address is written to the log.
- A device that was switched from "button" back to "temperature" (e.g. FRITZ!DECT 440) no longer shows "unconfigured button" in the Home app: the old button services are removed automatically.
- New plugin icon (`branding/`), used in the README.
- Debug only: with `"debug": true` the first result and every change of the status sensors is written to the log.

# v6.4.0-beta.8 - 2026-12-18 (test version)

## Notable Changes
- New status sensors (Options > Status Sensors), both shown in Apple Home as contact sensors that "open" when something needs attention:
  - **Internet Sensor**: no internet connection.
  - **Update Sensor**: a new FRITZ!OS update is available (checked every 6 hours, written once to the log).
- If the FRITZ!Box cannot be reached, the sensors keep their last value instead of reporting a false alarm.

# v6.4.0-beta.7 - 2026-12-17 (test version)

## Notable Changes
- Broadband help text now says that the values need the FRITZ!Box switch to be visible ("Hide Switch" off).

# v6.4.0-beta.6 - 2026-12-17 (test version)

## Notable Changes
- Plugin settings page: the help text of the section "Options" was repeated under every sub-section; descriptions of sections that only contain other sections were removed.

# v6.4.0-beta.5 - 2026-12-17 (test version)

## Notable Changes
- A device that was switched from "button" back to "temperature" (e.g. FRITZ!DECT 440) no longer shows "unconfigured button" in the Home app: the old button services are removed automatically.

# v6.4.0-beta.4 - 2026-12-17 (test version)

## Notable Changes
- Broadband option: besides the maximum speed it now shows the current download and upload speed, the public IP address and the online time (Eve-style values). A change of the public IP address is written to the log. Values are refreshed in the background.

# v6.4.0-beta.3 - 2026-12-17 (test version)

## Notable Changes
- Plugin settings page: help texts for all sections that had none, wrong title of the polling section fixed.
- If the FRITZ!Box cannot be reached for more than 5 minutes, one warning is written to the log, and one message when it is reachable again.
- Typical FRITZ!Box problems (wrong password, TR-064 switched off, missing user rights, unknown host) now get a short hint in the log in plain language, at most once per 10 minutes.

# v6.4.0-beta.1 - 2026-12-17 (test version)

## Notable Changes
- If the FRITZ!Box cannot be reached for more than 5 minutes, one warning is written to the log, and one message when it is reachable again. Short interruptions stay quiet as before.

# v6.3.0 - 2026-12-17

## Notable Changes
- The FRITZ!Box communication library (`@seydx/fritzbox`, unmaintained since 2021) is now part of the plugin (`src/lib/fritzbox`, MIT, see `NOTICE.md`) and uses Node's built-in HTTP instead of the outdated packages `got`, `cheerio`, `@mreal/digest-auth` (with `crypto-js`, `sha.js`, `class-validator`, ...). This removes the dependencies with known security warnings; the number of installed packages drops considerably.
- The FRITZ!Box password is no longer written to the debug log.
- Behaviour and configuration are unchanged. If anything misbehaves, install 6.2.4 again.

# v6.2.4 - 2026-12-16

## Notable Changes
- Preparation for the Homebridge verification: `supports-hap` keyword, plugin settings schema converted to a standard object schema with `required` lists (fields that are only needed for some device types are no longer marked as required in the form). No change to how the plugin works.

# v6.2.3 - 2026-12-16

## Notable Changes
- Debug only: if a button device (e.g. FRITZ!DECT 440) delivers no readable button data, the raw FRITZ!Box data of that device is written to the log once (needs `"debug": true`). No change for normal operation.

# v6.2.2 - 2026-12-16

## Notable Changes
- Documentation only: bilingual quick start, troubleshooting table, support note, FRITZ!Box 7690 example configuration, new bug report template, links point to this fork, removed the inherited FUNDING.yml. No code changes.

# v6.2.1 - 2026-12-16

## Notable Changes
- Added support for Node.js 26 (`engines`: `^20.15.1 || ^22 || ^24 || ^26`); CI now also tests Node 26.

# v6.2.0 - 2026-12-16

## Notable Changes
- Published as `@2qt2bestr8/homebridge-fritz-platform`. Platform name (`FritzPlatform`) and configuration are unchanged.
- **Breaking:** Node.js 18 is no longer supported. Supported: Node.js 20.15+, 22 and 24.
- Removed the `googleapis` dependency: `fakegato-history` is now bundled without its Google Drive backup (the plugin only used file storage). History data stays compatible.
- Removed `moment`; time handling uses native `Date`.
- Fix: the ring lock (`extras`) sent an invalid end hour when no start/end time was configured.
- Added automated tests and CI (Node 20, 22, 24) and a release workflow with npm provenance.

# v6.1.2 - 2026-05-20

## Notable Changes
- Added support for Node.js 24
  - `engines`: `node: ^18.20.4 || ^20.15.1 || ^22 || ^24`

# v6.1.0 - 2026-04-30

## Notable Changes
- **Homebridge v2 support**
  - The plugin is now compatible with Homebridge v2 / HAP-NodeJS v1 while remaining backward compatible with Homebridge v1.
  - Custom Services and Characteristics rewritten using ES6 class syntax (HAP-NodeJS v1 made `Service` and `Characteristic` ES6 classes that cannot be invoked without `new`).
  - Replaced deprecated `Service.BatteryService` with `Service.Battery`.
  - Replaced deprecated `Characteristic.Formats/Units/Perms` with `hap.Formats/Units/Perms`.
  - Bumped `engines`: `homebridge: ^1.6.0 || ^2.0.0-beta.0`, `node: ^18.20.4 || ^20.15.1 || ^22`.

## Other Changes
- Logger now silently ignores transient FritzBox network errors (`EPIPE`, `ECONNRESET`, `ETIMEDOUT`, `ECONNABORTED`, `ECONNREFUSED`, `EHOSTUNREACH`, `ENETUNREACH`, `EAI_AGAIN`, and `'No Response'`). They are still visible when `debug` is enabled.
- Updated runtime dependencies (`fakegato-history`, `form-data`, `fs-extra`, `moment`).

# v6.0.18 - 2021-10-06

## Bugfixes
- Minor Bugfixes

# v6.0.17 - 2021-10-06

## Other Changes
- Updated dependencies

## Bugfixes
- Fixed an issue where smarthome thermostat groups did not display the average current temperature
- Fixed an issue where starting wps failed and showed wrong state
- Fixed an issue where setting thermostat to max temperature (via FritzBox) displayed wrong state/temperature in HomeKit
- Fixed an issue where scenes/automations do not work properly with Smarthome thermostats
- Minor Bugfixes

# v6.0.16 - 2021-09-21

## Notable Changes
- **Presence**
  - Guest Wifi Presence: Occupancy/Motion sensor which will be triggered if someone is connected to the guest wifi (master device)

## Bugfixes
- Fixed an issue where number lookup didnt work properly (callmonitor)
- Fixed an issue where turning on the deflection affected only the first deflection in the list
- Minor Bugfixes

# v6.0.15 - 2021-09-19

## Other Changes
- Updated dependencies

## Bugfixes
- Fixed an issue where smarthome thermostat groups did not display the average current temperature
- Fixed an issue where smarthome buttons did not work properly
- Fixed an issue where router led state did not work properly
- Minor bug fixes

# v6.0.14 - 2021-07-08

## Bugfixes
- Fixed an issue where thermostats did not display the temperature value of the external temperature when `externTemperatureSensor` is enabled

# v6.0.13 - 2021-07-08

## Bugfixes
- Fixed an issue where changing color of smarthome lightbulbs showed wrong color/saturation

# v6.0.12 - 2021-07-08

## Notable Changes
- **Smarthome**
  - Changed "Humidity Sensor" from built-in sensor to a separate humidity sensor accessory
  - Added new `externTemperatureSensor` option for thermostat accessories to use the temperature value from the external temperature sensor setted up in the FritzBox GUI

## Other Changes
- Reduced minimum polling timer to `1`

## Bugfixes
- Fixed an issue where enabling temperature or humidity doesnt work for several smarthome accessories
- Fixed an issue where receiving an error during sending a telegram message caused homebridge to crash
- Fixed an issue where thermostat `open window switch` caused a warning on startup
- Minor bug fixes

# v6.0.11 - 2021-07-04

## Other Changes
- Updated dependencies
  
## Bugfixes
- Fixed an issue where buttons with 4 channels didnt work properly

# v6.0.10 - 2021-06-28

## Bugfixes
- Fixed an issue where authentication with a complex password didnt work

# v6.0.9 - 2021-06-28

## Bugfixes
- Fixed an issue where changing lightbulb color didnt work

# v6.0.8 - 2021-06-27

## Bugfixes
- Fixed an issue where restarting a router failed
- Minor bug fixes

# v6.0.7 - 2021-06-27

## Bugfixes
- Fixed an issue where presence user throw an erorr if it could not be found manually or in the hosts list
- Minor bug fixes
  
# v6.0.6 - 2021-06-27

## Other Changes
- Updated dependencies

## Bugfixes
- Fixed an issue where restarting a router failed
- Minor bug fixes

# v6.0.5 - 2021-06-23

## Other Changes
- Improved logging

## Bugfixes
- Fixed an issue where callmonitor (outgoing) not triggered correctly
  
# v6.0.4 - 2021-06-22

## Bugfixes
- Minor bug fixes
  
# v6.0.3 - 2021-06-22

## Notable Changes
- **Log**: 
  - Added multiple logging functions to config to allow adjusting the logging output.
- **Smarthome**:
  - **Buttons**: Added support for Telekom Wandtaster
- **Config**:
  - **Buttons**: Added `longPress` option to smarthome buttons

## Other Changes
- Updated dependencies

## Bugfixes
- Fixed an issue where presence devices with an ip address in the config could not be exposed to HomeKit.
- Minor bug fixes

# v6.0.2 - 2021-06-22

## Other Changes
- Better error handling in the backend

## Bugfixes
- Fixed an issue where extra characteristics was not polling
- Fixed an issue with Telegram where also the subtypes of an accessory was shown in the message
- Minor bug fixes

# v6.0.1 - 2021-06-21

## Bugfixes
- Minor bug fixes
- Cleaned up config.schema.json

# v6.0.0 - 2021-06-21
This update is by far the biggest update for `homebridge-fritz-platform`. To make adding new devices also easier for developers, the complete plugin has been rewritten and made modular. This should give all developers the possibility to read the code more easily and add new devices via PR themselves.

## Breaking Changes
- **Homebridge**
  - Dropped support for homebridge below v1.3.0
- **Devices**: 
  - Added `active` key to `devices` to enable/disable the device without removing it from config. Warning: Default value for `active` is false, this means, that if you DON'T adjust your config.json and add `"active": true` to the device, the device will be removed from HomeKit!
- **Smarthome**: 
  - Added `active` key to `smarthome` to enable/disable the device without removing it from config. Warning: Default value for `active` is false, this means, that if you DON'T adjust your config.json and add `"active": true` to the device, the device will be removed from HomeKit!
- **WOL**: 
  - Added `active` key to `wol` to enable/disable the device without removing it from config. Warning: Default value for `active` is false, this means, that if you DON'T adjust your config.json and add `"active": true` to the device, the device will be removed from HomeKit!
- **Network Monitoring**: 
  - Added `active` key to `network` to enable/disable the device without removing it from config. Warning: Default value for `active` is false, this means, that if you DON'T adjust your config.json and add `"active": true` to the device, the plugin will not notify you if the device is online/offline!

## Notable Changes
- **Child Lock**:
  - Added new `childLock` array into config to expose child lock switches for given device. Child Lock switches grants/denies acces to the internet for the given ip addresses.
- **Devices**: 
  - Added a new option `wifiUnits` to devices to manually set the available wifi units (support for multiple units like 1x 2.4Ghz and 2x 5Ghz)
  - Added a new option `reconnect` to device options to expose a Reconnect characteristic/switch which interrupt the internet access and reconnect (for changing external ip)
- **Smarthome**:
  - Blinds: Added `blind` as a new accessory (`accType`) type
  - Buttons: Added `button` as a new accessory (`accType`) type with 1/4 button support with oen polling timer (`timerSmarthomeButtons`) configurable under `options.polling.timerSmarthomeButtons`
  - Thermostat:
    - Added new `openWindow` option to expose an switch to manually trigger open/close window
  - Outlet:
    - Added new `startValue` option which is used for notification via telegram when device started (current power consumption above this value) or ended (current power consumption below this value)
- **Extras**:
  - Added new `dnsServer` option to `extras` config to expose a switch which toggles the dns server from fritzbox to "internet provider" or "own dns server"
  - Added new `fallbackInternet` option to `extras` config to expose a switch which toggles the fallback internet option from fritzbox
- **Presence**: 
  - Moved `onDelay` and `offDelay` from options.presence to presence user to allow separate values for each user
- **Callmonitor**:
  - Added `incomingFrom` array into callmonitor options to allow trigger callmonitor only for speicifc numbers
- **Telegram**:
  - Added `outlet.started` and `outlet.finished` as a new option to notify via Telegram if device is started/finished
- **Options**: 
  - Removed `onDelay` and `offDelay` from options.presence
  - Added `timerSmarthomeButtons` to options.polling
- **Polling**: 
  - Refactored `exclude` list. Now, only following type of accessories/characteristics can be excluded from polling: `dsl` (accessory name), `cable` (accessory name), `repeater` (accessory name), `wifi_2ghz`, `wifi_5ghz`, `wifi_guest`, `wps`, `led`, `lock`, `aw`, `dect`, `deflection`, `ringlock`
  - Minimum/Default polling timer (seconds) increased to 15 seconds

## Other Changes
- The code has been refactored (again)
- Adjusted config.schema.json to reflect the changes mentioned above
- Updated dependencies

## Bugfixes
- Minor bug fixes

# v5.1.2 - 2021-05-30
- Fix CreateUrlSID for DECT

# v5.1.1 - 2021-05-30
- Bump dependencies

# v5.1.0 - 2021-05-20
- Refactored backend module `@seydx/fritzbox`
- Some minor improvements and bugfixes
- Bump dependencies

# v5.0.33 - 2021-05-19
- Fixed an issue where changing temperature from thermostat was not possible with Siri
- Bump dependencies
- Minor bugfixes and improvements

# v5.0.32 - 2021-03-22
- Bugfix

# v5.0.31 - 2021-03-16
- Added "cooling" state to HeaterCooler

# v5.0.30 - 2021-03-16
- Changed Smarthome Thermostat Service to HeaterCooler Service

**WARNING**

This change will break your automations with your smarthome thermostats because they will be removed from HomeKit and re added again as a new type of thermostats!

# v5.0.26 - 2021-03-14
- Fixed characteristic warnings from eve characteristics (fakegato)
- Bump dependencies

# v5.0.25 - 2021-02-28
- Fix [#157](https://github.com/SeydX/homebridge-fritz-platform/issues/157)
- Fix [#139](https://github.com/SeydX/homebridge-fritz-platform/issues/139)

# v5.0.24 - 2021-02-28
- Fixed broadband

**INFO: ** If you have "Broadband" active you have to deactivate it after the update, restart HB and reactivate "Broadband" !

# v5.0.23 - 2021-02-28
- Refactored broadband again

# v5.0.22 - 2021-02-27
- Refactored broadband

# v5.0.21 - 2021-02-24
- Bugfixes

# v5.0.20 - 2020-12-05
- Fix smarthome humidity

# v5.0.19 - 2020-12-05
- Fixed answering machine
- Improved debug for smarthome devices/groups

# v5.0.18 - 2020-12-04
- Updated config.schema.json to support humidity sensor

# v5.0.17 - 2020-12-04
- Added humidity sensor for supported smarthome devices (currently available only with Fritz!OS 7.24)

# v5.0.16 - 2020-11-27
- Bugfixes

# v5.0.15 - 2020-11-27
- Added new option to expose grouped smarthome devices.
- Adaptive Lighting
- Bugfixes

### Grouped Smarthome Devices
Grouped Smarthome Devices can be exposed as Lightbulbs, Switches/Outlets or a combination of both. If the group has a lightbulb AND a switch, the accessory will get both services and additionally (if enabled and supported by the device) a temperature sensor. The grouped switches/outlets and switch-lightbulbs comes also with FakeGato support and "ReadOnly" possibility. Lightbulbs and Switch-Lightbulbs also supports adaptive lighting.

# v5.0.14 - 2020-11-22
- Fixed ColorUtils for Smarthome Lightbulbs
- Removed waitFor* timeout for LightBulbs and Thermostats

# v5.0.13 - 2020-11-15
- Added new option: "cityPrefix" for callmonitor for better call detection
- Added new option: "active" for user (presence) to easily switch between enabled/disabled
- Added new option: "blockTelegram" for user (presence) to block sending telegram notification
- Phonebook improvements
- Added custom FakeGato timer for all FakeGato enabled accessories to fix gaps is histories
- Bugfixes

# v5.0.12 - 2020-11-15
- Fixed a bug with smarthome-window battery service
- Added function to remove battery service
- Bugfixes

# v5.0.11 - 2020-11-15
- Added more information to callmonitor telegram (now % will be replaced with your home nr)
- Replaced Telegraf with FormData
- Bugfixes

# v5.0.10 - 2020-11-15
- Added countryPrefix option to Callmonitor tu spport FritzBox devices without VOIP function
- Disabled AdaptiveLighting (not supported with official homebridge release, coming back with homebridge v1.3)
- Changed callmonitor incomingTo/outgoingFrom logic
- Bugfixes
- Bump FakeGato

# v5.0.9 - 2020-11-14
- Support for apple daptive lighting (coming with hb 1.3) for smarthome lightbulbs
- Bugfixes

# v5.0.8 - 2020-11-12
- Added support for color lightbulbs (eg DECT500)
- Bugfixes

# v5.0.7 - 2020-11-11
- Added new smarthome types (window/temperature)
- Fixed smarthom lightbulb
- readOnly for smarthome switch
- Added broadband again to meshMaster as characteristic (API)
- Bump fritzbox dep to fix username/passwords with special chars

# v5.0.6 - 2020-11-10
- Fixed callmonitor caller/called nr

# v5.0.5 - 2020-11-10
- Fixed callmonitor outgoing call

# v5.0.4 - 2020-11-10
- Fixed phonebook fetching numbers
- Updated fritzbox dep to allow special chars
- Fixed config.schema.json copy&paste

# v5.0.3 - 2020-11-10
- Fixed phoneBook readJson function

# v5.0.2 - 2020-11-10
- Fixed wol switch

# v5.0.1 - 2020-11-10
- Support for homebridge v1.3.0

# v5.0.0 - 2020-11-10
- Completely rewritten
- New: Homebridge (latest/beta) Support
- New: Config UI X Integration
- New: Polling with additional functions (exclude accessories)
- New: Possibility to display all 'Extras' like Wifi, Alarm, Led etc etc as Characteristic or as a separate switch in Apple Home
- New: Network Watch
- New: Configurable Callmonitor names
- New: Group Callmonitor sensors
- New: DECT station
- New: Ability to hide devices (router)
- New: Additional ping for presence
- New: Ability to change accessory typ for presence and anyone sensor, with FakeGato support
- New: Smarthome devices with FakeGato Support
- New: Smarthome Outlet Accessory with Fakegato for powermeter
- New: Smarthome Window Accessory with Fakegato for devices with built in windowOpen function
- New: Support for SmartHome Lights (only on/off and brightness)
- Removed: Broadband for compatibility reasons

**BREAKING CHANGES**

The new version is not compatible with version < 5! If you use version < 5 of this plugin, please remove it from Homekit/Homebridge before updating!

# v4.1.0 - 2019-06-16
- "Ping" feature was added as an extra check (if enabled in config.json)
- Phonebook Bugfix

# v4.0.9 - 2019-05-25
- Refactored Broadband measurement

# v4.0.8 - 2019-05-25
- Bugfixes (generating SID)

# v4.0.7 - 2019-05-24
- Bugfixes (callmonitor)
- Better debug (smarthome)

# v4.0.6 - 2019-05-22
- Refactored phoneBook
- Added "Blacklists" to Phonebook

# v4.0.4 - 2019-05-20
- Added better state detection for repeater

# v4.0.3 - 2019-05-20
- Bugfixes (SID)

# v4.0.2 - 2019-05-20
- Added option to disable auto search

# v4.0.1 - 2019-05-20
- Bugfixes
- Cleanup code

# v4.0.0 - 2019-05-19
- Refactored code
- Refactored API
- Support async/await
- Add automatically all supported devices in network to config
- Added own debug params (FritzPlatformApi,FritzPlatformTR064,FritzPlatformLUA)
- Auto config generator/validator at start
- Bugfixes


# v3.2.4 - 2019-04-26
- Bugfix


# v3.2.3 - 2019-04-24
- Bugfix (extReboot Telegram)


# v3.2.2 - 2019-04-24
- [NEW] Markdown Support for telegram notifications


# v3.2.1 - 2019-03-22
- Bugfixes
- Code cleanup

# v3.2 - 2019-03-21
- [NEW] Presence: new function 'onDelay'
- [NEW] Smarthome: New accessory (contact sensor) for **window open active** function (thermo)
- Code cleanup

# v3.1.5 - 2019-03-19
- Bump dependencies
- Code cleanup

# v3.1.4 - 2019-03-18
- [NEW] It is now possible to add multiple numbers to "incomingTo" and "outgoingFrom" (Callmonitor)
- Code cleanup
- Bugfixes

# v3.1.3 - 2019-03-18
- Rewrite smarthome (fixed a bug with 404 not found error)

# v3.1.2 - 2019-03-17
- Bugfixes

# v3.1.1 - 2019-03-17
- Bugfixes (Smarthome, presence)

# v3.1.0 - 2019-03-17
- Smarthome: Changed "switch" accessory to "outlet" accessory
- Smarthome: Better "present" detection for smarthome devices
- PhoneBook: Auto refresh phonebook (polling: 1h)

Info: If you have Smarthome devices of type "switch" please REMOVE it first from HomeKit and config.json, restart homebridge and be sure that the accessory is removed from HomeKit! Re-add it again to config.json with the same parameter as before! This time it will expose as "outlet" to HomeKit, otherwise it can break your setup!

# vv3.0.7 - 2019-03-16
- Fixed a bug with smarthome

# v3.0.6 - 2019-03-16
- Fixed a bug with callmonitor (outgoing calls)
- Added "test" file

# v3.0.5 - 2019-03-16
- Fixed a bug with empty config.json
- Fixed several bugs with smarthome
- Added 'present' function to smarthome

# v3.0.4 - 2019-03-03
- Fixed a bug with fetching SIDs for multiple devices

# v3.0.3 - 2019-03-03
- Added new function to callmonitor: Specify numbers for "incoming to" and "outgoing from" calls (usefull if using multiple numbers at home and want to trigger only for specified number in config

# v3.0.2 - 2019-03-02
- Added new function to devices: "Read Only" 

# v3.0.1 - 2019-03-02
- Fixed FakeGato for callmonitor and smarthome devices

# v3.0.0 - 2019-03-02

**Breaking changes, remove v2.x first before continue! Check also the new [example-config.json](https://github.com/SeydX/homebridge-fritz-platform/blob/master/example/example-config.json) !**

- **[NEW]** Callmonitor with extended FakeGato support
- **[NEW]** Callmonitor PhoneBook with auto prefix functionality
- **[NEW]** Callmonitor PhoneBook ultra fast storing
- **[NEW]** Support of BETA FritzBox firmware
- **[NEW]** Support of MESH functionality to decrease request amounts
- **[NEW]** Ring Lock
- **[NEW]** Fallback if no connection
- **[NEW]** Better debug logger (-D)
- **[NEW]** SmartHome Devices (plugs, contact sensors and thermostats)
- **[NEW]** SmartHome Switch accessory with external temp sensor accessory
- **[NEW]** FakeGato for smarthome devices
- **[FIX]** Better presence detection
- **[FIX]** Bugfixes and Speed improvements
- **[BETTER]** Rewritten dynamic platform
- **[BETTER]** Resource efficient
- **[REMOVE]** Presence as motion sensor
- **[REMOVE]** FakeGato for presence sensor

# v2.8.0 - 2018-02-11
- Fix TR064 Api

# v2.7.1 - 2018-06-20
- Bugfixes
- Note: "smarthome" were changed in config.json! Please check before update. ([example-config.json](https://github.com/SeydX/homebridge-fritz-platform/blob/master/example/example-config.json#L98))
- Note: 'thermo' & 'contact' currently not supported (smarthome)

# v2.7.0 - 2018-06-19
- Added [Smarthome devices](https://github.com/SeydX/homebridge-fritz-platform/blob/master/docs/config/Smarthome.md) 
- Code cleanup
- Better error handling
- Bugfixes
- Added own reboot functionality to repeater. [example-config.json](https://github.com/SeydX/homebridge-fritz-platform/blob/master/example/example-config.json#L110)
- Removed repeater reboot from main device

# v2.6.4 - 2018-06-18
- Bugfixes
- Code cleanup
- Better error handling

# v2.6.2 - 2018-06-18
- Code clean up
- Bugfixes
- Added "[refresh wifi canal](https://github.com/SeydX/homebridge-fritz-platform/blob/cbe48c0a2b9b86bf9706711c19e4eb4f684f01f5/example/example-config.json#L23)"

# v2.6.0 - 2018-06-17
- Bugfixes
- Remote Login possibility [see docs](https://github.com/SeydX/homebridge-fritz-platform/blob/master/docs/config/FritzBox.md)
- Updated dependencies
- Better interaction with the TR064 module

# v2.5.1 - 2018-06-15
- Bugfixes
- Code cleanup

# v2.5.0 - 2018-06-15
- Bugfixes
- Integrated tr064 api
- Speed up
- Code cleanup

# v2.4.4 - 2018-06-14
- Fixed callmonitor telegram notification
- Fixed Repeater state

# v2.4.3 - 2018-06-13
- Bugfixes
- Clean up code

# v2.4.2 - 2018-06-13
- Bugfixes
- Added called nr to callmonitor and telegram (% in config.messages.incoming as dynamic input)
- Added more flags to LogUtil
- Increased min timeout limit from 5s to 10s
- Better error handling
- Reboot function to repeater main switch > if switch off > reboot

# v2.4.1 - 2018-06-12
- Updated dependencies
- Fixed a bug in TR064 module that caused "Auth. Failed" by multiple requests

# v2.4.0 - 2018-06-11
- Fixed telegram notification for callmonitor

# v2.3.8 - 2018-06-11
- Changed presence polling
- Added possibility to remove/add "Anyone" sensor from config.json (see [example-config.json](https://github.com/SeydX/homebridge-fritz-platform/blob/master/example/example-config.json))

# v2.3.7 - 2018-06-11
- Better presence detection
- Changed telegram notification for presence (see [example-config.json](https://github.com/SeydX/homebridge-fritz-platform/blob/master/example/example-config.json))
- Changed telegram function (possibility to choose which message should pushed as notification, if any message field = "" or not exist, you will not receive any notification for only this function without affecting other functions)
- Polling limit reduced from 10s to 5s
- Bugfixes
- New [Debug tool](https://github.com/SeydX/fritzplatform-util)

# v2.3.6 - 2018-06-08
- Fixed Auth. failure (presence)
- Fixed Telegram push notification (presence)

# v2.3.4 - 2018-06-08
- Fixed Auth. failure (presence)

# v2.3.3 - 2018-06-08
- Changed presence structure (see [example-config.json](https://github.com/SeydX/homebridge-fritz-platform/blob/master/example/example-config.json))
- An error has been fixed that caused the presence sensors not to switch correctly (if no presence detected)
- Improved presence adresse detection
- Possiblitiy to add ip adress to presence

# v2.3.2 - 2018-06-08
- Added "type" option to presence sensors (motion/occupancy)
- Fixed a bug with presence delay
- Update dependencies
- Clean up code

# v2.3.1 - 2018-06-07
- Added type to config.json to support cable router _("type":"cable" , Default: "type":"dsl")_

# v2.3.0 - 2018-06-07
- Added "delay" option to presence
- Bugfixes (callmonitor)
- Fixed a bug with initializing config.json

# v2.2.7 - 2018-06-07
- Added ip information for Reboot and Reconnect
- Clean up code

# v2.2.5 - 2018-06-06
- Created initial basic accessory and initial work
