class BrowserOperatorHelper {
  static getHandlerFactory(db) {
    const SiteHandlerFactory = require("../siteHandlerFactory");

    return new SiteHandlerFactory(db);
  }

  static getMetricService(db, handler, operation) {
    const MetricsService = require("../../services/metricsService");
    
    return new MetricsService(db, handler, operation);
  }

  constructor(site, services, logger, operation) {
    this.site = site;
    this.db = services.db;
    this.logger = logger;
    this.operation = operation;
    this.siteHandlerFactory = BrowserOperatorHelper.getHandlerFactory(this.db);
  }

  async init(operator) {
    const result = {};

    operator.handler = await this.siteHandlerFactory.get(this.site, this.logger, this.operation);
    result.success = operator.handler !== null;

    if (!result.success) {
      result.error = `No site handler found for ${this.site.name}`;
    } else {

      operator.metricsService = BrowserOperatorHelper.getMetricService(this.db, operator.handler, this.operation);
    }

    return result;
  }
}

module.exports = BrowserOperatorHelper;