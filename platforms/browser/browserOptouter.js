const Operations = require("../../enums/operations");
const RateControlError = require("../../exceptions/rateControlError");
const SiteHandlerError = require("../../exceptions/siteHandlerError");
const BrowserOperator = require("./browserOperator");

class BrowserOptouter extends BrowserOperator {
  constructor(site, services, logger) {
    super(site, services, logger, Operations.Optout);
  }

  async operate(job, browser) {
    const response = { success: false };

    try {
      await this.handler.optout(job, browser);
      if (this.handler.optout_success) {
        await this.metricsService.succeeded({ browser });
        response.success = true;
        response.updateSent = true;
      }

      return response;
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
        return response;
      }

      return response;
    }
  }
}

module.exports = BrowserOptouter;