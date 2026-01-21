const JobStatuses = require("../enums/job_statuses");

class EmailConfirmationService {
  constructor(db, logger) {
    this.db = db;
    this.logger = logger;
  }

  async get(jobId) {
    return await this.db.email_confirmations.findByPk(jobId, {
      include: [this.db.report_listings, this.db.people_search_sites],
    });
  }

  async schedule(optoutJob, options) {
    const report_listing = optoutJob.report_listing;
    const params = JSON.parse(optoutJob.params);

    options.listingId = report_listing.id;
    options.siteId = report_listing.people_search_site_id;
    options.operatorId = report_listing.operator_id;
    if (params.email_provider) {
      options.email_provider = params.email_provider;
    }

    await this.replaceOldConfirmations(report_listing.id);

    let confirm = await this.#createEmailConfirmation(options);

    await this.scheduleEmailSqsJob(confirm);
  }

  async replaceOldConfirmations(listingId) {
    (
      await this.db.email_confirmations.findAll({
        where: { report_listing_id: listingId },
      })
    ).forEach(async (oldConfirm) => {
      oldConfirm.status = JobStatuses.Replaced;
      await oldConfirm.save();
    });
  }

  async createEmailConfirmation(options) {
    await this.replaceOldConfirmations(options.listingId);

    return await this.#createEmailConfirmation(options);
  }

  async #createEmailConfirmation(options) {
    const confirmation = {
      report_listing_id: options.listingId,
      people_search_site_id: options.siteId,
      email: options.email,
      subject: options.subject,
      link_pattern: options.link_pattern,
      success_pattern: options.success_pattern,
      browser: true,
      status: JobStatuses.Pending,
      operator_id: options.operatorId,
      email_provider: options.email_provider,
    };

    this.logger.debug(`#createEmailConfirmation: ${JSON.stringify(confirmation)}`);

    const created = await this.db.email_confirmations.create(confirmation);

    this.logger.debug(`#createEmailConfirmation: ${JSON.stringify(confirmation)} -> ${JSON.stringify(created)}`);

    return created;
  }

  async scheduleEmailSqsJob(confirm) {
    await confirm.schedule_email_sqs_job();
  }

  async schedulerRubyEmailSqsJob(confirm) {
    await confirm.schedule_ruby_email_sqs_job();
  }
}

module.exports = { EmailConfirmationService };
