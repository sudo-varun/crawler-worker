const Browsers = require("../../enums/browsers");
const PlaywrightBrowserWrapper = require("../framework/playwright");
const GoogleLogin = require("./google_login");

// this is used as a singleton to reuse browser for all cache removals so that the same login can be shared
class Browser {
  constructor() {
    this.db = require("../../models");
    this.login_types = { google: new GoogleLogin() };
  }

  get proxy() {
    if (!this.siteProxySetting) {
      this.siteProxySetting = this.db.site_proxy_settings.build({ browser_type: Browsers.Firefox });
      const country = this.account.country;
      let username = process.env.NIMBLE_USERNAME;
      if (country) {
        // use country specific proxy for this user
        username = `${username}-country-${country}`;
        if (country === "IN") {
          username = `${username}-city-bengaluru`;
        }
      }
      this.siteProxySetting.proxy = this.db.proxies.build({
        host: process.env.NIMBLE_HOST,
        port: process.env.NIMBLE_PORT,
        username: username,
        password: process.env.NIMBLE_PASSWORD,
      });
    }
    return this.siteProxySetting;
  }

  async init() {
    if (this.browser) return;
    this.browser = new PlaywrightBrowserWrapper();
    this.page = await this.browser.newPage(this.proxy);
  }

  async close() {
    await this.page.close();
    this.page = await this.browser.newPage(this.proxy);
  }

  async changeLoginType(type) {
    this.current_login_type = type;
    await this.login_types[type].switchLoginAccount();
  }

  async login(logger) {
    await this.login_types[this.current_login_type].login(this.page, logger);
  }

  get account() {
    return this.login_types[this.current_login_type].account;
  }

  async switchLoginAccount(id = null) {
    await this.login_types[this.current_login_type].switchLoginAccount(id);
  }
}

Browser.instance = new Browser();

module.exports = Browser;
