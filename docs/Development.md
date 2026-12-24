# Installing from a local clone (development / testing)

Normal users should install the plugin from the Homebridge UI or from npm, see the [README](../README.md).

```bash
git clone https://github.com/2Qt2beStr8/homebridge-fritz-platform.git
cd homebridge-fritz-platform
npm install
sudo npm link                # exposes the package globally
sudo npm link @2qt2bestr8/homebridge-fritz-platform   # in your homebridge user dir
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


After installing, remove any old plugin entry in the Homebridge UI from the original `homebridge-fritz-platform` package, as this scoped package uses a different namespace.
