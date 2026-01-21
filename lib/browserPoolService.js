const BrowserPools = require("../enums/browser_pools");
const PlaywrightBrowserWrapper = require("./framework/playwright");
const PuppeteerBrowserWrapper = require("./framework/puppeteer");
const NoBrowserWrapper = require("./framework/no_browser");
const { BrightDataBrowser } = require("./framework/brightDataBrowser");
const decorator = require('./async_pool_decorator');
const genericPool = require("generic-pool");

class BrowserPoolService {
  #options = new Map([
    [BrowserPools.Puppeteer, { browser: () => new PuppeteerBrowserWrapper(), min: 0, max: 10 }],
    [BrowserPools.Playwright, { browser: () => new PlaywrightBrowserWrapper(), min: 0, max: 10 }],
    [BrowserPools.NoBrowser, { browser: () => new NoBrowserWrapper(), min: 0, max: 10 }],
    [BrowserPools.BrightData, { browser: () => new BrightDataBrowser(), min: 0, max: 100 }],
  ]);

  #browserPools = new Map();

  #decoratedBrowserPools = new Map();
  getBrowserPool(poolName) {
    return this.#decoratedBrowserPools.get(poolName) ?? this.defaultPool;
  }

  get defaultPool() {
    return this.#decoratedBrowserPools.get(BrowserPools.Playwright);
  }

  constructor() {
    for (let [poolName, options] of  this.#options.entries()) {
      const pool = this.#createPool(options);
      this.#browserPools.set(poolName, pool);
      this.#decoratedBrowserPools.set(poolName, decorator(pool));
    }
  }
  
  #createPool = (options) => {
    const factory = {
      num_browsers: 0,
      create: function() {
        this.num_browsers++;
        return options.browser();
      },
      destroy: function(browser) {
        this.num_browsers--;
        browser.close();
      }
    };

    return genericPool.createPool(factory, options);
  }

  async cleanupBrowserPools() {
    for (let pool of this.#browserPools.values()){
      await pool.drain();
      await pool.clear()
    }
  }
}


module.exports = new BrowserPoolService();