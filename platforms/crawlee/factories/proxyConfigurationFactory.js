class ProxyConfigurationFactory {
  constructor(site, proxyService, operation) {
    this.site = site;
    this.proxyService = proxyService;
    this.operation = operation;
  }

  async get(config) {
    const { Actor } = await import("apify");
    const options = { useApifyProxy: config?.useApifyProxy ?? false };

    if (!options.useApifyProxy) {
      const proxyUrls = await this.proxyService.getCrawleeProxies(this.site, this.operation);
      if (proxyUrls.length > 0) {
        options.proxyUrls = proxyUrls;
        options.useApifyProxy = false;
      } else {
        options.countryCode = 'US';
        options.useApifyProxy = true;
        options.groups = ['AUTO'];
      }
    } else {
      options.countryCode = 'US';
      options.groups = [];
      if (config.residential) {
        options.groups.push('RESIDENTIAL');
      }
      if (config.datacenter || options.groups.length === 0) {
        options.groups.push('AUTO');
      }
    }

    return await Actor.createProxyConfiguration(options);
  }
}

module.exports = ProxyConfigurationFactory;