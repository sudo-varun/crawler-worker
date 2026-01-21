const { expect } = require("@jest/globals");
const BaseSite = require("../../sites/base_site");
const ProxyNames = require("../../enums/proxyNames");
const Browsers = require("../../enums/browsers");

describe(BaseSite.constructor.name, () => {
  let logger;
  let site;
  let services;

  beforeEach(() => {
    logger = { debug: jest.fn(), info: jest.fn(), warn: jest.fn(), error: jest.fn() };
    site = { name: 'site', id: 'id' };
    const site_proxy_settings = {
      build: (settings) => {
        const result = {};
        for (var key in settings) {
          result[key] = settings[key];
        }

        return result;
      }
    };

    services = {
      db: { site_proxy_settings },
      proxy_service: {},
      emailConfirmationService: {},
      utilitiesBuilderService: {},
      browserPoolService: {},
      packageService: {}
    };
  });

  describe('setup_proxy_preference', () => {
    test('When _proxy_preference is already assinged, just returns it', async () => {
      const sut = new BaseSite(site, logger, services);
      sut._proxy_preference = 'test';

      const result = await sut.setup_proxy_preference();

      expect.assertions(1);
      expect(result).toEqual('test');
    });

    describe('Proxy service returns settings', () => {
      test('when browser is required, returns the settings', async () => {
        const settings = { browser: true };
        services.proxyService = { get_settings: jest.fn() };
        services.proxyService.get_settings.mockImplementation(async () => { return settings; });
        const job = { retries: 5 };
        const operation = 'operation';
        const config = {};

        const sut = new BaseSite(site, logger, services);

        await sut.setup_proxy_preference(job, operation, config);

        expect.assertions(1);
        expect(sut._proxy_preference)
          .toEqual(expect.objectContaining({
            browser: true,
            browser_type: sut.browser_type(operation, job),
          }));
      });

      test('when no browser is not defined and unlocker proxy + is_browser_required == true, set the proxy to Brightdata residential', async () => {
        const settings = { proxy: { name: ProxyNames.BrightDataUnlocker } };
        services.proxyService = { get_settings: jest.fn(), get_proxy: jest.fn() };
        services.proxyService.get_settings.mockImplementation(async () => { return settings; });
        services.proxyService.get_proxy.mockImplementation(async (name) => { return { name, id: name } });
        const getProxySpy = jest.spyOn(services.proxyService, 'get_proxy');

        const job = { retries: 5 };
        const operation = 'operation';
        const config = {};

        const sut = new BaseSite(site, logger, services);
        sut.is_browser_required = jest.fn().mockImplementation(() => {
          return true;
        });

        await sut.setup_proxy_preference(job, operation, config);

        expect.assertions(2);
        expect(getProxySpy).toHaveBeenCalledWith(ProxyNames.BrightDataResidential);
        expect(sut._proxy_preference)
          .toEqual(expect.objectContaining({
            browser: sut.is_browser_required(operation, job),
            browser_type: sut.browser_type(operation, job),
          }));
      });
    });

    test('When building proxy settings with browser requires, returns BrightData residential proxy', async () => {
      services.proxyService = { get_settings: async () => { return null; }, get_proxy: jest.fn() };
      services.proxyService.get_proxy.mockImplementation(async (name) => { return { name, id: name } });
      const getProxySpy = jest.spyOn(services.proxyService, 'get_proxy');
      const sut = new BaseSite(site, logger, services);
      sut.is_browser_required = jest.fn().mockImplementation(() => {
        return true;
      });

      const job = { retries: 5 };
      const operation = 'operation';
      const config = {};

      await sut.setup_proxy_preference(job, operation, config);

      expect.assertions(2);
      expect(getProxySpy).toHaveBeenCalledWith(ProxyNames.BrightDataResidential);
      expect(sut._proxy_preference)
        .toEqual(expect.objectContaining({
          browser: true,
          people_search_site_id: site.id,
          operation: operation,
          min_attempt: job.retries,
          max_attempt: job.retries,
          proxy_id: ProxyNames.BrightDataResidential,
          proxy: { name: ProxyNames.BrightDataResidential, id: ProxyNames.BrightDataResidential },
          browser_type: sut.browser_type(operation, job),
        }));
    });

    test('When config has browser field set, applies it to the config', async () => {
      services.proxyService = { get_settings: async () => { return null; }, get_proxy: jest.fn() };
      services.proxyService.get_proxy.mockImplementation(async (name) => { return { name, id: name } });
      const sut = new BaseSite(site, logger, services);
      sut.is_browser_required = jest.fn().mockImplementation(() => {
        return true;
      });

      const job = { retries: 5 };
      const operation = 'operation';
      const config = { browser: Browsers.Chromium };

      await sut.setup_proxy_preference(job, operation, config);

      expect.assertions(2);
      expect(sut.browser_type(operation, job)).not.toEqual(config.browser);
      expect(sut._proxy_preference)
        .toEqual(expect.objectContaining({
          browser_type: config.browser,
        }));
    });

    test('When no browser required and allow_datacenter_proxy and job retries == 1 || == 3, returns low cost proxy settings', async () => {
      services.proxyService = { get_settings: async () => { return null; }, get_low_cost_proxy: jest.fn() };
      services.proxyService.get_low_cost_proxy
        .mockImplementation(async () => { return { name: ProxyNames.BrightDataDatacenter, id: ProxyNames.BrightDataDatacenter } });

      const getProxySpy = jest.spyOn(services.proxyService, 'get_low_cost_proxy');
      const sut = new BaseSite(site, logger, services);
      sut.is_browser_required = jest.fn().mockImplementation(() => {
        return false;
      });
      sut.allow_datacenter_proxy = jest.fn().mockImplementation(() => {
        return true;
      });

      const job = { retries: 1 };
      const operation = 'operation';
      const config = {};

      await sut.setup_proxy_preference(job, operation, config);

      expect.assertions(2);
      expect(getProxySpy).toHaveBeenCalledTimes(1);
      expect(sut._proxy_preference)
        .toEqual(expect.objectContaining({
          browser: false,
          people_search_site_id: site.id,
          operation: operation,
          min_attempt: job.retries,
          max_attempt: job.retries,
          proxy_id: ProxyNames.BrightDataDatacenter,
          proxy: { name: ProxyNames.BrightDataDatacenter, id: ProxyNames.BrightDataDatacenter },
          browser_type: sut.browser_type(operation, job),
        }));
    });

    test('When no browser required and allow_datacenter_proxy and job retries != 1 || != 3, returns unlocker proxy settings', async () => {
      services.proxyService = { get_settings: async () => { return null; }, get_curl_proxy: jest.fn() };
      services.proxyService.get_curl_proxy
        .mockImplementation(async () => { return { name: ProxyNames.BrightDataUnlocker, id: ProxyNames.BrightDataUnlocker } });

      const getProxySpy = jest.spyOn(services.proxyService, 'get_curl_proxy');
      const sut = new BaseSite(site, logger, services);
      sut.is_browser_required = jest.fn().mockImplementation(() => {
        return false;
      });
      sut.allow_datacenter_proxy = jest.fn().mockImplementation(() => {
        return true;
      });

      const job = { retries: 5 };
      const operation = 'operation';
      const config = {};

      await sut.setup_proxy_preference(job, operation, config);

      expect.assertions(2);
      expect(getProxySpy).toHaveBeenCalledTimes(1);
      expect(sut._proxy_preference)
        .toEqual(expect.objectContaining({
          browser: false,
          people_search_site_id: site.id,
          operation: operation,
          min_attempt: job.retries,
          max_attempt: job.retries,
          proxy_id: ProxyNames.BrightDataUnlocker,
          proxy: { name: ProxyNames.BrightDataUnlocker, id: ProxyNames.BrightDataUnlocker },
          browser_type: sut.browser_type(operation, job),
        }));
    });
  });
});