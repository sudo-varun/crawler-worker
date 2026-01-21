const BaseWorker = require("./base_worker");
const JobStatuses = require("../enums/job_statuses");
const Operations = require("../enums/operations");
const { WorkerTypes } = require("../enums/worker_types");

class EmailConfirmWorker extends BaseWorker {
  static getEmailClient(email) {
    const { EmailClientFactory } = require("../services/disposable-email/emailClientFactory");

    return EmailClientFactory.clientForAddress(email, this.logger, { apiService: this.apiService, db: this.db });
  }

  constructor() {
    super({ main: "node_email_queue", callback: "email_confirm_queue" }, WorkerTypes.EmailConfirm, 2);
    this.operation = Operations.Email;
  }

  async getJob(jobId) {
    return await this.db.email_confirmations.findByPk(jobId, {
      include: [this.db.report_listings, this.db.people_search_sites],
    });
  }

  async get_max_retries() {
    return 70;
  }

  async validateJob(job, message) {
    if (job.status != JobStatuses.Pending) {
      return { invalid: true, result: true, message: `job status ${job.id} is ${job.status} - not pending` };
    }

    return { invalid: false };
  }

  async validateSite(job, message) {
    const site = job.getSite();

    if (site.crawling_paused && site.optout_paused) {
      await this.updateVisibilityTimeout(message, 300);

      return { invalid: true, result: false, message: "crawling and optout paused. message delayed by 5 minutes" };
    }
    if (!site.crawling_enabled) {
      await this.sendBackToRuby(job);

      return { invalid: true, result: false, message: "crawling disabled. return to ruby" };
    }

    return { invalid: false };
  }

  async processSuccessfulResult(result, job) {
    job.status = JobStatuses.UpdateStatus;
    job.last_error = null;

    await job.save();

    await this.removeDisposableMailbox(job);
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

    if (result.unsolvable) {
      await this.removeDisposableMailbox(job);
    }

    return false;
  }

  async removeDisposableMailbox(job) {
    const disposableClient = EmailConfirmWorker.getEmailClient(job.email);

    if (disposableClient) {
      await disposableClient.deleteMailbox(job.email);
    }
  }

  async canBeRetried(job) {
    job.retries = (job.retries || 0) + 1;
    const max_retries = await this.get_max_retries();
    if (job.retries > max_retries || (job.verify_link && job.retries > 5)) {
      job.status = JobStatuses.UpdateFailed;
      await job.save();
      await this.sendBackToRuby(job);
      return false;
    }

    await job.save();
    return true;
  }

  calculateNextAttemptInterval(job) {
    let attempts = job.retries;
    if (!attempts) attempts = 1;
    if (attempts < 10) return 5 * 60;
    return 600;
  }
}

module.exports = EmailConfirmWorker;
