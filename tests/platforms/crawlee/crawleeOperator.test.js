const { expect } = require("@jest/globals");
const CrawleeOperator = require("../../../platforms/crawlee/crawleeOperator");
const { getLogger } = require("../../fixtures/common_fixtures");
const Operations = require("../../../enums/operations");
const CrawleeOperatorHelper = require("../../../platforms/crawlee/crawleeOperatorHelper");

describe(CrawleeOperator.constructor.name, () => {
  describe('constructor', () => {
    test('initiates helper', () => {
      const site = {};
      const services = {
        db: {},
        getJob: () => true,
        proxyService: {},
        utilitiesBuilderService: {},
        packageService: {},
      };
      const logger = getLogger();
      const sut = new CrawleeOperator(site, services, logger, Operations.Scrape);

      expect.assertions(1);
      expect(sut.helper).toBeInstanceOf(CrawleeOperatorHelper);
    });
  });
});
