const { expect, beforeAll, afterAll } = require("@jest/globals");
const { getBrowserOperator } = require("../../../platforms/browser/browserOperatorFactory");
const Operations = require("../../../enums/operations");
const BrowserScraper = require("../../../platforms/browser/browserScraper");
const BrowserOptouter = require("../../../platforms/browser/browserOptouter");
const BrowserVerifier = require("../../../platforms/browser/browserVerifier");
const BrowserEmailConfirmer = require("../../../platforms/browser/browserEmailConfirmer");
const BrowserOperatorHelper = require("../../../platforms/browser/browserOperatorHelper");
const { objectIsOfClass } = require("../../fixtures/common_fixtures");

describe('getBrowserOperator', () => {
  let site;
  let db;
  let getJob;
  let proxyService;
  let logger;
  let getHandlerFactory;

  beforeAll(() => {
    getHandlerFactory = BrowserOperatorHelper.getHandlerFactory;
    BrowserOperatorHelper.getHandlerFactory = () => { return jest.mock(("../../../platforms/siteHandlerFactory")) };
  });

  afterAll(() => {
    BrowserOperatorHelper.getHandlerFactory = getHandlerFactory;
  });

  beforeEach(() => {
    site = jest.mock('../../../models/people_search_site');
    db = jest.mock('../../../models');
    proxyService = jest.mock('../../../services/proxy_service');
    logger = { debug: jest.fn(), info: jest.fn(), warn: jest.fn(), error: jest.fn() };
    getJob = jest.fn();
  });

  test('When called with Operations.Scrape returns the BrowserScraper instance', async () => {
    const operator = await getBrowserOperator(Operations.Scrape, site, db, getJob, proxyService, logger);

    expect.assertions(1);
    expect(objectIsOfClass(operator, BrowserScraper)).toBeTruthy();
  });

  test('When called with Operations.Optouter returns the BrowserOptouter instance', async () => {
    const operator = await getBrowserOperator(Operations.Optout, site, db, getJob, proxyService, logger);

    expect.assertions(1);
    expect(objectIsOfClass(operator, BrowserOptouter)).toBeTruthy();
  });

  test('When called with Operations.Verify returns the BrowserVerifier instance', async () => {
    const operator = await getBrowserOperator(Operations.Verify, site, db, getJob, proxyService, logger);

    expect.assertions(1);
    expect(objectIsOfClass(operator, BrowserVerifier)).toBeTruthy();
  });

  test('When called with Operations.Email returns the BrowserEmailConfirmer instance', async () => {
    const operator = await getBrowserOperator(Operations.Email, site, db, getJob, proxyService, logger);

    expect.assertions(1);
    expect(objectIsOfClass(operator, BrowserEmailConfirmer)).toBeTruthy();
  });

  test('When called with invalid operation value returns undefined', async () => {
    const operator = await getBrowserOperator('invalid', site, db, getJob, proxyService, logger);

    expect.assertions(1);
    expect(operator).toBeNull();
  });

});
