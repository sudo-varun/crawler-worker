const { sleep } = require("../../lib/utils");
const Apify = require("./apify");

const DEFAULT_POLLING_INTERVAL_SECONDS = 20;
const DEFAULT_TIMEOUT_SECONDS = 600;

class ApifyRunner {
  constructor(options = { timeOutInSeconds: DEFAULT_TIMEOUT_SECONDS, pollingInterval: DEFAULT_POLLING_INTERVAL_SECONDS }) {
    this.timeOutInSeconds = options?.timeOutInSeconds ? options.timeOutInSeconds : DEFAULT_TIMEOUT_SECONDS;
    this.pollingInterval = options?.pollingInterval ? options.pollingInterval : DEFAULT_POLLING_INTERVAL_SECONDS;
  }

  async run(context) {
    try {
      const timedOut = context.started.setSeconds(context.started.getSeconds() + this.timeOutInSeconds);
		  await sleep(this.pollingInterval*3);

		  while (Date.now() < timedOut && !Apify.isActorStopped(context)) {
        context = await Apify.pollActor(context);
        if (context.error) {
          this.logger.error(context.error.message);
        } else {
          if (Apify.isActorStopped(context)) {
            break;
          }
        }

  			this.logger.info(`Run: polling... Status: [${context.status}]`);
        await sleep(this.pollingInterval);
      }
    
  		this.logger.info(`Run: done. Status: [${context.status}]`);

      return context;
    } catch(e) {
      this.logger.error(`Apify run failed [${e}]`);
    }
  }
}

module.exports = ApifyRunner;