const { EmailConfirmationService } = require("./emailConfirmationService");
const MemcachedService = require("./memcachedService");

class ServiceProvider {
  static getProxyService = (db, logger) => {
    const ProxyService = require("../services/proxy_service");
    return new ProxyService(db, logger);
  };

  static getDatabase = () => {
    return require("../models");
  };

  static getEmailConfirmationService = (db, logger) => {
    return new EmailConfirmationService(db, logger);
  };

  static getEmailService = (logger, options) => {
    const EmailService = require("../services/emailService");

    return new EmailService(logger, {
      path: process.env.PATH_SCREENSHOT ?? "/tmp/screenshots",
    });
  };

  static getBrowserPoolService = () => {
    return require("../lib/browserPoolService");
  };

  static getUtilitiesBuilderService = (site, logger) => {
    const UtilitiesBuilderService = require("../services/utilitiesBuilderService");
    const db = this.getDatabase();
    const services = {
      emailService: this.getEmailService(logger),
      packageService: this.getPackageService(logger),
      memcachedService: this.getMemcachedService(),
      captchaMetricsService: this.getCaptchaMetricsService(),
      db,
    };

    return new UtilitiesBuilderService(site, logger, services, {
      screenshots: process.env.SCREENSHOTS_ALLOWED === "true",
    });
  };

  static getPackageService = (logger) => {
    const PackageService = require("./package-services/packageService");

    const options = { logger, rootPath: process.env.NPM_PACKAGES_PATH };

    return new PackageService(options);
  };

  static getMemcachedService = () => {
    return MemcachedService.instance;
  };

  static getApiService = (logger) => {
    const { ApiService } = require("./apiService");

    return new ApiService(logger);
  };

  static getServices = (site, logger) => {
    const db = this.getDatabase();
    return {
      db,
      proxyService: this.getProxyService(db, logger),
      emailConfirmationService: this.getEmailConfirmationService(db, logger),
      utilitiesBuilderService: this.getUtilitiesBuilderService(site, logger),
      browserPoolService: this.getBrowserPoolService(),
      packageService: this.getPackageService(logger),
      apiService: this.getApiService(logger),
    };
  };

  static getCaptchaMetricsService() {
    const db = this.getDatabase();
    const CaptchaMetricsService = require("./captchaMetricsService");

    return new CaptchaMetricsService(db);
  }
}

module.exports = ServiceProvider;
