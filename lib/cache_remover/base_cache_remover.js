const logger = require("../logger");
const moment = require("moment");
const JobStatuses = require("../../enums/job_statuses");
const Browser = require("./browser");

class BaseCacheRemover {
  RETRIES_EXCEEDED = "retries exceeded";

  constructor() {
    this.db = require("../../models");
    this.logger = logger;
  }

  async init() {
    this.browser = Browser.instance;
    await this.browser.changeLoginType(this.getLoginType());
    await this.browser.init();
    this.page = this.browser.page;
  }

  getLoginType() {
    return "google";
  }

  async process(job, _logger) {
    this.logger = _logger || logger;

    if (job.status === JobStatuses.Pending) {
      return await this.remove(job);
    } else {
      return await this.verify(job);
    }
  }
  get account() {
    return this.browser.account;
  }

  async remove(job) {
    throw "not implemented";
  }

  async verify(job) {
    throw "not implemented";
  }

  async process_login_error(e, job) {
    let message = e.message || e;
    //let's not fail the job let it retry with  another credentials
    // some other issue, let it retry
    this.logger.debug("login error", message);
    job.last_error = message.slice(0, 120);
    await job.save();
    return false;
  }

  async failed(job, lastError) {
    job.status = JobStatuses.Failed;
    if (lastError !== this.RETRIES_EXCEEDED || !job.last_error) {
      job.last_error = lastError;
    }
    await job.save();
    this.logger.debug(lastError);
  }

  async already_submitted(job) {
    job.status = JobStatuses.Done;
    job.last_error = "already submitted";
    await job.save();
    this.logger.debug("already submitted");
    return true;
  }

  async submitted(job, verify_days = 3) {
    job.status = JobStatuses.Submitted;
    job.last_error = null;
    job.submitted_at = new Date();
    job.verify_on = moment().add(verify_days, "days").format("YYYY-MM-DD");
    await job.save();
    this.logger.debug("submit successful");
  }
}

module.exports = BaseCacheRemover;
