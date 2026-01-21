const BaseWorker = require("./base_worker");
const JobStatuses = require("../enums/job_statuses");
const Operations = require("../enums/operations");
const { WorkerTypes } = require("../enums/worker_types");
class CrawlSiteWorker extends BaseWorker {
  UnacceptableStatuses = new Set([
    JobStatuses.PendingRemove,
    JobStatuses.Done,
    JobStatuses.Replaced,
    JobStatuses.Stopped,
    JobStatuses.Removed,
  ]);

  constructor(main_queue = "node_crawl_queue", callback_queue = "crawl_site_queue", max_simultaneous = 4) {
    super({ main: main_queue, callback: callback_queue }, WorkerTypes.Crawl, max_simultaneous);
    this.operation = Operations.Scrape;
  }

  async getJob(jobId) {
    return await this.db.crawl_queries.findByPk(jobId, { include: [this.db.people_search_sites, this.db.crawl] });
  }

  async get_max_retries() {
    return 5;
  }

  async validateJob(job, message) {
    if (this.UnacceptableStatuses.has(job.status)) {
      await this.sendBackToRuby(job);

      return {
        invalid: true,
        result: true,
        message: `sent job ${job.id} with status ${job.status} back to ruby crawler`,
      };
    }

    if (job.status != JobStatuses.Pending) {
      return { invalid: true, result: true, message: `job status ${job.id} is ${job.status} - not pending` };
    }

    return { invalid: false };
  }

  async validateSite(job, message) {
    let site = job.getSite();

    if (site.crawling_paused || !site.crawling_enabled) {
      await this.sendBackToRuby(job);
      return { invalid: true, result: true, message: `crawling paused or disabled for ${site.name}` };
    }

    return { invalid: false };
  }

  async canBeRetried(job) {
    job.retries = (job.retries || 0) + 1;
    let max_retries = await this.get_max_retries();
    if (job.retries > max_retries) {
      job.status = JobStatuses.UpdateFailed;
      await job.save();
      await this.sendBackToRuby(job);
      return false;
    }

    await job.save();
    return true;
  }

  async processSuccessfulResult(result, job) {
    if (result.updateStatus) {
      job.status = JobStatuses.UpdateStatus;
    }

    job.last_error = result.message ?? null;

    if (result.sendBackToRuby) {
      await this.sendBackToRuby(job);
    }

    if (result.hasNextPageUrl) {
      await this.sendMessage(job.id, 0);
    }

    if (result.timeTaken) {
      job.time_taken += result.timeTaken;
    }

    await job.save();
  }

  async processUnsuccessfulResult(result, job, message, logger) {
    if (result.rateControl) {
      await this.rateControlProcessing(job, message);
    }

    if (result.delayed) {
      job.retries = job.retries - 1;
      if (result.timeTaken) {
        job.time_taken += result.timeTaken;
      }
      await job.save();
      await this.updateVisibilityTimeout(message, 5);
    }

    if (result.updateFailed) {
      job.last_error = result.exception.message.substr(0, 250);

      await this.updateFailed(job);

      return true;
    }

    if (result.exception) {
      await this.processUnexpectedException(result, job, message, logger);
    }
  }

  async updateFailed(job) {
    job.status = JobStatuses.UpdateFailed;
    await job.save();
    await this.sendBackToRuby(job);
  }

  async rateControlProcessing(job, message) {
    this.logger.debug(`RateControl: No free tokens for ${job.id}`);
    await this.returnToQueue(job, message);
  }

  calculateNextAttemptInterval(job) {
    let attempts = job.retries;
    if (!attempts) attempts = 1;
    return attempts * 10;
  }

  maxTimeForJob() {
    return 6 * 60 * 1000;
  }

  addFacadeToJob(job, message) {
    super.addFacadeToJob(job, message);
    job.saveListings = async (db, listings) => {
      await this.db.crawl_listings.saveListings(job, listings);
    };

    return job;
  }
}

module.exports = CrawlSiteWorker;
