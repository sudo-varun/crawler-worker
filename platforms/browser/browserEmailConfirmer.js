const Operations = require("../../enums/operations");
const RateControlError = require("../../exceptions/rateControlError");
const SiteHandlerError = require("../../exceptions/siteHandlerError");
const BrowserOperator = require("./browserOperator");

class BrowserEmailConfirmer extends BrowserOperator {
  constructor(site, services, logger) {
    super(site, services, logger, Operations.Email);
  }

  async operate(job, browser) {
    const response = { success: false };

    try {
      const page = await browser.newPage(this.handler.proxy);
      try {
        let status = await this.handler.email_confirm(job, page);
        if (status) {
          await this.metricsService.succeeded({ browser });
          response.success = true;
          this.logger.debug("email confirm success", job.id);
          return response;
        }
      } catch (e) {
        if (e instanceof RateControlError) {
          response.rateControl = true;
          return response;
        }

        await this.metricsService.failed({ browser });
        response.exception = e;

        if (e instanceof SiteHandlerError && e.unsolvable === true) {
          response.updateFailed = true;
          response.unsolvable = true;
        }
        return response;
      }
    } catch (e) {
      await this.metricsService.failed({ browser });
      response.newPageFailed = true;
      response.exception = e;
      return response;
    }

    return response;
  }
}

module.exports = BrowserEmailConfirmer;