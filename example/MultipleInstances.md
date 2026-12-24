# Scripts for a FRITZ!Box reboot

If you run several Homebridge instances, you can stop them before the plugin restarts the FRITZ!Box and start them again when it is back.

1. Copy [reboot-start.sh](reboot-start.sh) and [reboot-finished.sh](reboot-finished.sh) to a folder that Homebridge can read, for example `/var/lib/homebridge`.
2. Replace the service names in both files with your own. Do not stop the instance that runs this plugin, otherwise nobody starts the others again.
3. Enter the complete paths in the plugin settings under **Options > Reboot**, or in `config.json`:

```json
"options": {
  "reboot": {
    "on": "/var/lib/homebridge/reboot-start.sh",
    "off": "/var/lib/homebridge/reboot-finished.sh"
  }
}
```

The scripts run as the user of Homebridge. This user must be allowed to run `systemctl` with `sudo` without a password.

The switch of the FRITZ!Box must be visible in Apple Home for this ("Hide Switch" off), because the scripts belong to it.
