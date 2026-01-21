const BrowserPools = require("../enums/browser_pools");
const { StructuredBaseSite } = require("./structuredBaseSite");

class BackgroundCheck extends StructuredBaseSite {
  preferred_pool(operation) {
    return BrowserPools.Playwright;
  }

  async getScrapeInput(job) {
    const input = await super.getScrapeInput(job);
    input.totalCount = job.num_results;
    input.lastError = job.last_error;
    return input;
  }

  getScrapingOptions() {
    return {
      initialTimeout: 120000,
      scrapingMode: 'results'
    }
  }

  async getOptoutInput(job) {
    return {
      url_id: job.getParam('url_id'),
      label: job.getParam('label'),
      name: job.getParam('name'),
      email: job.getParam('email')
    };
  }

  getOptoutUrl(job) {
    const url = new URL(job.getParam('url'));
    const urlId = url.searchParams.get('url_id');

    return `https://backgroundcheck.run/ng/control/${urlId}`;
  }
}

module.exports = BackgroundCheck;