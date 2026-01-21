const BrowserPools = require("../enums/browser_pools");
const { StructuredBaseSite } = require("./structuredBaseSite");

class CorporationWiki extends StructuredBaseSite { 
  preferred_pool(operation) {
    return BrowserPools.Playwright;
  }

  is_browser_required(operation, job = null) {
    return true;
  }

  getOptoutUrl(job) {
    return this.site.optout_url;
  }

  async getOptoutInput(job) {
    return {
      email: job.getParam('email'),
      url: job.getParam('url'),
      name: job.getParam('name'),
      emailConfirmationNeeded: true,
    }
  }

  getEmailConfirmationOptions(optoutJob) {
    return { 
      email: optoutJob.getParam('email'),
      subject: 'Opt-out confirmation instructions',
      link_pattern: '/ls/click',
      success_pattern: 'Opt-out complete|The record has been removed from public view per our opt-out policy',
    }
  } 
}

module.exports = CorporationWiki;