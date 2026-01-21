const BrowserPools = require("../../../enums/browser_pools");
const Browsers = require("../../../enums/browsers");

class LaunchContextFactory {
  constructor(config) {
    this.config = config;
  }

  #getPlaywrightBrowser() {
    const browser = this.config.browser ?? Browsers.Firefox;
    
    switch(browser) {
      case Browsers.Firefox: {
        return require("playwright").firefox;
      }
      case Browsers.Chromium: {
        return require("playwright").chromium;
      }
      case Browsers.Webkit: {
        return require("playwright").webkit;
      }
    }

    return require("playwright").firefox;
  }

  get() {
    const launchContext = {
      launchOptions: {
        headless: this.config.headless,
      }
    };

    const config = this.config.pool ?? BrowserPools.Playwright;
    if (config === BrowserPools.Playwright) {
      return {
        ...launchContext,
        launcher: this.#getPlaywrightBrowser(),
        useChrome: this.config.useChrome ?? false,
      };
    }

    return launchContext;
  }
}

module.exports = LaunchContextFactory;