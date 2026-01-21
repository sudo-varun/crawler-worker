const {USER_AGENTS, randomize_proxy_port} = require("../utils");
const PuppeteerBrowser = require("./puppeteer_browser");
const logger = require("../logger");
const {LUMINATI_UNBLOCKER_PROXY} = require("../../config/proxy");
const fetch = require('node-fetch');
const ProxyAgent = require("proxy-agent");
const BrowserPools = require("../../enums/browser_pools");
const { AbstractBrowserWrapper } = require("./abstractBrowserWrapper");
var context = require('cls-hooked').getNamespace('context');

// temporary, till we figure out a way to pass ignore cert flag to node-fetch calls.
process.env["NODE_TLS_REJECT_UNAUTHORIZED"] = 0;

async function goto_without_browser(url, options={}) {
  let response;
  let _logger = this.logger || context.get('logger') || logger;
  if (url.indexOf('http') === 0) {
    this.recordPageVisit();
  }
  this._url = url;

  let html;
  if (url.indexOf('http') === 0) {
    if (this.browser_wrapper && this.browser_wrapper.proxy) {
      let proxyAgent, proxy;

      if (typeof this.browser_wrapper.proxy == 'string') {
        proxy = this.browser_wrapper.proxy;
        if (!proxy.includes('http')) {
          proxy = 'http://' + proxy;
        }
      } else {
        proxy = this.browser_wrapper.proxy.get_proxy_string();
      }
      _logger.debug(this.framework(), "fetching url", proxy ? proxy.split('@').pop() : '', url);
      const original_proxy = proxy;
      proxy = randomize_proxy_port(proxy);
      proxyAgent = new ProxyAgent(proxy);
      let error = null;
      let headers = {};
      if (original_proxy && original_proxy != LUMINATI_UNBLOCKER_PROXY) {
        headers['user-agent'] = USER_AGENTS.random();
        _logger.debug(this.framework(), "user-agent", headers['user-agent']);
      }
      response = await fetch(url, {agent: proxyAgent, rejectUnauthorized: false, headers: headers}).catch((e) => {error = e});

      if (error) {
        throw error;
      }
      html = await response.text();
    } else {
      _logger.debug(this.framework(), "fetching url", '', url);
      try {
        response = await fetch(url);
        html = await response.text();
      } catch(e) {
        html = '';
        throw e;
      }
    }
  } else {
    html = '';
  }

  if (url.includes('nuwber') && html) {
    _logger.debug("*** ", url);
    _logger.debug(html);
  }

  this._html = html;

  await this.setContent(html);

  await this.checkIfBlocked();

  const respObject = new Object(response);
  respObject.status = ()=> response.status;
  return respObject;
}

class NoBrowserWrapper extends AbstractBrowserWrapper {
  constructor() {
    super({is_real_browser: false});
    this.goto_method = goto_without_browser;
  }

  async init() {
    if (this.browser) return;
    if (typeof this.proxy == 'string') {
      this.browser = await PuppeteerBrowser.instance.context(this.proxy);
    } else {
      this.browser = await PuppeteerBrowser.instance.context(this.proxy.get_proxy_string(false));
    }
    this.browser.logger = this.logger;
  }

  async release() {
    await this.closePage();
  }

  async newPage(proxy = null, options = null) {
    if (proxy && proxy.isValid()) {
      this.proxy = proxy;
    }

    await this.init();

    let page = await this.browser.newPage();
    page.post = this.post.bind(this);

    // disable all requests from page (to avoid loading javascript/iframe/images/etc)
    await page.setRequestInterception(true);
    page.on('request', request => {
      request.abort();
    });

    page.is_real_browser = this.is_real_browser;
    this.current_page = page;
    return page;
  }

  async closePage() {
    if (this.current_page) {
      await this.current_page.close();
      this.current_page = null;
    }
    this.proxies = [];
  }

  async html() {
    if (!this._html) {
      return "-- no html --";
    }
    return this._html;
  }

  async url() {
    if (!this._url) {
      return "-- no url --";
    }
    return this._url;
  }

  async addCookies(cookies) {
    // nothing to do for now.
  }

  recordPageVisit() {
    this.proxies.push(this.proxy);
  }

  close() {
    if (!this.browser) return;
    this.closePage();
  }

  getDescription() {
    return BrowserPools.NoBrowser;
  }

  async getProxySettings() {
    let proxyAgent, proxy;

    if (typeof this.browser_wrapper.proxy == 'string') {
      proxy = this.browser_wrapper.proxy;
      if (!proxy.includes('http')) {
        proxy = 'http://' + proxy;
      }
    } else {
      proxy = this.browser_wrapper.proxy.get_proxy_string();
    }
    const originalProxy = proxy;
    proxy = randomize_proxy_port(proxy);
    proxyAgent = new ProxyAgent(proxy);
    let headers = {};
    if (originalProxy && originalProxy != LUMINATI_UNBLOCKER_PROXY) {
      headers['user-agent'] = USER_AGENTS.random();
    }

    return { proxyAgent, headers };
  }

  async getFetchParams() {
    let fetchParams = {};
    if (this.browser_wrapper && this.browser_wrapper.proxy) {
      let { proxyAgent, headers } = await this.getProxySettings();
      if (proxyAgent) {
        fetchParams.agent = proxyAgent;
        fetchParams.rejectUnauthorized = false;
        fetchParams.headers = headers;
      }
    }

    if (!fetchParams.headers) {
      fetchParams.headers = {};
    }

    return fetchParams;
  }

  async post(url, headers, body) {
    const fetchParams = await this.getFetchParams();
    fetchParams.method = 'POST';
    fetchParams.headers["Content-Type"] = "application/json";
    for (let key in headers) {
      fetchParams.headers[key] = headers[key];
    }
    fetchParams.body = JSON.stringify(body);

    let error = null;
    const response = await fetch(url, fetchParams).catch((e) => { error = e });

    if (error) {
      return { success: false, error };
    }

    return { success: true, data: await response.json() };
  }
}

module.exports = NoBrowserWrapper;
