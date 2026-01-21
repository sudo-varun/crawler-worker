class RestartablePageWrapper {
  constructor(browser, page, proxy) {
    this.browser = browser;
    this.proxy = proxy;
    this.page = page;
    this.keyboard = page.keyboard;

    return new Proxy(this, {
      get(target, propKey, receiver) {
        if (Reflect.has(target, propKey)) {
          return Reflect.get(target, propKey, receiver);
        }
        if (Reflect.has(target.page, propKey)) {
          const pageProp = Reflect.get(target.page, propKey, receiver);
          if (typeof pageProp === 'function') {
            return pageProp.bind(target.page);
          }
          return pageProp;
        }
        return undefined;
      }
    });
  }

  setOptions(options, logger) {
    this.pageOptions = options;
    this.logger = logger;
    this.numOfRequests = 0;
    if(options) {
      this.maxRequests = options.restartBrowserAfter ?? null;
    }
  }

  async goto(url, options) {
    if (this.maxRequests && this.numOfRequests >= this.maxRequests) {
      this.logger.debug(`browser used max number of times ${this.maxRequests}, restarting`);
      await this.browser.close();
      await this.browser.newPage(this.proxy, this.pageOptions);
      this.page = this.browser.current_page;
      this.numOfRequests = 0;
    }
    this.numOfRequests++;
    return await this.page.goto(url, options);
  }
}

module.exports = RestartablePageWrapper;
