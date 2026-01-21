const BrowserPools = require("../enums/browser_pools");
const { StructuredBaseSite } = require("./structuredBaseSite");

class Radaris extends StructuredBaseSite {
  preferred_pool(operation) {
    return BrowserPools.Playwright;
  }

  async getOptoutInput(job) {
    return { 
      personalUrl: job.report_listing.url, 
      name: job.report_listing.name, 
      email: job.getParam('email') 
    };
  }

  getOptoutUrl(job) {
    return this.site.optout_url;
  }
}

module.exports = Radaris;