const BaseWorker = require("./base_worker");
const JobStatuses = require("../enums/job_statuses");
const Operations = require("../enums/operations");
const SiteHandlerError = require("../exceptions/siteHandlerError");
const { WorkerTypes } = require("../enums/worker_types");

class CacheRemovalWorker extends BaseWorker {
  constructor() {
    super({ main: 'node_cache_removal_queue' }, WorkerTypes.CacheRemoval, 1);
  }

  async getJob(jobId) {
    return await this.db.cache_removals.findByPk(jobId, {include: [this.db.people_search_sites, this.db.report_listings]});
  }

  // override as it is not a standard site operation
  async processMessage(job, sqsMessage, logger) {
    for (let validation of this.validations) {
      const { result, invalid, message } = await validation.call(this, job, sqsMessage);
      if (invalid) {
        logger.debug(message);
        return result;
      }
    }

    const site = job.getSite();

    // execute the job
    return await this.processJob(job, sqsMessage, site, logger);
  }

  async processJob(job, message, site, logger) {
    switch (job.type) {
      case 'google': {
        const GoogleCacheRemover = require("../lib/cache_remover/google_cache_remover");
        return await GoogleCacheRemover.instance.process(job, logger);
      }
      case 'bing': {
        const BingCacheRemover = require("../lib/cache_remover/bing_cache_remover");
        return await BingCacheRemover.instance.process(job, logger);
      }
      default: {
        throw new SiteHandlerError(site.name, Operations.CacheRemoval, `Unexpected type value [${job.type}] for site ${site.name}`);
      }
    }
  }

  calculateNextAttemptInterval(job) {
    let attempts = job.retries;
    if (!attempts) attempts = 1;
    return 10 * attempts;
  }

  async validateJob(job, message) {
    if (job.status !== JobStatuses.Pending && job.status !== JobStatuses.Verifying) {
      return { invalid: true, result: true, message: `job status ${job.id} is ${job.status} - not pending` };
    }

    if (!job.report_listing) {
      return { invalid: true, result: true, message: "optout undone, delete job" };
    }

    return { invalid: false };
  }
}

module.exports = CacheRemovalWorker;
