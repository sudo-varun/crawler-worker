const {GoogleSearchSite} = require('./googleSearchSite');
class DataLead extends GoogleSearchSite {
    constructor(site, logger, db, proxyService, emailConfirmationService) {
        super(site, logger, db, proxyService, emailConfirmationService);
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
    async alreadyProcessed(input, googleResult) {
        this.logger.debug("checking if already processed")
        if(googleResult.url.match(/data-lead\.com/)){
            return await super.alreadyProcessed(input, googleResult);
        }else {
            return true;
        }
    }
}
module.exports = DataLead;
