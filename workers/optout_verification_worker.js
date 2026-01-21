const BaseWorker = require("./base_worker");
const JobStatuses = require("../enums/job_statuses");
const Operations = require("../enums/operations");
const { WorkerTypes } = require("../enums/worker_types");

const AutomationWithWrappers = [
  'Private Records',
  'Allbiz'
];
class OptoutVerificationWorker extends BaseWorker {
  constructor() {
    super({ main: 'node_verify_queue', callback: 'optout_verification_queue' }, WorkerTypes.Verify, 1);
    this.operation = Operations.Verify;
  }

  async getJob(jobId) {
    return await this.db.optout_verifications.findByPk(jobId, { include: { model: this.db.listing_optouts, include: { model: this.db.report_listings, include: [this.db.people_search_sites] } } });
  }

  async get_max_retries() {
    return 15;
  }

  async validateJob(job, message) {
    if (job.status !== JobStatuses.Pending) {
      return { invalid: true, result: true, message: `job status ${job.id} is ${job.status} - not pending` };
    }

    if (!job.listing_optout || !job.listing_optout.report_listing) {
      return { invalid: true, result: true, message: "optout undone, delete job" };
    }

    return { invalid: false };
  }

  async validateSite(job, message) {
    return { invalid: false };
  }

  async processSuccessfulResult(result, job) {
    if (result.async) {
      return;
    }

    job.status = result.status ? JobStatuses.UpdateRemoved : JobStatuses.UpdatePresent;
    job.last_error = null;
    await job.save()
    await this.sendBackToRuby(job);
  }

  async processUnsuccessfulResult(result, job, message, logger) {
    if (result.rateControl) {
      await this.returnToQueue(job, message);

      return false;
    }

    if (result.exception) {
      await this.processUnexpectedException(result, job, message, logger);
    }

    return false;
  }

  async canBeRetried(job) {
    job.retries = (job.retries || 0) + 1;
    const max_retries = await this.get_max_retries();
    if (job.retries > max_retries) {
      job.status = JobStatuses.Failed;
      await job.save();
      if (job.listing_optout && job.listing_optout.report_listing) {
        job.listing_optout.report_listing.status = JobStatuses.Failed;
        await job.listing_optout.report_listing.save()
      }
      return false;
    }

    await job.save();
    return true;
  }

  calculateNextAttemptInterval(job) {
    let attempts = job.retries;
    if (!attempts) attempts = 1;
    return 10 * attempts;
  }

  addFacadeToJob(job, message) {
    if (AutomationWithWrappers.includes(job.getSite().name)) {
      job.url = job.report_listing.url;
      job.optoutId = job.listing_optout.getParam('id');
    }
    job.listingUrl = job.report_listing.url;

    super.addFacadeToJob(job, message);
  }
}

module.exports = OptoutVerificationWorker;
