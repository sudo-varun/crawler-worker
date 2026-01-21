const Apify = require("./apify");
const ApifyRunner = require("./apifyRunner");
const appConfig = require("../../config/config");

class PatternSearcher extends ApifyRunner {

  constructor(url, correlationId, pattern, logger) {
    super();

    this.url = url;
    this.correlationId = correlationId;
    this.pattern = pattern;
		this.logger = logger;
  }
  
  async search(actorId) {
    const input = {
      pattern: this.pattern,
      url: this.url,
      env: appConfig.name,
      correlationId: this.correlationId
    };

    let context = await Apify.startActor(actorId, input);

    this.logger.info(`Optout search pattern [${this.pattern}] in ${this.url}: started... Status: [${context.status}]`);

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

module.exports = PatternSearcher;