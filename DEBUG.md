# Troubleshooting and debug log

## Common errors

| Error in the log | What it means |
| --- | --- |
| 401 or 403 | The FRITZ!Box refused the login. Check the user name, the password and the [rights of the user](docs/Installation.md). |
| 404 | The FRITZ!Box does not know the address. Check that *Allow access for applications* is enabled and that the host is correct. |
| 500 with error code 606 | The user is not allowed to do this. Give the user the right *FRITZ!Box Settings*. |
| 500 with error code 401 | Your FRITZ!Box or FRITZ!OS version does not support this function. |
| `ENOTFOUND` | The host name cannot be resolved. Try the IP address, usually `192.168.178.1`. |
| `ECONNREFUSED` | The FRITZ!Box refuses the connection. Check the port (49000) and *Allow access for applications*. |

More tips are in the [README](README.md#troubleshooting).

## Switch on the debug log

Enable **Debug Log** in the plugin settings, or set it in `config.json`:

```json
"debug": true
```

Restart Homebridge, repeat the problem and add the log to your [bug report](https://github.com/2Qt2beStr8/homebridge-fritz-platform/issues/new?template=bug_report.yml).

**Remove passwords, tokens and other private data from the log before you post it.**

## For developers: Visual Studio Code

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
