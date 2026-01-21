const BrowserPools = require("../enums/browser_pools");
const { StructuredBaseSite } = require("./structuredBaseSite");

class Arivify extends StructuredBaseSite {
  preferred_pool(operation) {
    return BrowserPools.Playwright;
  }

  async getOptoutInput(job) {
    return {
      fullName: job.getParam("name"),
      propertyUrl: job.getParam("url"),
      email: job.getParam("email")
    };
  }

  getOptoutUrl(job) {
    return this.site.optout_url;
  }

  getVerifyOptoutUrl(job) {
    return job.listing_optout.report_listing.url;
  }

}

module.exports = Arivify;