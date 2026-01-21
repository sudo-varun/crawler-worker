const { expect } = require("@jest/globals");
const Operations = require("../../../enums/operations");
const { getApifyOperator } = require("../../../platforms/apify/apifyOperatorFactory");
const ApifyOperator = require("../../../platforms/apify/apifyOperator");
const { objectIsOfClass } = require("../../fixtures/common_fixtures");

describe('getApifyOperator', () => {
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

  test('When called with Operations.Scrape returns the ApifyOperator instance with operation = Operations.Scrape', async () => {
    const operator = await getApifyOperator(Operations.Scrape, site, db, getJob, proxyService, logger);

    expect.assertions(2);
    expect(objectIsOfClass(operator, ApifyOperator)).toBeTruthy();
    expect(operator.operation).toEqual(Operations.Scrape);
  });

  test('When called with Operations.Optout returns the ApifyOperator instance with operation = Operations.Optout', async () => {
    const operator = await getApifyOperator(Operations.Optout, site, db, getJob, proxyService, logger);

    expect.assertions(2);
    expect(objectIsOfClass(operator, ApifyOperator)).toBeTruthy();
    expect(operator.operation).toEqual(Operations.Optout);
  });

  test('When called with Operations.Verify returns the ApifyOperator instance with operation = Operations.Verify', async () => {
    const operator = await getApifyOperator(Operations.Verify, site, db, getJob, proxyService, logger);

    expect.assertions(2);
    expect(objectIsOfClass(operator, ApifyOperator)).toBeTruthy();
    expect(operator.operation).toEqual(Operations.Verify);
  });

  test('When called with Operations.Email returns the ApifyOperator instance with operation = Operations.Email', async () => {
    const operator = await getApifyOperator(Operations.Email, site, db, getJob, proxyService, logger);

    expect.assertions(2);
    expect(objectIsOfClass(operator, ApifyOperator)).toBeTruthy();
    expect(operator.operation).toEqual(Operations.Email);
  });
});
