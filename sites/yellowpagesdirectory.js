const BrowserPools = require("../enums/browser_pools");
const { StructuredBaseSite } = require("./structuredBaseSite");

class Yellowpagesdirectory extends StructuredBaseSite {
  preferred_pool(operation) {
    return BrowserPools.Playwright;
  }

  getOptoutUrl(job) {
    return this.site.optout_url;
  }


  async getOptoutInput(job) {
    return {
      url: job.getParam('url'),
      name: job.getParam('name'),
      email: job.getParam('email'),
      correlationId: job.getCorrelationId()
    };
  }

  async getVerifyOptoutInput(job) {
    return {
      unique_id: job.listing_optout.getParam('unique_id')
    }
  }

  getVerifyOptoutUrl(job) {
    return job.listing_optout.getParam('url');
  }

}

module.exports = Yellowpagesdirectory;