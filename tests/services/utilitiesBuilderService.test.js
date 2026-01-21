const { expect } = require("@jest/globals");
const UtilitiesBuilderService = require("../../services/utilitiesBuilderService");
const Operations = require("../../enums/operations");

describe(UtilitiesBuilderService.constructor.name, () => {
  let site;
  let db;
  let proxyService;
  let logger;
  let emailService;
  let packageService;

  beforeEach(() => {
    site = { name: 'test' };
    db = jest.mock('../../models');
    proxyService = jest.mock('../../services/proxy_service');
    logger = { debug: jest.fn(), info: jest.fn(), warn: jest.fn(), error: jest.fn() };
  });

  describe('getSolverSettings', () => {
    test('When no config for the site and operation, returns null', async () => {
      const packageService = { getOperationConfig: async () => { return null; } };
      const sut = new UtilitiesBuilderService(site, logger, { packageService, emailService: {} });
      const result = await sut.getSolverSettings(Operations.Scrape);

      expect.assertions(1);
      expect(result).toBeNull();
    });

    test('When no captchaSolver in config for the site and operation, returns null', async () => {
      const packageService = { getOperationConfig: async () => { return {}; } };
      const sut = new UtilitiesBuilderService(site, logger, { packageService, emailService: {} });
      const result = await sut.getSolverSettings(Operations.Scrape);

      expect.assertions(1);
      expect(result).toBeNull();
    });

    test('When captchaSolver is a string returns all fields set to it', async () => {
      const test = 'test';
      const packageService = { getOperationConfig: async () => { return { captchaSolver: test }; } };
      const sut = new UtilitiesBuilderService(site, logger, { packageService, emailService: {} });
      const result = await sut.getSolverSettings(Operations.Scrape);

      const expected = {};
      sut.CaptchaTypes.forEach(type => {
        expected[type] = test;
      });

      expect.assertions(sut.CaptchaTypes.length);
      for (let type of sut.CaptchaTypes) {
        expect(expected[type]).toEqual(result[type]);
      };
    });

    test('When captchaSolver is an object returns the object', async () => {
      const test = { turnstile: 'turnstile', recaptcha: 'recaptcha' };
      const packageService = { getOperationConfig: async () => { return { captchaSolver: test }; } };
      const sut = new UtilitiesBuilderService(site, logger, { packageService, emailService: {} });
      const result = await sut.getSolverSettings(Operations.Scrape);

      expect.assertions(Object.keys(test) + 1);
      expect(Object.keys(test).length).toEqual(Object.keys(result).length);

      for (let type of Object.keys(test)) {
        expect(test[type]).toEqual(result[type]);
      };
    });

    test('When captchaSolver == "bright-data", returns onlyBrightData == true ', async () => {
      const test = 'bright-data';
      const packageService = { getOperationConfig: async () => { return { captchaSolver: test }; } };
      const sut = new UtilitiesBuilderService(site, logger, { packageService, emailService: {} });
      const result = await sut.getSolverSettings(Operations.Scrape);

      expect.assertions(1);
      expect(result.onlyBrightData).toBeTruthy();
    });

    test('When one field of captchaSolver is not "bright-data", returns onlyBrightData == false ', async () => {
      const test = {turnstile: "bright-data", recaptcha: "test"};
      const packageService = { getOperationConfig: async () => { return { captchaSolver: test }; } };
      const sut = new UtilitiesBuilderService(site, logger, { packageService, emailService: {} });
      const result = await sut.getSolverSettings(Operations.Scrape);

      expect.assertions(1);
      expect(result.onlyBrightData).toBeFalsy();
    });
  });
});