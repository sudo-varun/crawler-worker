const { expect } = require("@jest/globals");
const Operations = require("../../../enums/operations");
const { getCrawleeOperator } = require("../../../platforms/crawlee/crawleeOperatorFactory");
const CrawleeOperator = require("../../../platforms/crawlee/crawleeOperator");
const { objectIsOfClass } = require("../../fixtures/common_fixtures");
const CrawleeVerifier = require("../../../platforms/crawlee/crawleeVerifier");

describe('getCrawleeOperator', () => {
  let site;
  let db;
  let getJob;
  let proxyService;
  let logger;

  beforeEach(() => {
    site = jest.mock('../../../models/people_search_site');
    db = jest.mock('../../../models');
    proxyService = jest.mock('../../../services/proxy_service');
    logger = { debug: jest.fn(), info: jest.fn(), warn: jest.fn(), error: jest.fn() };
    getJob = jest.fn();
  });

  test('When called with Operations.Scrape returns the CrawleeOperator instance with operation = Operations.Scrape', async () => {
    const operator = await getCrawleeOperator(Operations.Scrape, site, db, getJob, proxyService, logger);

    expect.assertions(2);
    expect(objectIsOfClass(operator, CrawleeOperator)).toBeTruthy();
    expect(operator.operation).toEqual(Operations.Scrape);
  });

  test('When called with Operations.Optout returns the CrawleeOperator instance with operation = Operations.Optout', async () => {
    const operator = await getCrawleeOperator(Operations.Optout, site, db, getJob, proxyService, logger);

    expect.assertions(2);
    expect(objectIsOfClass(operator, CrawleeOperator)).toBeTruthy();
    expect(operator.operation).toEqual(Operations.Optout);
  });

  test('When called with Operations.Verify returns the CrawleeVerifier instance', async () => {
    const operator = await getCrawleeOperator(Operations.Verify, site, db, getJob, proxyService, logger);

    expect.assertions(1);
    expect(objectIsOfClass(operator, CrawleeVerifier)).toBeTruthy();
  });

  test('When called with Operations.Email returns the CrawleeOperator instance with operation = Operations.Email', async () => {
    const operator = await getCrawleeOperator(Operations.Email, site, db, getJob, proxyService, logger);

    expect.assertions(2);
    expect(objectIsOfClass(operator, CrawleeOperator)).toBeTruthy();
    expect(operator.operation).toEqual(Operations.Email);
  });
});
