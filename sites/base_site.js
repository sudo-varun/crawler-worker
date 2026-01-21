const logger = require("../lib/logger");
const { sleep, STATE_MAP, COUNTRY_MAP } = require("../lib/utils");
const { LUMINATI_UNBLOCKER_PROXY } = require("../config/proxy");
const url = require("url");
const RequestBlockedException = require("../lib/exception/request_blocked_exception");

const fetch = require("node-fetch");
const RateControlService = require("../services/rateControlService");
const RateControlError = require("../exceptions/rateControlError");
const BrowserPools = require("../enums/browser_pools");
const JobStatuses = require("../enums/job_statuses");
const Operations = require("../enums/operations");
const { ApifyWorker } = require("../integrations/apify/apifyWorker");
const SiteHandlerError = require("../exceptions/siteHandlerError");
const Browsers = require("../enums/browsers");
const RubyEmailConfirmWorker = require("../workers/ruby_email_confirm_worker");
const fs = require("fs");
const ProxyNames = require("../enums/proxyNames");
const EmailService = require("../services/emailService");

var context = require("cls-hooked").getNamespace("context");

const MAX_LISTINGS_NUMBER = 100;
const MAX_TOKENS = 100;

class BaseSite {
  #maxCount;

  constructor(
    site,
    _logger,
    services,
    options = {
      maxListingsNumber: MAX_LISTINGS_NUMBER,
      timeoutConfirmation: 30000,
    },
  ) {
    this.site = site;
    this.logger = _logger || context.get("logger") || logger;

    this.services = services;
    this.db = services.db;
    this.proxyService = services.proxyService;
    this.emailConfirmationService = services.emailConfirmationService;
    this.utilitiesBuilderService = services.utilitiesBuilderService;
    this.#maxCount = options?.maxListingsNumber ?? MAX_LISTINGS_NUMBER;
    this.apifyWorker = new ApifyWorker(this.db, this.logger);
    this.browserPoolService = services.browserPoolService;
    this.packageService = services.packageService;
    this.captchaSolver = require("../lib/captcha_solver");
    this.captchaSolver.enableMetrics(this.db);

    this.paths = {
      screenshots: process.env.PATH_SCREENSHOT ?? "/tmp/screenshots",
    };

    this.TIMEOUT_CONFIRMATION = options?.timeoutConfirmation ?? 30000;
  }

  get maxListingsNumber() {
    return this.#maxCount;
  }

  async optout(job, browser) {
    throw "not implemented";
  }

  async email_confirm(job, page) {
    let link = null,
      mail;
    if (job.verify_link) {
      link = job.verify_link;
    } else {
      if (job.email_provider != "gmail") {
        const MailFetcher = require("../lib/mail_fetcher");
        const fetcher = new MailFetcher(this.logger, this.services);
        mail = await fetcher.getEmail(job).catch((e) => {
          console.log("*********", e);
        });
        if (mail) {
          link = EmailService.extract_confirm_link(mail, job);
          if (!link) {
            this.logger.debug("Confirm link not found " + job.email);
            job.last_error = "confirm link not found";
            await job.save();
          }
        } else {
          job = await this.db.email_confirmations.findByPk(job.id, {
            include: [this.db.report_listings, this.db.people_search_sites],
          });
          if (job.verify_link) {
            link = job.verify_link;
          } else {
            this.logger.debug("Email not found " + job.email);
            job.last_error = "email not found";
            await job.save();
            return false;
          }
        }
      }
    }
    if (link) {
      link = this.fixVerifyLink(link);
      if (!job.verify_link) {
        job.verify_link = link;
        job.retries = 1;
        await job.save();
      }

      if (await this.visit_confirm_link(job, link, page, this.services)) {
        job.status = JobStatuses.UpdateStatus;
        job.last_error = null;
        await job.save();
        return true;
      } else {
        if (job.success_pattern) {
          job.last_error = "success pattern not found";
        } else {
          job.last_error = "visit confirm link failed";
        }
        this.logger.debug(job.last_error);
        await job.save();
      }
    }
    return false;
  }

  fixVerifyLink(link) {
    return link.replace(/&amp;/, "&");
  }

  async email_confirm_in_same_browser(page, confirm) {
    // reload to make sure all defaults are retried from server
    confirm = await this.db.email_confirmations.findByPk(confirm.id, {
      include: [this.db.report_listings, this.db.people_search_sites],
    });
    while (confirm.status == "pending" && confirm.retries < 10) {
      await sleep(10);
      confirm = await this.db.email_confirmations.findByPk(confirm.id, {
        include: [this.db.report_listings, this.db.people_search_sites],
      });
      await this.email_confirm(confirm, page);
      confirm.retries += 1;
      await confirm.save();
      confirm = await this.db.email_confirmations.findByPk(confirm.id, {
        include: [this.db.report_listings, this.db.people_search_sites],
      });
    }

    if (confirm.status != "done" && confirm.status != JobStatuses.UpdateStatus) {
      confirm.status = JobStatuses.UpdateFailed;
      await confirm.save();
      await new RubyEmailConfirmWorker().sendMessage(confirm.id, 0);
      return false;
    } else {
      if (confirm.status == JobStatuses.UpdateStatus) {
        await new RubyEmailConfirmWorker().sendMessage(confirm.id, 0);
      }
      return true;
    }
  }

  get proxy() {
    return this._proxy_preference;
  }

  preferred_pool(operation) {
    return BrowserPools.Puppeteer;
  }

  async acquire(job, operation, callback) {
    const config = await this.packageService.getOperationConfig({
      name: this.site.name,
      operation,
    });
    await this.setup_proxy_preference(job, operation, config);

    if (this._proxy_preference.browser) {
      const preferredPool = config?.pool ?? this.preferred_pool(operation);

      this.browser_pool = this.browserPoolService.getBrowserPool(preferredPool);
    } else {
      this.browser_pool = this.browserPoolService.getBrowserPool(BrowserPools.NoBrowser);
    }

    await this.browser_pool(async (browser) => {
      browser.logger = this.logger;
      await callback(browser);
    })(this.proxy);
  }

  async textContent(page, selector_or_element) {
    try {
      if (typeof selector_or_element == "string") {
        return await page.$eval(selector_or_element, (el) => el.textContent);
      } else {
        return await page.evaluate((el) => el.textContent, selector_or_element);
      }
    } catch (e) {
      return null;
    }
  }

  async hrefLink(page, selector_or_element) {
    try {
      if (typeof selector_or_element == "string") {
        return await page.$eval(selector_or_element, (el) => el.href);
      } else {
        return await page.evaluate((el) => el.href, selector_or_element);
      }
    } catch (e) {
      return null;
    }
  }

  async click(page, selector_or_element) {
    if (typeof selector_or_element == "string") {
      selector_or_element = await page.$(selector_or_element);
    }
    return await page.evaluate((el) => el.click(), selector_or_element);
  }

  async get_results_json_via_browser(page, url) {
    this.logger.debug("Fetching json via browser " + url);
    let response = await page.evaluate(async (url) => {
      let http = new XMLHttpRequest();
      http.open("GET", url, false);
      http.send();
      return http.response;
    }, url);
    if (response) {
      if (response.match(/Incapsula/)) {
        throw new RequestBlockedException("Incapsula blocked");
      }
      this.logger.debug("Fetching json success", response.substring(0, 100));
      return JSON.parse(response);
    }
  }

  async get_results_json(page, url) {
    this.logger.debug("Fetching json via unblocker " + url);
    let proxyAgent, proxy;
    proxyAgent = this.proxyService.getProxyAgent();
    let error = null;
    let response = await fetch(url, {
      agent: proxyAgent,
      rejectUnauthorized: false,
      headers: {},
    }).catch((e) => {
      error = e;
    });
    if (error) {
      throw error;
    }
    this.logger.debug(`Fetching json via unblocker ${url}. Status code: ${response.status}`);

    response = await response.text();
    if (response) {
      console.debug("json response", response.substring(0, 100));
      return JSON.parse(response);
    }
  }

  async visit_confirm_link(job, link, page, services) {
    this.logger.debug("Visiting link " + job.id + " " + link);
    await page.goto(link, { timeout: this.TIMEOUT_CONFIRMATION });

    return await this.verify_success_message(job, link, page);
  }

  async verify_success_message(job, link, page) {
    if (!job.success_pattern) {
      return true;
    }
    if (link.match(/onetrust/i)) {
      // intelius needs a delay
      await sleep(5);
    }
    let retries = 5;
    let text = null;
    if (this.config?.pool == "bright-data") {
      await sleep(10); // wait for the turnstile to be solved
    }
    while (retries > 0) {
      text = await this.textContent(page, "body").catch(() => {});
      text = (text || "").toLowerCase();
      let url = await page.evaluate(() => window.location.href).catch((e) => {});
      url = (url || "").toLowerCase();
      let found = job.success_pattern
        .toLowerCase()
        .split("|")
        .find((pattern) => {
          if (text.includes(pattern) || (url && url.includes(pattern))) {
            this.logger.debug("Confirmation successful - " + pattern);
            return true;
          }
        });
      if (found) {
        return true;
      }
      retries = retries - 1;
      await sleep(2);
    }
    this.logger.debug("page text: ", text.replace(/\n/g, "\n "));
    return false;
  }

  allow_datacenter_proxy() {
    return false;
  }

  is_browser_required(operation, job) {
    if (operation == "scrape") {
      // if ALWAYS_USE_BROWSER is set, never use nokogiri for scraping.
      // when its unblocker proxy, always prefer non-browser scraping.  otherwise switch to browser after 2nd failure
      if (
        !process.env.ALWAYS_USE_BROWSER &&
        (process.env.CURL_PROXY_CREDS == LUMINATI_UNBLOCKER_PROXY || job.retries <= 2)
      ) {
        return false;
      } else {
        return true;
      }
    }
    return true;
  }

  curl_low_cost_proxy() {
    return process.env.CURL_LOW_COST_PROXY_CREDS;
  }

  curl_proxy() {
    return process.env.CURL_PROXY_CREDS;
  }

  async setup_proxy_preference(job, operation, config) {
    if (config?.pool === BrowserPools.BrightData) {
      this._proxy_preference = { browser: true };
    }

    if (this._proxy_preference) {
      return this._proxy_preference;
    }

    this._proxy_preference = await this.proxyService.get_settings(
      this.site.id,
      operation,
      job.retries,
      this.allow_datacenter_proxy(),
    );

    // use defaults when there is no site proxy settings in DB
    if (!this._proxy_preference) {
      this._proxy_preference = this.db.site_proxy_settings.build({
        people_search_site_id: this.site.id,
        operation: operation,
        min_attempt: job.retries,
        max_attempt: job.retries,
      });

      this._proxy_preference.browser = this.is_browser_required(operation, job);

      let proxy;
      if (!this._proxy_preference.browser) {
        if (this.allow_datacenter_proxy() && (job.retries == 1 || job.retries == 3)) {
          // use low cost proxy on 1st and 3rd try.
          proxy = await this.proxyService.get_low_cost_proxy();
        } else {
          proxy = await this.proxyService.get_curl_proxy();
        }
      } else {
        proxy = await this.proxyService.get_proxy(ProxyNames.BrightDataResidential);
      }
      this._proxy_preference.proxy_id = proxy.id;
      this._proxy_preference.proxy = proxy;
    } else {
      // overwrite browser settings with what the site-handler wants
      // we will gradually get rid of this when we move all site specific settings to DB
      if (!this._proxy_preference.browser) {
        const proxy_name = this._proxy_preference.proxy.name;

        if (proxy_name === ProxyNames.BrightDataUnlocker && this.is_browser_required(operation, job)) {
          this.logger.debug("Cannot use unlocker proxy with the browser, overwriting proxy to residential proxy");
          this._proxy_preference.proxy = await this.proxyService.get_proxy(ProxyNames.BrightDataResidential);
        }
        this._proxy_preference.browser = this.is_browser_required(operation, job);
      }
    }

    this._proxy_preference.browser_type = config?.browser ?? this.browser_type(operation, job);
  }

  get_state_code(state_name) {
    let regex = new RegExp(state_name.replace(/[\s]+/gi, "[\\s]+"), "i");
    for (let code in STATE_MAP) {
      if (Object.hasOwn(STATE_MAP, code) && STATE_MAP[code].match(regex)) {
        return code;
      }
    }
    return state_name;
  }

  get_field_from_query_string(link, key) {
    return url.parse(link, true).query[key];
  }

  async wait_for_cloudflare(page, retries = 10) {
    let waiting;
    while (retries > 0) {
      retries -= 1;
      try {
        waiting = await page.$("#challenge-running");
      } catch (e) {
        waiting = null;
      }
      if (!waiting) break;
      await sleep(2);
    }
    if (waiting) {
      throw new RequestBlockedException("cloudflare blocked");
    }
  }

  async wait_for_hcaptcha(page, retries = 10, selector = ".h-captcha") {
    let hcaptcha;
    while (retries > 0) {
      retries -= 1;
      try {
        hcaptcha = await page.$(selector);
      } catch (e) {
        hcaptcha = null;
      }
      if (hcaptcha) break;
      await sleep(2);
    }
    if (!hcaptcha) {
      this.logger.debug("No hcaptcha detected");
    }
    return hcaptcha;
  }

  get_base_url(page_url) {
    return page_url.replace(/(?<=[a-z])\/.+$/i, "");
  }

  async autoScroll(page) {
    try {
      await page.evaluate(async () => {
        await new Promise((resolve, reject) => {
          var totalHeight = 0;
          var distance = parseInt(Math.random() * 500);
          var timer = setInterval(
            () => {
              var scrollHeight = document.body.scrollHeight;
              window.scrollBy(0, distance);
              totalHeight += distance;

              if (totalHeight >= scrollHeight - window.innerHeight) {
                clearInterval(timer);
                resolve();
              }
            },
            parseInt(Math.random() * 100),
          );
        });
      });
    } catch (e) {}
  }

  async fetch_phone(job, callback) {
    const { phone_pool } = require("../lib/phone_pool");

    await phone_pool(async (phone_wrapper) => {
      await phone_wrapper.lock(job.id, this.logger, this.db);
      await callback(phone_wrapper.phone);
      // async decorator will release lock
    })();
  }

  browser_type(operation, job) {
    return Browsers.Firefox;
  }

  async tryOpenUrl(page, url, timeout) {
    const started = performance.now();
    const result = {};

    try {
      const response = await page.goto(url, { timeout: timeout });
      result.statusCode = await response.status();
    } catch (e) {
      this.logger.debug(`Failed to open ${url} for ${performance.now() - started} ms. Error: ${e}`);
      return { error: e };
    }
    this.logger.debug(`Page loaded in ${performance.now() - started} ms. Status code = ${result.statusCode}`);

    return result;
  }

  async retainToken(options) {
    const rateControl = new RateControlService(
      this.db,
      this.logger,
      options.groupId ? options.groupId : this.constructor.name,
      options.action,
      options.maxTokens ? options.maxTokens : MAX_TOKENS,
    );

    if (!(await rateControl.tryGetToken())) {
      throw new RateControlError(rateControl);
    }

    return rateControl;
  }

  async getUtilities(operation, options = { screenshots: false }) {
    return await this.utilitiesBuilderService.build(operation);
  }

  async getLogger() {
    const { Logger } = await this.packageService.getRootPackageByName("common");

    return new Logger(
      this.logger.error.bind(this.logger),
      this.logger.warn.bind(this.logger),
      this.logger.info.bind(this.logger),
      this.logger.debug.bind(this.logger),
    );
  }

  getEmailConfirmationOptions(optoutJob) {
    throw new SiteHandlerError(this.constructor.name, Operations.Optout, "getEmailConfirmationOptions not implemented");
  }

  getAddressWithStateCode(address) {
    if (!address) return address;
    for (let [stateCode, stateName] of Object.entries(STATE_MAP)) {
      const regex = new RegExp(`\\b${stateName}\\b`, "gi");
      if (regex.test(address)) {
        address = address.replace(regex, stateCode);
      }
    }
    return address;
  }
  getAddressWithCountryCode(address) {
    if (!address) return address;
    for (let [countryCode, countryName] of Object.entries(COUNTRY_MAP)) {
      const regex = new RegExp(`\\b${countryName}\\b`, "gi"); // create regex with word boundaries and global flag and case flag
      if (regex.test(address)) {
        address = address.replace(regex, countryCode); // assign result of replace back to address
      }
    }
    return address;
  }
  async save_screenshot(page, filename) {
    if (!fs.existsSync("/tmp/screenshots")) {
      fs.mkdirSync("/tmp/screenshots");
    }

    await page.screenshot({
      path: "/tmp/screenshots" + "/" + filename,
      type: "jpeg",
      fullPage: true,
    });
  }
}

module.exports = BaseSite;
