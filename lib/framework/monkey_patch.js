const logger = require("../logger");
const RequestBlockedException = require("../exception/request_blocked_exception");
const { sleep } = require("../utils");

var context = require("cls-hooked").getNamespace("context");

async function gotoWithReferrer(page, url, options = {}) {
  await page.evaluate((url) => {
    let a = document.createElement("a");
    a.setAttribute("href", url);
    a.textContent = "link";
    let parent = document.getElementsByTagName("body")[0] || document.documentElement;
    parent.insertBefore(a, parent.firstChild);
    a.click();
  }, url);
  await page.waitForNavigation(options);
}

async function waitForSelectors(selectors, options = {}) {
  let promises = selectors.map((selector) => {
    return this.waitForSelector(selector, options).catch();
  });
  await Promise.any(promises);
}

async function checkIfBlocked() {
  let iframe_link = await this.$eval("iframe, script", (el) => el.getAttribute("src")).catch((e) => {});
  if (iframe_link && iframe_link.match(/Incapsula/i)) {
    if (this.browser_wrapper && this.browser_wrapper.is_real_browser) {
      (this.logger || context.get("logger") || logger).debug(
        this.framework(),
        "got incapsula iframe/script, wait for 8 seconds to see if it goes away.",
      );
      await sleep(8);
      iframe_link = await this.$eval("iframe", (el) => el.src).catch(() => {});
      if (iframe_link && iframe_link.match(/Incapsula/i)) {
        throw new RequestBlockedException("Incapsula blocked");
      }
    } else {
      throw new RequestBlockedException("Incapsula blocked");
    }
  }
}

function getProxyString() {
  let proxy = this.browser_wrapper ? this.browser_wrapper.proxy : "";

  if (typeof proxy === "string") {
    return proxy;
  }

  return proxy.get_proxy_string ? proxy.get_proxy_string(false) : "";
}

async function goto(url, options = {}) {
  let response;
  if (url.indexOf("http") === 0) {
    this.recordPageVisit();
  }
  let _logger = this.logger || context.get("logger") || logger;
  if (options.referrer) {
    _logger.debug(`${this.framework()} visiting url with current page referrer ${getProxyString() ?? " "}${url}`);
    response = await gotoWithReferrer(this, url, options);
  } else {
    _logger.debug(`${this.framework()} visiting url ${getProxyString() ?? " "}${url}`);
    response = await this._goto(url, options);
  }
  await this.checkIfBlocked();
  return response;
}

function recordPageVisit() {
  if (this.browser_wrapper) {
    this.browser_wrapper.recordPageVisit();
  }
}

function patchOptionSection(page) {
  if (!page.selectOption) {
    page.selectOption = async (selector, value) => {
      return await page.select(selector, value);
    };
  }

  if (!page.select) {
    page.select = async (selector, value) => {
      return await page.selectOption(selector, value);
    };
  }
}

module.exports.patchPage = function (page, browser, framework = null, goto_method = goto) {
  let prototype = Object.getPrototypeOf(page);
  page.guid = Math.floor(Math.random() * 10000000);
  page.browser_wrapper = browser;
  page.logger = browser.logger;
  page.recordPageVisit = recordPageVisit;
  page.waitForSelectors = waitForSelectors;
  page.checkIfBlocked = checkIfBlocked;

  patchOptionSection(page);

  if (!page._goto) {
    page._goto = prototype.goto;
    page.goto = goto_method;
  }
  // to make fill method common to playwright and puppeteer
  if (!page.fill) {
    page.fill = prototype.type;
  }
  if (!page.framework) {
    page.framework = function () {
      return framework;
    };
  }
};
