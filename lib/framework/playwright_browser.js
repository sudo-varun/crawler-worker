const playwright = require("playwright-extra");
const logger = require("../logger");
const { PROXY_BYPASS } = require("../../config/proxy");
const Stealth = require("puppeteer-extra-plugin-stealth");
const { USA_TIMEZONES, randomize_proxy_port } = require("../utils");
const Browsers = require("../../enums/browsers");

playwright.chromium.use(Stealth());
//playwright.webkit.use(Stealth()); // fails with webkit
playwright.firefox.use(Stealth());

class PlaywrightBrowser {
  constructor() {
    this.browser = null;
  }

  async init(browser_type) {
    if (this.browser && browser_type && this.browser._name != browser_type) {
      logger.debug("browser type changed", this.browser._name, browser_type);
      await this.close();
    }
    if (this.browser) return;
    const launchOptions = {
      headless: process.env.DISABLE_HEADLESS !== "true",
      proxy: { server: "per-context" },
      ignoreHTTPSErrors: true,
    };
    if (browser_type == Browsers.Firefox) {
      launchOptions["firefoxUserPrefs"] = {
        "media.peerconnection.enabled": false,
      };
    }
    this.browser = await playwright[browser_type].launch(launchOptions);
    this.guid = Math.floor(Math.random() * 1000000000);
  }

  get browser_name() {
    if (this.browser) {
      return this.browser._name;
    } else {
      return "not-initialized";
    }
  }

  async context(proxy, browser_type, proxyBypassEnabled) {
    await this.init(browser_type);

    let proxySettings = {};
    if (typeof proxy == "string") {
      proxySettings = {
        locale: "en-US",
        timezoneId: USA_TIMEZONES.random(),
        ignoreHTTPSErrors: true,
        proxy: { server: proxy },
      };
    } else {
      if (proxy.proxy_username && proxy.proxy_password) {
        proxySettings = {
          locale: "en-US",
          timezoneId: USA_TIMEZONES.random(),
          ignoreHTTPSErrors: true,
          proxy: {
            server: proxy.get_proxy_string(false),
            username: proxy.proxy_username,
            password: proxy.proxy_password,
            bypass: proxyBypassEnabled
              ? "*." + PROXY_BYPASS.split(",").join(",*.")
              : "",
          },
        };
      } else {
        proxySettings = {
          locale: "en-US",
          timezoneId: USA_TIMEZONES.random(),
          ignoreHTTPSErrors: true,
          proxy: {
            server: proxy.get_proxy_string(false),
            bypass: proxyBypassEnabled
              ? "*." + PROXY_BYPASS.split(",").join(",*.")
              : "",
          },
        };
      }
    }
    proxySettings.proxy.server = randomize_proxy_port(
      proxySettings.proxy.server,
    );
    return await this.browser.newContext(proxySettings);
  }

  async close() {
    if (!this.browser) return;
    await this.browser.close();
    this.browser = null;
  }
}

module.exports = PlaywrightBrowser;
