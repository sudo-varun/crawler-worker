const BrowserPools = require("../enums/browser_pools");
const {GoogleSearchSite} = require("./googleSearchSite");

class AroundDeal extends GoogleSearchSite {
  preferred_pool(operation) {
    return BrowserPools.Playwright;
  }

  async getScrapeInput(job) {
    const input = await super.getScrapeInput(job);
    input.crawl_id = job.crawl_id;
    input.people_search_site_id = job.people_search_site_id;
    return input;
  }
  async getOptoutInput(job) {
    let others = job.getParam('others');
    let linkedin_url = job.getParam('linkedin_url');
    let company = null;
    if (others) {
      others.split('\n').find((other) => other.includes('linkedin.com') && (linkedin_url = other));
      others.split('\n').find((other) => !other.includes('linkedin.com') && (company = other));
    }

    return {
      url: job.getParam('url'),
      email: job.getParam('email'),
      name: job.getParam('name'),
      address: job.getParam('address'),
      linkedin_url: linkedin_url,
      company: company,
    }
  }

  getOptoutUrl(job) {
    return this.site.optout_url;
  }

}

module.exports = AroundDeal;