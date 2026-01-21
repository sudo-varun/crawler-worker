const BaseWorker = require("./base_worker");
const JobStatuses = require("../enums/job_statuses");
const Operations = require("../enums/operations");
const { WorkerTypes } = require("../enums/worker_types");
const { EmailClientFactory } = require("../services/disposable-email/emailClientFactory");

class OptoutSiteWorker extends BaseWorker {
  constructor() {
    super({ main: "node_optout_queue", callback: "optout_site_queue" }, WorkerTypes.Optout, 2);
    this.operation = Operations.Optout;
  }

  async getJob(jobId) {
    return await this.db.listing_optouts.findByPk(jobId, {
      include: { model: this.db.report_listings, include: [this.db.people_search_sites] },
    });
  }

  async get_max_retries() {
    return 10;
  }

  async validateJob(job, message) {
    if (job.status != JobStatuses.Pending) {
      return { invalid: true, result: true, message: `job status ${job.id} is ${job.status} - not pending` };
    }

    if (!job.report_listing) {
      return { invalid: true, result: true, message: "optout undone, delete job" };
    }

    return { invalid: false };
  }

  async validateSite(job, message) {
    const site = job.getSite();

    if (site.optout_paused) {
      await this.updateVisibilityTimeout(message, 300);

      return { invalid: true, result: false, message: "optout paused. message delayed by 5 minutes" };
    }

    if (!site.crawling_enabled) {
      await this.sendBackToRuby(job);

      return { invalid: true, result: false, message: "crawling disabled. return to ruby" };
    }

    if (site.removal_type == "never") {
      await this.updateFailed(job);

      return { invalid: true, result: false, message: "removal type is never" };
    }

    return { invalid: false };
  }

  async canBeRetried(job) {
    job.retries = (job.retries || 0) + 1;
    const max_retries = await this.get_max_retries();
    if (job.retries > max_retries) {
      await this.updateFailed(job);

      return false;
    }

    await job.save();
    return true;
  }

  async prepareJob(job, message, site, logger) {
    const email_provider = job.getParam("email_provider");

    if (email_provider) {
      const name = job.getParam("name");
      const email = job.getParam("email");
      try {
        if (email) {
          return true;
        }
        let preferred_email = null;
        if (name) {
          preferred_email = await this.generatePreferredEmail(name);
        }
        const services = { apiService: this.apiService, db: this.db };
        let disposableClient = EmailClientFactory.clientForProvider(email_provider, logger, services);
        if (disposableClient) {
          logger.info(">>> creating disposable mailbox " + email_provider);
          const emailContext = { preferred_email, user_id: job.operator_id, optout_params: job.params };
          const email_address = await disposableClient.generateEmail(emailContext);

          logger.info(`>>> disposable mailbox ${email_provider} was created: ${email_address}`);
          if (email_address) {
            const params = JSON.parse(job.params);
            params["email"] = email_address;
            job.params = JSON.stringify(params);
            await job.save();
          }
        }
        return true;
      } catch (e) {
        this.logger.error(e);
        return false;
      }
    }
    return true;
  }

  async generatePreferredEmail(name) {
    name = name
      .toLowerCase()
      .replace(/[^a-z]+/g, "")
      .substring(0, 20);
    const randomPart = Math.floor(10000000 + Math.random() * 90000000).toString();
    name = name + "_" + randomPart;
    return name;
  }

  async processSuccessfulResult(result, job) {
    if (result.async === true) {
      return;
    }

    job.status = JobStatuses.UpdateSent;
    job.last_error = null;
    await job.save();
    this.logger.debug("optout success", job.id);
    await this.sendBackToRuby(job);
  }

  async processUnsuccessfulResult(result, job, message, logger) {
    if (result.rateControl) {
      await this.returnToQueue(job, message);

      return false;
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
    job.status = JobStatuses.Failed;
    await job.save();
    job.report_listing.status = JobStatuses.Failed;
    await job.report_listing.save();
  }

  calculateNextAttemptInterval(job) {
    let attempts = job.retries;
    if (!attempts) attempts = 1;
    if (attempts < 2) return 60;
    if (attempts < 5) return 300;
    return 600;
  }
}

module.exports = OptoutSiteWorker;
