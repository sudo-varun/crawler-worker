class AbstractOperator {
  constructor(site, services, logger) {
    this.site = site;
    this.services = services;
    this.db = services.db;
    this.getJob = services.getJob;
    this.proxyService = services.proxyService;
    this.utilitiesBuilderService = services.utilitiesBuilderService;
    this.packageService = services.packageService;
    this.logger = logger;
  }

  async init() {
    throw new NotImplementedException(`Method init has to be implemented for ${this.constructor.name}`);
  }

  async process(job, message) {
    throw new NotImplementedException(`Method process to be implemented for ${this.constructor.name}`);
  }

  async getJob(jobId) {
    throw new NotImplementedException(`Method getJob has to be implemented for ${this.constructor.name}`);
  }
}

module.exports = AbstractOperator;