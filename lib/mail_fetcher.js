const NotImplementedException = require("./exception/not_implemented");
const { EmailClientFactory } = require("../services/disposable-email/emailClientFactory");

class MailFetcher {
  constructor(logger, services) {
    this.logger = logger;
    this.services = services;
  }

  async getEmail(job) {
    let email_provider = job.email_provider;
    console.debug(`job.email_provider: ${email_provider}`);
    if (email_provider) {
      let disposableClient = EmailClientFactory.clientForProvider(email_provider, this.logger, this.services);
      if (disposableClient) {
        return await disposableClient.fetchEmail(job);
      }
    }

    throw new NotImplementedException(`Email provider [${email_provider}] is not implemented`);
  }
}

module.exports = MailFetcher;
