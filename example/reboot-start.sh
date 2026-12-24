#!/bin/sh
# Example for "Options > Reboot > On Script"
# Runs before the plugin restarts the FRITZ!Box. Replace the service names with your own.

sudo systemctl stop homebridge-hue.service
sudo systemctl stop homebridge-alexa.service

# give the services time to stop
sleep 15
