const BrowserPools = require("../enums/browser_pools");
const {StructuredBaseSite} = require("./structuredBaseSite");

class Homemetry extends StructuredBaseSite {
    preferred_pool(operation) {
        return BrowserPools.Playwright;
    }
    is_browser_required(operation, job) {
        return true
    }

    async getScrapeInput(job) {
        const input = await super.getScrapeInput(job);
        input.names = await job.getDatasheetNames();
        return input;
    }
}

module.exports = Homemetry;
