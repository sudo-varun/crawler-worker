const { expect } = require("@jest/globals");
const ProxyService = require("../../services/proxy_service");
const ProxyNames = require("../../enums/proxyNames");

describe(ProxyService.constructor.name, () => {
  let logger;

  beforeEach(() => {
    logger = { debug: jest.fn(), info: jest.fn(), warn: jest.fn(), error: jest.fn() };
  });

  describe('get_low_cost_proxy', () => {
    test('When called, returns record with the name "BrightData datacenter"', async () => {
      const findOne = jest.fn();
      const expectedQuery = { where: { name: ProxyNames.BrightDataDatacenter } };
      findOne.mockImplementation(async (query) => { return { name: query.where.name } });
      const proxies = { findOne: async (query) => findOne(query) };
      const db = { proxies };
      const sut = new ProxyService(db, logger);

      const result = await sut.get_low_cost_proxy();
      expect.assertions(2);
      expect(findOne).toHaveBeenCalledWith(expectedQuery);
      expect(result.name).toEqual(expectedQuery.where.name);
    });
  });

  describe('get_curl_proxy', () => {
    test('When called, returns record with the name "BrightData unlocker"', async () => {
      const findOne = jest.fn();
      const expectedQuery = { where: { name: ProxyNames.BrightDataUnlocker } };
      findOne.mockImplementation(async (query) => { return { name: query.where.name } });
      const proxies = { findOne: async (query) => findOne(query) };
      const db = { proxies };
      const sut = new ProxyService(db, logger);

      const result = await sut.get_curl_proxy();
      expect.assertions(2);
      expect(findOne).toHaveBeenCalledWith(expectedQuery);
      expect(result.name).toEqual(expectedQuery.where.name);
    });
  });

  describe('getCrawleeProxies', () => {
    test('when settings are there, returns an array of proxy urls', async () => {
      const settings = { get_proxy_string: jest.fn().mockImplementation(() => { return 'proxy-url'; }) };
      const site = { name: 'site' };
      const operation = 'operation';

      const sut = new ProxyService({}, logger);
      sut.get_settings = jest.fn().mockImplementation(async () => { return settings; });

      const result = await sut.getCrawleeProxies(site, operation);

      expect.assertions(1);
      expect(result).toEqual(['proxy-url']);
    });

    test('when no settings are there, returns a residential proxy url', async () => {
      const site = { name: 'site' };
      const operation = 'operation';
      const proxy = { host: 'residential', port: 'port', username: 'username', password: 'password' };

      const sut = new ProxyService({}, logger);
      sut.get_settings = jest.fn().mockImplementation(async () => { return null; });
      sut.get_proxy = jest.fn().mockImplementation(async () => { return proxy; });
      const getProxySpy = jest.spyOn(sut, 'get_proxy');

      const result = await sut.getCrawleeProxies(site, operation);

      expect.assertions(2);
      expect(getProxySpy).toHaveBeenCalledWith(ProxyNames.BrightDataResidential);
      expect(result).toEqual([`http://${proxy.username}:${proxy.password}@${proxy.host}:${proxy.port}`]);
    });
  });

  describe('getProxyString', () => {
    test('when no credential requested and no port defind, returns just the host', async () => {
      const sut = new ProxyService({}, logger);
      const proxy = { host: 'http://host' };

      const result = await sut.getProxyString(proxy, false);

      expect.assertions(1);
      expect(result).toEqual(proxy.host);
    });

    test('when the host doesn"t contain http prefix, return with http:// added', async () => {
      const sut = new ProxyService({}, logger);
      const proxy = { host: 'host' };

      const result = await sut.getProxyString(proxy, false);

      expect.assertions(1);
      expect(result).toEqual(`http://${proxy.host}`);
    });

    test('when port is defined, returns host:port', async () => {
      const sut = new ProxyService({}, logger);
      const proxy = { host: 'host', port: 'port' };

      const result = await sut.getProxyString(proxy, false);

      expect.assertions(1);
      expect(result).toEqual(`http://${proxy.host}:${proxy.port}`);
    });

    test('when credential requested, but username is not defined, returns url without any credentials', async () => {
      const sut = new ProxyService({}, logger);
      const proxy = { host: 'host', port: 'port' };

      const result = await sut.getProxyString(proxy, true);

      expect.assertions(1);
      expect(result).toEqual(`http://${proxy.host}:${proxy.port}`);
    });

    test('when credential requested, returns username:password@host:port', async () => {
      const sut = new ProxyService({}, logger);
      const proxy = { host: 'host', port: 'port', username: 'username', password: 'password' };

      const result = await sut.getProxyString(proxy, true);

      expect.assertions(1);
      expect(result).toEqual(`http://${proxy.username}:${proxy.password}@${proxy.host}:${proxy.port}`);
    });

    test('when host has http in it then http will be moved to the start', async () => {
      const sut = new ProxyService({}, logger);
      const proxy = { host: 'http://host', port: 'port', username: 'username', password: 'password' };

      const result = await sut.getProxyString(proxy, true);

      expect.assertions(1);
      expect(result).toEqual(`http://${proxy.username}:${proxy.password}@${proxy.host.replace('http://', '')}:${proxy.port}`);
    });

    test('when host has https in it then https will be moved to the start', async () => {
      const sut = new ProxyService({}, logger);
      const proxy = { host: 'https://host', port: 'port', username: 'username', password: 'password' };

      const result = await sut.getProxyString(proxy, true);

      expect.assertions(1);
      expect(result).toEqual(`https://${proxy.username}:${proxy.password}@${proxy.host.replace('https://', '')}:${proxy.port}`);
    });
  });
});