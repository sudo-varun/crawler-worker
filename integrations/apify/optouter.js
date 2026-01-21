const Apify = require("./apify");
const ApifyRunner = require("./apifyRunner");
const appConfig = require("../../config/config");

class Optouter extends ApifyRunner {
  #input = null;

  constructor(job, logger, fields = ['resultCode']) {
    super();

    this.logger = logger;
    this.fields = fields;

    this.#input = {
      email: job.getParam('email') || 'something@gmail.com',
      url: job.report_listing.url,
      env: appConfig.name,
      correlationId: job.getCorrelationId ? job.getCorrelationId() : job.id
    };
  }


  get input() {
    return Object.assign({}, this.#input);
  }

  async optout(actorId) {

    let context = await Apify.startActor(actorId, this.input);

    this.logger.info(`Optout: started... Status: [${context.status}]`);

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

module.exports = Optouter;