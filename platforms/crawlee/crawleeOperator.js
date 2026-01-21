const { sleep } = require("crawlee");
const AbstractOperator = require("../abstract/abstractOperator");
const CrawleeOperatorHelper = require("./crawleeOperatorHelper");
const Operations = require("../../enums/operations");

class CrawleeOperator extends AbstractOperator {
  #urls = new Map([
    [Operations.Scrape, (job, input) => job.next_page_url || ((this.config && this.config.getScrapeUrl) ? this.config.getScrapeUrl(input) : job.url)],
    [Operations.Optout, (job, input) => (this.config && this.config.getOptoutUrl) ? this.config.getOptoutUrl(input) : job.report_listing.url],
    [Operations.Verify, (job, input) => (this.config && this.config.getVerifyUrl) ? this.config.getVerifyUrl(input) : job.listingUrl],
  ]);

  constructor(site, services, logger, operation) {
    super(site, services, logger);
    this.helper = new CrawleeOperatorHelper(site, services, logger, operation);
    this.operation = operation;
  }

  async init() {
    const logger = await this.getLogger();
    const utilities = await this.utilitiesBuilderService.build(this.operation);
    this.storage = utilities.storage;
    return this.helper.init(this, logger, utilities);
  }

  async process(job, message) {
    const { ResultCodes } = await this.packageService.getRootPackageByName('utils');
    const result = { success: false };
    let response = null;
    const url = this.#urls.get(this.operation)(job);
    const input = await this.packageService.generateInput(this.site, job, this.operation);

    const crawleeRateControlService = require('./crawleeRateControl');
    const available = crawleeRateControlService.allocate();
    if (!available) {
      result.rateControl = true;
      return result;
    }

    try {
      response = await this.helper.process(job, message, url, input);

      Object.assign(result, await this.processResponse(response));
    } catch (e) {
      result.exception = e;
      result.code = ResultCodes.SystemError;
    } finally {
      result.timeTaken = response?.crawlerRuntimeMillis / 1000;
      crawleeRateControlService.release();
      await this.postProcess(job);
      return result;
    }
  }

  async postProcess(job) {
  }

  async processResponse(response) {
    const { ResultCodes } = await this.packageService.getRootPackageByName('utils');
    const resultCode = await this.storage.getValue("resultCode");
    const result = { success: resultCode === ResultCodes.OK || resultCode === ResultCodes.NotFound, code: resultCode };

    result.updateStatus = result.success;
    result.sendBackToRuby = result.success;

    if (!result.success) {
      const error = await this.storage.getValue("error");
      if (error) {
        result.error = error;
        result.exception = { message: error, code: resultCode, stack: {} };
      }
    }

    return result;
  }

  async getUtilities(operation, options = { screenshots: false }) {
    const { Utilities } = await import("@Abine/common");
    const { CaptchaSolver } = await import("@Abine/captcha-solvers");

    const utilities = new Utilities(null,
      this.storage.pushData.bind(this.storage),
      async (msec) => { await sleep(msec) },
      this.storage.setValue.bind(this.storage));

    utilities.getCaptchaSolver = (page, logger) => { return new CaptchaSolver(page, logger, utilities); };
    utilities.getCaptchaSolver.bind(utilities);

    return utilities;
  }

  async getLogger() {
    const { Logger } = await import("@Abine/common");

    return new Logger(this.logger.error.bind(this.logger),
      this.logger.warn.bind(this.logger),
      this.logger.info.bind(this.logger),
      this.logger.debug.bind(this.logger));
  }
}

module.exports = CrawleeOperator;