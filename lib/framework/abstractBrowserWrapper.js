const { LUMINATI_BROWSER_PROXY } = require('../../config/proxy');
const Browsers = require('../../enums/browsers');
const NotImplementedException = require('../exception/not_implemented');
const { patchPage } = require('./monkey_patch');

class AbstractBrowserWrapper {
  #current_page = null;

  constructor(options, logger) {
    this.num_pages = 0;
    this.proxies = [];
    this.proxy = options?.proxy ?? LUMINATI_BROWSER_PROXY;
    this.is_real_browser = options?.is_real_browser === false ? false : true;
    this.browser_type = options?.browser_type ?? Browsers.Firefox;
    this.browser = null;
    this.context = null;
    this.logger = logger ?? require("../logger");
    this.goto_method = null;
    this.proxyBypassEnabled = options?.proxyBypassEnabled;
    this.options = options;
  }

  get current_page() {
    return this.#current_page;
  }

  set current_page(page) {
    if (page) {
      if (this.goto_method) {
        patchPage(page, this, this.getDescription(), this.goto_method);
      } else {
        patchPage(page, this, this.getDescription());
      }
    }

    this.#current_page = page;
  }

  getDescription() {
    throw new NotImplementedException(`method getDescription is not implemented for ${this.constructor.name}`);
  }

  async init() {
    throw new NotImplementedException(`method init is not implemented for ${this.constructor.name}`);
  }

  async newPage(proxy = null, options = null) {
    throw new NotImplementedException(`method newPage is not implemented for ${this.constructor.name}`);
  }

  async closePage() {
    throw new NotImplementedException(`method closePage is not implemented for ${this.constructor.name}`);
  }

  async html() {
    throw new NotImplementedException(`method html is not implemented for ${this.constructor.name}`);
  }

  async url() {
    throw new NotImplementedException(`method url is not implemented for ${this.constructor.name}`);
  }

  async addCookies(cookies) {
    throw new NotImplementedException(`method addCookies is not implemented for ${this.constructor.name}`);
  }

  async close() {
    throw new NotImplementedException(`method close is not implemented for ${this.constructor.name}`);
  }

  async release() {
    await this.closePage();
  }

  recordPageVisit() {
    this.proxies.push(this.proxy);
  }
}

module.exports = { AbstractBrowserWrapper };
