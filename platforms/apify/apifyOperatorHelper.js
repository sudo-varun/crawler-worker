const RateControlError = require("../../exceptions/rateControlError");
class ApifyOperatorHelper {
  constructor(site, services, logger, operation) {
    this.site = site;
    this.db = services.db;
    this.logger = logger;
    this.operation = operation;
    this.packageService = services.packageService;
    this.appConfig = require("../../config/config");
    this.apifyWorkerService = services.apifyWorkerService;
  }

  async init(operator) {
    const result = { success: false };
    this.config = await this.packageService.getOperationConfig({ name: this.site.name, operation: this.operation });

    if (!this.config) {
      result.error = `Can't run with Apify: No package with config found for ${this.site.name}`;
      return result;
    }

    if (!this.config.actorName) {
      result.error = `Can't run with Apify: No ${this.operation} actor found for ${this.site.name}`;
      return result;
    }

    this.apifyWorker = this.apifyWorkerService.get(this.db, this.logger);
    result.success = true;
    result.async = true;

    return result;
  }

  async process(job, message) {
    try {
      const input = await this.packageService.generateInput(this.site, job, this.operation);
      input.env = this.appConfig.name;

      const result = await this.apifyWorker.startActor(job,
        this.config.actorName,
        input,
        { groupId: this.site.name, actionId: this.operation });

      return (result.started) ? { success: true, async: true } : { success: false, error: result.error, async: true };

    } catch (e) {
      if (e instanceof RateControlError) {
        return { success: false, rateControl: true };
      }
    }
  }
}

module.exports = ApifyOperatorHelper;