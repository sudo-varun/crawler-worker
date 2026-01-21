const { PuppeteerCrawler, PlaywrightCrawler, RequestQueue } = require("crawlee");
const BrowserPools = require("../../enums/browser_pools");
const { StatusCodes } = require("http-status-codes");
const crypto = require('crypto');

class CrawleeOperatorHelper {
  REQUEST_TIMEOUT = 900;
  MAX_RETRIES = 3;

  DefaultConfig = {
    headless: true,
    pool: 'playwright',
    browser: 'firefox',
    fingerprint: {
      os: ['macos'],
      devices: ['desktop'],
    },
    proxy: {
      useApifyProxy: true,
      country: 'US',
      datacenter: true,
      residential: false,
    }
  };

  DefaultBlockingCodes = [StatusCodes.UNAUTHORIZED, StatusCodes.FORBIDDEN, StatusCodes.TOO_MANY_REQUESTS];

  constructor(site, services, logger, operation) {
    this.site = site;
    this.db = services.db;
    this.proxyService = services.proxyService;
    this.utilitiesBuilderService = services.utilitiesBuilderService;
    this.packageService = services.packageService;
    this.logger = logger;
    this.operation = operation;
    this.services = services;
  }

  async init(operator, logger, utilities) {
    const result = { success: false };
    const operationConfig = await this.packageService.getOperationConfig({ name: this.site.name, operation: this.operation });

    if (!operationConfig) {
      result.error = `Can't run with Crawlee: No package with config found for ${this.site.name}`;
      return result;
    }

    this.config = this.DefaultConfig;
    if (operationConfig.crawlee) {
      for (const [key, value] of Object.entries(operationConfig.crawlee)) {
        this.config[key] = value;
      }
    }

    this.logger = logger;
    this.settings = await this.#buildSettings(this.config);
    this.utilities = utilities;
    operator.config = operationConfig;

    result.success = true;

    return result;
  }

  async process(job, message, url, input) {
    const RequestHandlerFactory = require("./factories/requestHandlerFactory");
    const requestHandlerFactory = new RequestHandlerFactory(this.config, this.site, this.services, this.logger, this.utilities);

    this.settings.requestHandler = await requestHandlerFactory.get(this.operation, input);

    const crawler = this.config.pool === BrowserPools.Puppeteer ? new PuppeteerCrawler(this.settings) : new PlaywrightCrawler(this.settings);

    const result = await crawler.run([url]);
    crawler.requestQueue?.drop();

    return result;
  }

  async #buildSettings(config) {
    const ProxyConfigurationFactory = require("./factories/proxyConfigurationFactory");
    const proxyConfigFactory = new ProxyConfigurationFactory(this.site, this.proxyService, this.operation);

    const BrowserPoolOptionsFactory = require("./factories/browserPoolOptionsFactory");
    const browserPoolOptionsFactory = new BrowserPoolOptionsFactory(config);

    const LaunchContextFactory = require("./factories/launchContextFactory");
    const launchContextFactory = new LaunchContextFactory(config);

    const settings = {
      useSessionPool: true,
      sessionPoolOptions: { maxPoolSize: 100, blockedStatusCodes: this.config?.blockingCodes ?? this.DefaultBlockingCodes },
      requestHandlerTimeoutSecs: this.config?.requestTimeout ?? this.REQUEST_TIMEOUT,
      maxRequestRetries: this.config?.maxRetries ?? this.MAX_RETRIES,
      proxyConfiguration: await proxyConfigFactory.get(config.proxy),
      browserPoolOptions: browserPoolOptionsFactory.get(),
      launchContext: launchContextFactory.get(),
      requestQueue: await RequestQueue.open(crypto.randomUUID())
    };

    const { getHooks } = await this.packageService.getPackage({ name: this.site.name });
    if (getHooks) {
      settings.preNavigationHooks = getHooks(this.operation, this.logger);
    }

    return settings;
  }
}

module.exports = CrawleeOperatorHelper;