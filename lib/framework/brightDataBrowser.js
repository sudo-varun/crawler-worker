const BrowserPools = require("../../enums/browser_pools");
const { BrowserError } = require("../../exceptions/browserError");
const { AbstractBrowserWrapper } = require("./abstractBrowserWrapper");
const { BrightDataContext } = require("./brightDataContext");
const RestartablePageWrapper = require("../../services/restartablePageWrapper");
const { setPuppteerPlugins, PuppeteerPlugins } = require("./setPuppeteerPlugins");

class BrightDataBrowser extends AbstractBrowserWrapper {
  constructor() {
    super({ proxy: { browser: true, ignored: true } });
  }

  async init() {
    try {
      if (!this.browser) {
        const puppeteer = require("puppeteer-extra");

        const auth = process.env.BRIGHT_DATA_BROWSER_CREDENTIALS;

        if (!auth) {
          throw new BrowserError(this, "Missing credentials for brightdata scraping browser");
        }

        setPuppteerPlugins(puppeteer, BrightDataBrowser.defaultOptions);
        this.logger.debug(
          `Initializing brightdata scraping browser.started: ${JSON.stringify(puppeteer.plugins.map((p) => p.name))}`,
        );
        this.browser = await puppeteer.connect({
          browserWSEndpoint: `wss://${auth}@brd.superproxy.io:9222`,
        });
        this.logger.debug(
          `Initializing brightdata scraping browser.done: ${JSON.stringify(puppeteer.plugins.map((p) => p.name))}`,
        );
      }
    } catch (e) {
      if (e instanceof BrowserError) {
        throw e;
      }
      this.logger.debug(e.message);
      throw new BrowserError(this, "failed to initialize", e);
    }
  }

  static get defaultOptions() {
    const options = {};
    options[PuppeteerPlugins.AdBlocker] = true;
    options[PuppeteerPlugins.Stealth] = false;

    return options;
  }

  async newPage(proxy = null, options = null) {
    await this.init();
    this.num_pages += 1;
    let page = await this.browser.newPage();

    await BrightDataContext.create(page, this.logger);

    this.current_page = page;
    const patchedPage = new RestartablePageWrapper(this, page, proxy);
    patchedPage.setOptions(options, options?.logger ?? this.logger);
    return patchedPage;
  }

  async closePage() {
    if (this.current_page) {
      await this.current_page.brightDataContext.off();

      await this.current_page.close();
      this.current_page = null;

      await this.close();
    }
    this.proxies = [];
  }

  async html() {
    if (!this.current_page) {
      return "-- no html --";
    }

    return await this.current_page.evaluate(() => document.documentElement.outerHTML);
  }

  async url() {
    if (!this.current_page) {
      return "-- no url --";
    }
    return this.current_page.url();
  }

  async addCookies(cookies) {
    if (!this.current_page) {
      return;
    }

    return await this.current_page.setCookie(...cookies);
  }

  async close() {
    this.num_pages = 0;
    try {
      await this.closePage();
    } catch (e) {
      this.logger.debug(e);
    }

    if (this.browser) {
      try {
        await this.browser?.close();
      } catch (e) {
        this.logger.debug(e);
      }

      this.browser = null;
    }
  }

  getDescription() {
    return BrowserPools.BrightData;
  }
}

module.exports = { BrightDataBrowser };
