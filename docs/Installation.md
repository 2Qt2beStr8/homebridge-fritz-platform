# Preparing the FRITZ!Box

[Deutsche Version](de/Installation.md)

## 1. Allow access for applications

In the FRITZ!Box open **Home Network > Network > Network Settings** and enable:

- [x] Allow access for applications
- [x] Transmit status information via UPnP

![Settings](https://raw.githubusercontent.com/2Qt2beStr8/homebridge-fritz-platform/master/docs/images/heimnetzfreigabe.png)

(The page looks a little different depending on the FRITZ!OS version.)

## 2. Create a user for Homebridge

Create a separate user under **System > FRITZ!Box Users** and give it these rights:

| Right | Needed for |
| --- | --- |
| FRITZ!Box Settings | everything (required) |
| Smart Home | FRITZ!DECT and other smart home devices |
| Voice messages, fax messages, FRITZ!App Fon and call list | answering machine, call deflection, phonebook |

**Leave these switched off**, the plugin does not need them:

- Access from the Internet
- Access to NAS contents
- VPN

Enter the name and password of this user in the plugin settings. The [setup assistant](../README.md#setup-assistant) tests the login and shows which rights are missing.
