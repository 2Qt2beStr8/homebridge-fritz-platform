# Third-party notice

The files `fritzbox.js`, `service.js` and `utils.js` in this directory originate from
[`@seydx/fritzbox`](https://github.com/SeydX/fritzbox) (MIT License, Copyright (c) 2019 Ulf Steinberg),
see `LICENSE`. They were adopted into this plugin because the package is no longer maintained.

`request.js` and `http.js` are new implementations that replace the original HTTP layer
(`got`, `cheerio`, `@mreal/digest-auth`) with Node.js built-in modules.
