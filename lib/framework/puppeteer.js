const {promise_with_ignore_timeout, USA_TIMEZONES, randomize_proxy_port} = require("../utils");
const PuppeteerBrowser = require("./puppeteer_browser");
const { AbstractBrowserWrapper } = require("./abstractBrowserWrapper");
const BrowserPools = require("../../enums/browser_pools");

const MAX_JOBS = 10000;

class PuppeteerBrowserWrapper extends AbstractBrowserWrapper {
  constructor(options = PuppeteerBrowser.defaultOptions) {
    super(options);
  }

  async init() {
    if (!this.browser) {
      this.browser = new PuppeteerBrowser(this.logger);
    }
    if (!this.context) {
      let proxy = this.proxy;
      if (typeof proxy != 'string') {
        proxy = this.proxy.get_proxy_string(false);
      }
      proxy = randomize_proxy_port(proxy);
      this.context = await this.browser.context(proxy);
    }
  }

  async newPage(proxy = null, options = null) {
    if (proxy && proxy.isValid()) {
      this.proxy = proxy;
    }
    await this.init();
    this.num_pages += 1;
    let page = await this.context.newPage();
    if (this.proxy && this.proxy.proxy_username) {
      await page.authenticate({username: this.proxy.proxy_username, password: this.proxy.proxy_password});
    }
    page.is_real_browser = this.is_real_browser;
    await page.emulateTimezone(USA_TIMEZONES.random());
    this.current_page = page;
    return page;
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
        this.logger.debug("closing browser as it processed", MAX_JOBS, "jobs")
        await this.close();
      }
    }
    this.proxies = [];
  }

  async html() {
    if (!this.current_page) {
      return "-- no html --";
    }

    const url = this.current_page.url();
    if (url.startsWith('http')) {
      return promise_with_ignore_timeout(2000, this.current_page.evaluate(() => document.querySelector('*').outerHTML), 'error getting html');
    }

    return "-- no html --";
  }

  async url() {
    if (!this.current_page) {
      return "-- no url --";
    }
    
    return this.current_page.url();
  }

  async addCookies(cookies) {
    if (!this.current_page) return;
    await this.init();
    return await this.current_page.setCookie(...cookies);
  }

  async close() {
    this.num_pages = 0;
    try{await this.closePage();}catch(e){}
    if (this.browser) {
      try{await this.browser.close();}catch(e){}
      this.browser = null;
    }
  }
  
  getDescription() {
    return BrowserPools.Puppeteer;
  }  
}

module.exports = PuppeteerBrowserWrapper;
