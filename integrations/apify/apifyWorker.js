const RateControlError = require("../../exceptions/rateControlError");
const { ApifyableTypes } = require("./apifyableJobs");

const MAX_TOKENS = 100;

class ApifyWorker {
  constructor(db, logger) {
    this.db = db;
    this.logger = logger;
  }

  async startActor(job, actorId, input, options) {
    const result = { started: false };
    const Apify = require("./apify");

    await this.retainToken(options);    

    const context = await Apify.startActor(actorId, input);

    if (!context.error) {
      context.job = job;
      await this.saveApifyRun(context);

      result.started = true;
    }

    result.error = context.error;

    return result;
  }

  async retainToken(options) {
    const RateControlService = require("../../services/rateControlService");

    const rateControl = new RateControlService(this.db, this.logger, 
      options.groupId,
      options.actionId, 
      options.maxTokens ? options.maxTokens: MAX_TOKENS);

    if (!(await rateControl.tryGetToken())) {
      throw new RateControlError(rateControl);
    }

    return rateControl;
  }

  async saveApifyRun(context) {
    const apifyJob = await this.db.apify_jobs.create({
      apifyable_id: context.job.id,
      apifyable_type: ApifyableTypes.get(context.job.getJobType()),
      run_id: context.runId
    });
  }
}

module.exports = { ApifyWorker };
