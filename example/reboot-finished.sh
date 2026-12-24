#!/bin/sh
# Example for "Options > Reboot > Off Script"
# Runs when the FRITZ!Box is back. Replace the service names with your own.

sudo systemctl start homebridge-hue.service
sudo systemctl start homebridge-alexa.service
