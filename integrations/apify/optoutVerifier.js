const Apify = require("./apify");
const ApifyRunner = require("./apifyRunner");
const appConfig = require("../../config/config");

class OptoutVerifier extends ApifyRunner {

  constructor(job, logger) {
    super();

    this.job = job;
		this.logger = logger;
  }
  
  async verify(actorId) {
    const input = {
      url: this.job.listing_optout.report_listing.url,
      env: appConfig.name,
      correlationId: this.job.getCorrelationId ? this.job.getCorrelationId() : this.job.id
    };

    let context = await Apify.startActor(actorId, input);

    this.logger.info(`Optout verification: started... Status: [${context.status}]`);

    if (context.error) {
      throw `Apify run failed [${context.error.message}]`;
    }

    await this.run(context);

    if (context.status !== Apify.Statuses.SUCCEEDED) {
      throw `Apify: run failed. Context: [${JSON.stringify(context)}]`;
    }

    const result = await Apify.getKeyValue(context, 'resultCode');

    if (result.error) {
      this.logger.error(result.error);
      throw `Apify: failed to retrieve resultCode. Context: [${JSON.stringify(context)}]`;
    }

    return result.value;
  }
}

module.exports = OptoutVerifier;