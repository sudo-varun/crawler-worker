const BrowserPools = require("../enums/browser_pools");
const { StructuredBaseSite } = require("./structuredBaseSite");

class Opencorpdata extends StructuredBaseSite {
  preferred_pool(operation) {
    return BrowserPools.Playwright;
  }

  async getOptoutInput(job) {
    return {
      email: job.getParam('email'),
      url: job.getParam('url')
    }
  }

  getOptoutUrl(job) {
    return this.site.optout_url;
  }

}

module.exports = Opencorpdata;