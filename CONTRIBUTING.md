# Contributing

Bug reports, ideas and pull requests are welcome, in English or German.

- [Report a bug](https://github.com/2Qt2beStr8/homebridge-fritz-platform/issues/new?template=bug_report.yml) or [request a feature](https://github.com/2Qt2beStr8/homebridge-fritz-platform/issues/new?template=feature_request.yml)
- Set up a local copy: [docs/Development.md](docs/Development.md)
- Before a pull request: `npm test` and `npm run lint:check`. The tests start the complete plugin with a simulated FRITZ!Box, no real one is needed.
- Existing configurations must keep working. Do not rename settings. The platform is called `FritzBoxHome`, and the old name `FritzPlatform` has to keep working.

## Credits

- [@SeydX](https://github.com/SeydX), author of the original plugin, and [@minhtuannguyen](https://github.com/minhtuannguyen) for the fork this one is based on
- [@ulfalfa](https://github.com/ulfalfa) for the **TR064** module, used here in a modified version
- [@simont77](https://github.com/simont77/fakegato-history) for the **FakeGato** history
- [@tbasse](https://github.com/tbasse/fritzbox-callmonitor) for the **call monitor**
- AVM for supporting the original project with smart home devices
- Everyone who tested beta versions
