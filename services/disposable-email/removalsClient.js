const Pop3Client = require("./pop3Client");
const EmailService = require("../emailService");
class RemovalsClient {
  constructor(logger, services) {
    this.logger = logger ?? { debug: console.log, error: console.log };
    this.services = services;
  }

  async generateEmail(context) {
    const { preferred_email, user_id, optout_params } = context;
    let params = JSON.parse(optout_params);
    const metadata = await this.services.db.operator_metadata.getOrCreate(user_id);
    if (metadata.removals_email && params["gmail_randomization_not_permitted"] == true) {
      return metadata.removals_email;
    }
    try {
      return metadata.removals_email.replace(/@/i, "+" + preferred_email + "@");
    } catch (error) {
      this.logger.error(error);
      throw error;
    }
  }
}

module.exports = { RemovalsClient };
