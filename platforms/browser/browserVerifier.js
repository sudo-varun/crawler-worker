const Operations = require("../../enums/operations");
const RateControlError = require("../../exceptions/rateControlError");
const BrowserOperator = require("./browserOperator");

class BrowserVerifier extends BrowserOperator {
  constructor(site, services, logger) {
    super(site, services, logger, Operations.Verify);
  }

  async operate(job, browser) {
    const response = { success: false };

    try {
      let status = await this.handler.verify_optout(job, browser);
      await this.metricsService.succeeded({ browser });

      response.success = true;
      response.status = status;
      return response;
    } catch (e) {
      if (e instanceof RateControlError) {
        response.rateControl = true;
        return response;
      }

      response.exception = e;
      await this.metricsService.failed({ browser });
      return response;
    }
  }
}

module.exports = BrowserVerifier;