const { expect } = require("@jest/globals");
const ApifyOperator = require("../../../platforms/apify/apifyOperator");
const Operations = require("../../../enums/operations");
const { ApifyWorker } = require("../../../integrations/apify/apifyWorker");
const RateControlError = require("../../../exceptions/rateControlError");

describe('ApifyOperator', () => {
  let site;
  let db;
  let getJob;
  let proxyService;
  let logger;

  beforeEach(() => {
    site = jest.mock('../../../models/people_search_site');
    site.name = 'test';
    db = jest.mock('../../../models');
    proxyService = jest.mock('../../../services/proxy_service');

    logger = { debug: jest.fn(), info: jest.fn(), warn: jest.fn(), error: jest.fn() };
    getJob = jest.fn();
  });

  describe('init', () => {
    test('When there is no config for package, operator.init returns result with error No package with config found', async () => {
      const packageService = { getOperationConfig: async () => { return null; } };
      const services = { db, packageService, proxyService };
      const sut = new ApifyOperator(site, services, logger, Operations.Scrape);
      const job = {};
      const message = {};
      const result = await sut.init(job, message);
      const expected = `Can't run with Apify: No package with config found for ${site.name}`;

      expect.assertions(2);
      expect(result.success).toBeFalsy();
      expect(result.error).toEqual(expected);
    });

    test('When there is no actor defined in the config, operator.init returns result with error No scrape actor found for', async () => {
      const packageService = { getOperationConfig: async () => { return {}; } };
      const services = { db, packageService, proxyService };
      const sut = new ApifyOperator(site, services, logger, Operations.Scrape);
      const job = {};
      const message = {};
      const result = await sut.init(job, message);
      const expected = `Can't run with Apify: No ${Operations.Scrape} actor found for ${site.name}`;

      expect.assertions(2);
      expect(result.success).toBeFalsy();
      expect(result.error).toEqual(expected);
    });

    test('When config is there, operator.init returns result with success = true', async () => {
      const packageService = { getOperationConfig: async () => { return { actorName: 'actor' }; } };
      const apifyWorkerService = { get: (db, logger) => new ApifyWorker(db, logger) };
      const services = { db, packageService, proxyService, apifyWorkerService };
      const sut = new ApifyOperator(site, services, logger, Operations.Scrape);
      const job = {};
      const message = {};
      const result = await sut.init(job, message);

      expect.assertions(2);
      expect(result.success).toBeTruthy();
      expect(result.async).toBeTruthy();
    });
  });

  describe('process', () => {
    test('When RateControlError was thrown, process returns result with rateControl == true', async () => {
      const packageService = { getOperationConfig: async () => { return { actorName: 'actor' }; }, generateInput: async () => { return {}; } };
      const apifyWorkerService = { get: (db, logger) => { return { startActor: async () => { throw new RateControlError({ rateId: 'rateId' }); } } } };
      const services = { db, packageService, proxyService, apifyWorkerService };
      const sut = new ApifyOperator(site, services, logger, Operations.Scrape);
      const job = {};
      const message = {};
      await sut.init(job, message);
      const result = await sut.process(job, message);

      expect.assertions(2);
      expect(result.success).toBeFalsy();
      expect(result.rateControl).toBeTruthy();
    });

    test('When actor was started, process returns result success == true and async == true', async () => {
      const packageService = { getOperationConfig: async () => { return { actorName: 'actor' }; }, generateInput: async () => { return {}; } };
      const apifyWorkerService = { get: (db, logger) => { return { startActor: async () => { return { started: true }; } } } };
      const services = { db, packageService, proxyService, apifyWorkerService };
      const sut = new ApifyOperator(site, services, logger, Operations.Scrape);
      const job = {};
      const message = {};
      await sut.init(job, message);
      const result = await sut.process(job, message);

      expect.assertions(2);
      expect(result.success).toBeTruthy();
      expect(result.async).toBeTruthy();
    });

    test('When actor failed to start, process returns result success == false and async == true', async () => {
      const packageService = { getOperationConfig: async () => { return { actorName: 'actor' }; }, generateInput: async () => { return {}; } };
      const apifyWorkerService = { get: (db, logger) => { return { startActor: async () => { return { started: false }; } } } };
      const services = { db, packageService, proxyService, apifyWorkerService };
      const sut = new ApifyOperator(site, services, logger, Operations.Scrape);
      const job = {};
      const message = {};
      await sut.init(job, message);
      const result = await sut.process(job, message);

      expect.assertions(2);
      expect(result.success).toBeFalsy();
      expect(result.async).toBeTruthy();
    });
  });
});
