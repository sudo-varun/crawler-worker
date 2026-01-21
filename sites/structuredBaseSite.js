const { DelayedExecutionError } = require("../exceptions/delayedExecutionError");
const SiteHandlerError = require("../exceptions/siteHandlerError");
const BaseSite = require("./base_site");
const Operations = require("../enums/operations");
const JobStatuses = require("../enums/job_statuses");
const RubyEmailConfirmWorker = require("../workers/ruby_email_confirm_worker");
const BrowserPools = require("../enums/browser_pools");
const Browsers = require("../enums/browsers");
const { Platforms } = require("../enums/platforms");

class StructuredBaseSite extends BaseSite {
  constructor(site, logger, services, options, config) {
    super(site, logger, services, options);

    this.config = config;
    if (config?.getHooks) {
      this.getHooks = config.getHooks;
    }
  }

  getUtilitiesOptions() {
    return { screenshots: process.env.SCREENSHOTS_ALLOWED === "true" };
  }

  async prepareRequest(request, page, utilities) {
    if (this.getHooks) {
      const hooks = this.getHooks(request.operation, this.logger);
      for (let hook of hooks) {
        await hook({ page, utilities, request });
      }
    }
  }

  async execute(browser, operation, url, operatorClass, input, options, execute) {
    try {
      const initialTimeout = options ? options.initialTimeout ?? 60000 : 60000;
      const utilities = await this.getUtilities(operation, this.getUtilitiesOptions(), browser);
      this.storage = utilities.storage;
      const excecutionOptions = options
        ? { ...options, platform: Platforms.OnPremiseBrowser }
        : { platform: Platforms.OnPremiseBrowser };

      const pageOptions = { ...options, proxyBypassEnabled: options?.proxy_bypass ?? true, logger: this.logger };
      const page = await browser.newPage(this.proxy, pageOptions);

      const request = { operation, url, input };
      await this.prepareRequest(request, page, utilities);

      if (url) {
        await page.goto(url, { timeout: initialTimeout });
      }

      const operator = new operatorClass(page, await this.getLogger(), utilities, input, excecutionOptions, request);

      return await execute(operator);
    } catch (e) {
      this.logger.debug(e);
      throw new SiteHandlerError(this.constructor.name, operation, e.message, e);
    }
  }

  is_browser_required(operation, job) {
    if (this.config?.pool && this.config.pool !== BrowserPools.NoBrowser) {
      return true;
    }

    return super.is_browser_required(operation, job);
  }

  browser_type(operation, job) {
    return this.config?.browser ?? Browsers.Firefox;
  }

  get ignoreProxy() {
    return this.config?.pool === BrowserPools.BrightData;
  }

  preferred_pool(operation) {
    return this.config?.pool ?? super.preferred_pool(operation);
  }

  async getScraper() {
    const { Scraper } = await this.#getPackage();

    return Scraper;
  }

  async getScrapeInput(job) {
    return await this.packageService.generateInput(this.site, job, Operations.Scrape);
  }

  getScrapingOptions(config) {
    if (!config || !config.options) {
      return { initialTimeout: 60000 };
    }

    return config.options;
  }

  async scrape(job, browser) {
    const { Operations } = await this.packageService.getRootPackageByName("common");
    const config = await this.getOperationConfig(Operations.Scrape);

    let input = await this.getScrapeInput(job);

    // allow modifying input from npm package
    if (config && config.getScrapeInput) {
      input = await config.getScrapeInput(input, job, this.logger);
    }
    const options = this.getScrapingOptions(config);
    const scrapeUrl = job.next_page_url || (config && config.getScrapeUrl ? config.getScrapeUrl(input) : job.url);

    try {
      const result = await this.execute(
        browser,
        Operations.Scrape,
        scrapeUrl,
        await this.getScraper(),
        input,
        options,
        async (scraper) => await scraper.scrape(),
      );

      // FIXME isSuccessfulResult check can be removed after migration to ScrapeResult object
      const success =
        (result.constructor.name === "ScrapeResult" && result.success) || (await this.isSuccessfulResult(result));

      if (!success) {
        const errMessage = result.message ?? result.error;
        throw new SiteHandlerError(
          this.site.name,
          Operations.Scrape,
          errMessage ?? `Failed to crawl [${result.code ?? result}]`,
          null,
          result.unsolvable === true,
        );
      }

      const nextPageUrl = result.nextPageUrl ?? null;

      if (nextPageUrl && job.num_results + this.storage.listings.length < input.maxRecords && !job.testContext) {
        job.next_page_url = nextPageUrl;
        throw new DelayedExecutionError(`Delayed next page crawl ${nextPageUrl}`);
      }

      job.next_page_url = null;

      const response = { success: true };
      response.message = result.message ?? result.error ?? null;

      return response;
    } finally {
      // saving results crawled even if exception was thrown
      await job.saveListings(this.db, this.storage.listings);
      const numResults = this.storage.listings.length;
      job.num_results += numResults;
      await job.save();
    }
  }

  /**
   * @deprecated the ScrapeResult object success property replaces this check
   * @param {Object} result
   * @returns {Boolean}
   */
  async isSuccessfulResult(result) {
    const { ResultCodes } = await this.packageService.getRootPackageByName("utils");
    const successfulCodes = new Set([ResultCodes.OK, ResultCodes.Gone, ResultCodes.NotFound]);

    return successfulCodes.has(result.code ?? result);
  }

  async getOptouter() {
    const { Optouter } = await this.#getPackage();

    return Optouter;
  }

  async getOptoutInput(job) {
    return await this.packageService.generateInput(this.site, job, Operations.Optout);
  }

  getOptoutUrl(job) {
    return job.report_listing.url;
  }

  async optout(job, browser) {
    const { Operations } = await this.packageService.getRootPackageByName("common");
    let config = await this.getOperationConfig(Operations.Optout);
    if (!config) config = {};

    if (config.options) {
      config = { ...config, ...config.options };
    }

    const input = await this.getOptoutInput(job);
    const optoutUrl = config && config.getOptoutUrl ? config.getOptoutUrl(input) : this.getOptoutUrl(job);
    const params = JSON.parse(job.params);
    if (params.email_provider) {
      config.email_provider = params.email_provider;
    }

    const result = await this.execute(
      browser,
      Operations.Optout,
      optoutUrl,
      await this.getOptouter(),
      input,
      config,
      async (optouter) => await optouter.optout(),
    );

    if (!result.success) {
      this.logger.debug(`optout result: ${JSON.stringify(result)}}`);
    }

    if (result.success) {
      const emailConfirmInput = await this.getOptoutInput(job);
      if (emailConfirmInput.emailConfirmationNeeded === true && !result.code) {
        this.logger.debug(`#optout emailConfiguration: ${JSON.stringify(emailConfirmInput.emailConfiguration)}}`);
        await this.triggerEmailConfirmation(job, emailConfirmInput.emailConfiguration);
      }

      this.optout_success = result.success;
    }

    if (!result.success) {
      throw new SiteHandlerError(
        this.site.name,
        Operations.Optout,
        result.message ?? result.error,
        null,
        result.unsolvable === true,
      );
    }

    return result.success;
  }

  async triggerEmailConfirmation(job, config) {
    this.logger.debug("optout success, triggering email confirmation");

    await this.emailConfirmationService.schedule(job, config ?? this.getEmailConfirmationOptions(job));
  }

  async getOptoutVerifier() {
    const { OptoutVerifier } = await this.#getPackage();

    return OptoutVerifier;
  }

  async getVerifyOptoutInput(job) {
    return await this.packageService.generateInput(this.site, job, Operations.Verify);
  }

  getVerifyOptoutUrl(job) {
    return job.listingUrl;
  }

  async verify_optout(job, browser) {
    const { Operations } = await this.packageService.getRootPackageByName("common");
    const input = await this.getVerifyOptoutInput(job);
    let config = await this.getOperationConfig(Operations.Verify);
    const verifyOptoutUrl =
      config && config.getVerifyOptoutUrl ? config.getVerifyOptoutUrl(input) : this.getVerifyOptoutUrl(job);

    const verifyResult = await this.execute(
      browser,
      Operations.Verify,
      verifyOptoutUrl,
      await this.getOptoutVerifier(),
      input,
      null,
      async (optoutVerifier) => await optoutVerifier.verify(),
    );

    // FIXME the result from verify() should be a VerifyResult object,
    // but we still need to support the older boolean type until the transition is complete
    if (typeof verifyResult === "boolean") {
      return verifyResult;
    } else if (typeof verifyResult === "object" && verifyResult.constructor.name === "VerifyResult") {
      if (!verifyResult.success) {
        this.logger.debug(verifyResult.message);
      }
      return verifyResult.success;
    } else {
      this.logger.debug(`unknown result ${verifyResult}`);
      return false;
    }
  }

  async getUtilities(operation, options, browser) {
    const utilities = await super.getUtilities(operation, options);

    utilities.confirmEmail = async (page, input, config) => {
      return await this.confirmEmail(page, input, config, utilities);
    };

    utilities.addCookies = async (cookies) => {
      await browser.addCookies(cookies);
    };

    return utilities;
  }

  async confirmEmail(page, input, config, utilities) {
    let options = {
      ...config,
      ...input,
      ...config.email,
    };

    try {
      let confirmation = await this.emailConfirmationService.createEmailConfirmation(options);

      confirmation = await this.emailConfirmationService.get(confirmation.id);

      while (confirmation.status === JobStatuses.Pending && confirmation.retries < 10) {
        await utilities.sleep(10000);
        confirmation = await this.emailConfirmationService.get(confirmation.id);
        await this.email_confirm(confirmation, page);
        confirmation.retries += 1;
        await confirmation.save();
        confirmation = await this.emailConfirmationService.get(confirmation.id);
      }

      if (confirmation.status != JobStatuses.Done && confirmation.status != JobStatuses.UpdateStatus) {
        confirmation.status = JobStatuses.UpdateFailed;
        await confirmation.save();
        await new RubyEmailConfirmWorker().sendMessage(confirmation.id, 0);
        return { success: false, error: "Email confirmation failed" };
      } else if (confirmation.status == JobStatuses.UpdateStatus) {
        await new RubyEmailConfirmWorker().sendMessage(confirmation.id, 0);
      }
    } catch (e) {
      return { success: false, error: e.message };
    }

    return { success: true };
  }

  async getOperationConfig(operation) {
    return await this.packageService.getOperationConfig({ name: this.site.name, operation });
  }

  async #getPackage() {
    return await this.packageService.getPackage({ name: this.site.name });
  }
}

module.exports = { StructuredBaseSite };
