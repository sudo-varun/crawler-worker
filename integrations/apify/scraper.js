const Apify = require("./apify");
const ApifyRunner = require("./apifyRunner");
const appConfig = require("../../config/config");

class Scraper extends ApifyRunner {

  constructor(job, db, logger, options = { maxRecords: 100 }) {
    super(options);

		this.job = job;
		this.db = db;
		this.logger = logger;
		this.maxRecords = options?.maxRecords ? options.maxRecords : 100;
  }

  async scrape(actorId) {
    const input = { url: this.job.url, 
      maxRecords: this.maxRecords,
      env: appConfig.name,
      correlationId: this.job.getCorrelationId ? this.job.getCorrelationId() : this.job.id
    };
    let context = await Apify.startActor(actorId, input);

		this.logger.info(`Scraper: started... Status: [${context.status}]`);

    if (context.error) {
      throw `Apify run failed [${context.error.message}]`;
    }

    await this.run(context);

		if (context.status !== Apify.Statuses.SUCCEEDED) {
      throw `Apify: run failed. Context: [${JSON.stringify(context)}]`;
    }
    
		const results = await Apify.getResults(context);

		this.logger.info(`Scraper: retrieved results. Results: [${JSON.stringify(results)}]`);

		if (results.error) {
      throw `Apify: failed to retrieve the results. Context: [${JSON.stringify(context)}]`;
    }

    if (results.listings.length === 0) {
    	this.logger.debug("No listings found for " + input.url);
    } else {
      await this.db.crawl_listings.saveListings(this.job, results.listings);
    }
    
		this.job.num_results = results.listings.length;
    this.job.next_page_url = null;
    await this.job.save();
  }
}

module.exports = Scraper;