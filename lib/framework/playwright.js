const PlaywrightBrowser = require("./playwright_browser");
const { ad_blocker } = require("../utils");
const { AbstractBrowserWrapper } = require("./abstractBrowserWrapper");
const Browsers = require("../../enums/browsers");
const BrowserPools = require("../../enums/browser_pools");

const MAX_JOBS = 10000;

class PlaywrightBrowserWrapper extends AbstractBrowserWrapper {
  constructor() {
    super({ browser_type: Browsers.Firefox });
  }

  async init(options) {
    if (!this.browser) {
      this.browser = new PlaywrightBrowser();
      this.browser.logger = this.logger;
    }
    if (!this.context) {
      this.context = await this.browser.context(this.proxy, this.browser_type, options?.proxyBypassEnabled ?? true);
    }
  }

  async newPage(proxy = null, options = null) {
    if (proxy && proxy.browser_type) {
      this.browser_type = proxy.browser_type;
    }
    if (proxy && proxy.isValid()) {
      this.proxy = proxy;
    }
    await this.init(options);
    this.num_pages += 1;
    let page;
    try {
      page = await this.context.newPage();
      ad_blocker.enableBlockingInPage(page);
    } catch (e) {
      // problem creating a page, close browser and try again
      try {
        await this.close();
      } catch (e) {}
      await this.init();
      page = await this.context.newPage();
    }
    page.is_real_browser = this.is_real_browser;
    await this.setupBlockedResources(page, options?.blocked);
    this.current_page = page;
    return page;
  }

  async setupBlockedResources(page, blocked) {
    if (!blocked) {
      return;
    }

    await page.route("**/*", async (request) => {
      const url = request.request().url();

      if (blocked.find((block) => url.includes(block))) {
        await request.abort();
      } else {
        await request.continue();
      }
    });
  }

  async closePage() {
    if (this.current_page) {
      await this.current_page.close();
      this.current_page = null;
      if (this.context) {
        await this.context.close();
        this.context = null;
      }
      if (this.num_pages >= MAX_JOBS) {
        this.logger.debug("closing browser as it processed", MAX_JOBS, "jobs");
        await this.close();
      }
    }
    this.proxies = [];
  }

  async html() {
    if (!this.current_page) {
      return "-- no html --";
    }
    return await this.current_page.evaluate(() => document.querySelector("*").outerHTML);
  }

  async url() {
    if (!this.current_page) {
      return "-- no url --";
    }
    return await this.current_page.url();
  }

  async addCookies(cookies) {
    if (!this.current_page) return;
    await this.init();
    return await this.context.addCookies(cookies);
  }

  async close() {
    this.num_pages = 0;
    await this.closePage();
    if (this.browser) {
      await this.browser.close();
      this.browser = null;
    }
  }

  getDescription() {
    return `${BrowserPools.Playwright}.${this.browser_type}`;
  }
}

module.exports = PlaywrightBrowserWrapper;
