const { Platforms } = require("../enums/platforms");
const SiteHandlerError = require("../exceptions/siteHandlerError");
const ServiceProvider = require("../services/serviceProvider");
const { getApifyOperator } = require("./apify/apifyOperatorFactory");
const { getBrowserOperator } = require("./browser/browserOperatorFactory");
const { getCrawleeOperator } = require("./crawlee/crawleeOperatorFactory");

class PlatformOperationFactory {
  platformConstructorMap = new Map([
    [Platforms.OnPremiseBrowser, getBrowserOperator],
    [Platforms.Apify, getApifyOperator],
    [Platforms.OnPremiseCrawlee, getCrawleeOperator],
  ]);

  constructor(services, logger, siteManager) {
    this.logger = logger;
    this.services = services;
    this.db = services.db;
    this.getJob = services.getJob;
    this.packageService = services.packageService;
    this.siteManager = siteManager;
  }

  async get(site, operation, logger) {
    const platform = await this.getPlatform(site, operation);

    if (!this.platformConstructorMap.has(platform)) {
      throw new SiteHandlerError(site.name, operation, `Unexpected platform value [${platform}] for site ${site.name}`);
    }

    const getOperator = this.platformConstructorMap.get(platform);

    const services = {
      db: this.db,
      getJob: this.getJob,
      packageService: ServiceProvider.getPackageService(logger),
      utilitiesBuilderService: ServiceProvider.getUtilitiesBuilderService(site, logger),
      proxyService: ServiceProvider.getProxyService(this.db, logger),
      apiService: ServiceProvider.getApiService(logger),
    };

    const operator = await getOperator(operation, site, services, logger);
    if (!operator) {
      throw new SiteHandlerError(site.name, operation, `Unexpected operation value [${operation}] for platform ${platform}`);
    }

    const result = await operator.init();
    if (result.success === true) {
      result.operator = operator;
    }

    return result;
  }

  async getPlatform(site, operation, requestedPlatform = Platforms.Default) {
    let platform = this.siteManager.getPlatform(site.name);

    if (platform) {
      return platform;
    }

    const config = await this.packageService.getOperationConfig({ name: site.name, operation });

    if (!config?.platforms) {
      return Platforms.OnPremiseBrowser;
    }

    return config.platforms.includes(requestedPlatform) ? requestedPlatform : config.platforms[0];
  }
}

module.exports = PlatformOperationFactory;