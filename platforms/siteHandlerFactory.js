const Operations = require("../enums/operations");
const { Platforms } = require("../enums/platforms");
const { updateVerification } = require("./apify/verificationModeFactory");
class SiteHandlerFactory {
  constructor(db, siteManager, serviceProvider) {
    this.db = db;
    this.siteManager = siteManager ?? require("../sites/site_manager");
    this.serviceProvider = serviceProvider ?? require("../services/serviceProvider");
  }

  async get(site, logger, operation) {
    const handler = this.siteManager.get(site, logger);

    if (handler) {
      return handler;
    }

    const { StructuredBaseSite } = require("../sites/structuredBaseSite");
    const packageService = this.serviceProvider.getPackageService(logger);
    let config = await packageService.getOperationConfig({ name: site.name, operation });

    if (!config && operation !== Operations.Email) {
      return null;
    }

    const { getHooks } = await packageService.getPackage({ name: site.name });
    if (getHooks) {
      config = { ...config, getHooks };
    }

    const services = this.serviceProvider.getServices(site, logger);

    const siteHandler = new StructuredBaseSite(site, logger, services, null, config);

    await this.patchSiteHandler(siteHandler, config, operation);

    return siteHandler;
  }

  async patchSiteHandler(siteHandler, config, operation) {
    if (operation === Operations.Email && config?.platforms?.includes(Platforms.Apify)) {
      updateVerification(config?.verification, siteHandler);
    }
  }
}

module.exports = SiteHandlerFactory;
