const {GoogleSearchSite} = require('./googleSearchSite');
const BrowserPools = require('../enums/browser_pools');

class Contactout extends GoogleSearchSite {
    constructor(site, logger, db, proxyService, emailConfirmationService) {
        super(site, logger, db, proxyService, emailConfirmationService);
    }

    preferred_pool(operation) {
        return BrowserPools.Playwright;
    }

    is_browser_required(operation, job) {
        return true;
    }

    async getScrapeInput(job) {
        const input = await super.getScrapeInput(job);
        input.crawl_id = job.crawl_id;
        input.people_search_site_id = job.people_search_site_id;
        return input;
    }
    async getOptoutInput(job) {
        return {
            label: job.getParam('label'),
            name: job.getParam('name'),
            email: job.getParam('email'),
            url: job.getParam('url'),
            optoutUrl: job.getParam('optout_url') ?? job.report_listing?.people_search_site?.optout_url,
        };
    }
    async getVerifyOptoutInput(job) {
        return {
            personName: job.listing_optout.report_listing.name
        };
    }
    getOptoutUrl(job) {
        return this.site.optout_url;
    }
}

module.exports = Contactout;
