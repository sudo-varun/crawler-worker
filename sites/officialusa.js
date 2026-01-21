const BrowserPools = require("../enums/browser_pools");
const { StructuredBaseSite } = require("./structuredBaseSite");

class Officialusa extends StructuredBaseSite {
  preferred_pool(operation) {
    return BrowserPools.Playwright;
  }

  getOptoutUrl(job) {
    return this.site.optout_url;
  }

  async getScrapeInput(job) {
    const myUrl = new URL(job.url);
    const queryString = myUrl.search;
    const urlParams = new URLSearchParams(queryString);
    const name = urlParams.get("name");
    return {url: job.url, correlationId: job.getCorrelationId(), maxRecords: 100, name};
  }

  async getOptoutInput(job) {
    return {
      url: job.getParam('url'),
      name: job.getParam('name'),
      address: job.getParam('address'),
      email: job.getParam('email'),
      correlationId: job.getCorrelationId()
    };
  }

  async getVerifyOptoutInput(job) {
    return {
      address: job.listing_optout.getParam('address')
    }
  }

}

module.exports = Officialusa;