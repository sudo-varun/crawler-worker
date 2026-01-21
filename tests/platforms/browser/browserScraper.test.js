const { expect } = require("@jest/globals");
const BrowserScraper = require("../../../platforms/browser/browserScraper");
const JobStatuses = require("../../../enums/job_statuses");
const BrowserOperatorHelper = require("../../../platforms/browser/browserOperatorHelper");
const RateControlError = require("../../../exceptions/rateControlError");
const { DelayedExecutionError } = require("../../../exceptions/delayedExecutionError");

describe(BrowserScraper.constructor.name, () => {
  const buildSut = async (getJob, handler) => {
    let site = jest.mock('../../../models/people_search_site');
    const services = {};
    services.db = jest.mock('../../../models');
    services.proxyService = jest.mock('../../../services/proxy_service');
    services.getJob = getJob;
    let logger = { debug: jest.fn(), info: jest.fn(), warn: jest.fn(), error: jest.fn() };

    BrowserOperatorHelper.getHandlerFactory = () => { return { get: async () => { return handler } } };
    const metricsService = {succeeded: jest.fn().mockImplementation(() => Promise.resolve()), failed: jest.fn().mockImplementation(() => Promise.resolve())};
    BrowserOperatorHelper.getMetricService = () => { return metricsService; };

    const sut = new BrowserScraper(site, services, logger);
    await sut.init();

    return sut;
  }

  describe('operate', () => {

    test('When everything Okay and has next_url, then returns success and hasNextPageUrl, stays with nodejs', async () => {
      const job = { status: JobStatuses.Pending, next_page_url: 'next_page_url' };
      const getJob = jest.fn().mockReturnValue(job);
      const handler = { scrape: jest.fn().mockImplementation(() => Promise.resolve()) };
      const sut = await buildSut(getJob, handler);

      const scrapeSpy = jest.spyOn(sut.handler, 'scrape');
      const succeededSpy = jest.spyOn(sut.metricsService, 'succeeded');
      const failedSpy = jest.spyOn(sut.metricsService, 'failed');
      const browser = {};

      const result = await sut.operate(job, browser);

      expect.assertions(8);
      expect(result.success).toBeTruthy();
      expect(result.hasNextPageUrl).toBeTruthy();
      expect(result.updateStatus).toBeFalsy();
      expect(result.sendBackToRuby).toBeFalsy();
      expect(result.timeTaken).toBeGreaterThanOrEqual(0);
      expect(scrapeSpy).toHaveBeenCalledWith(job, browser);
      expect(succeededSpy).toHaveBeenCalledWith({ browser });
      expect(failedSpy).not.toHaveBeenCalled();
    });

    test('When everything Okay and has no next_url, then returns success and send it to ruby', async () => {
      const job = { status: JobStatuses.Pending };
      const getJob = jest.fn().mockReturnValue(job);
      const handler = { scrape: jest.fn().mockImplementation(() => Promise.resolve()) };
      const sut = await buildSut(getJob, handler);

      const scrapeSpy = jest.spyOn(sut.handler, 'scrape');
      const succeededSpy = jest.spyOn(sut.metricsService, 'succeeded');
      const failedSpy = jest.spyOn(sut.metricsService, 'failed');
      const browser = {};

      const result = await sut.operate(job, browser);

      expect.assertions(8);
      expect(result.success).toBeTruthy();
      expect(result.hasNextPageUrl).toBeUndefined();
      expect(result.updateStatus).toBeTruthy();
      expect(result.sendBackToRuby).toBeTruthy();
      expect(result.timeTaken).toBeGreaterThanOrEqual(0);
      expect(scrapeSpy).toHaveBeenCalledWith(job, browser);
      expect(succeededSpy).toHaveBeenCalledWith({ browser });
      expect(failedSpy).not.toHaveBeenCalled();
    });

    test('When scrape throws RateControlError, then returns success = false and rateControl = true', async () => {
      const job = { status: JobStatuses.Pending };
      const getJob = jest.fn().mockReturnValue(job);
      const handler = jest.mock('../../../sites/base_site');
      handler.scrape = jest.fn().mockImplementation(async () => { throw new RateControlError({rateId: 0}) });
      
      const sut = await buildSut(getJob, handler);

      const scrapeSpy = jest.spyOn(sut.handler, 'scrape');
      const succeededSpy = jest.spyOn(sut.metricsService, 'succeeded');
      const failedSpy = jest.spyOn(sut.metricsService, 'failed');
      const browser = {};

      const result = await sut.operate(job, browser);

      expect.assertions(6);
      expect(result.success).toBeFalsy();
      expect(result.rateControl).toBeTruthy();
      expect(result.timeTaken).toBeGreaterThanOrEqual(0);
      expect(scrapeSpy).toHaveBeenCalledWith(job, browser);
      expect(succeededSpy).not.toHaveBeenCalled();
      expect(failedSpy).not.toHaveBeenCalled();
    });

    test('When scrape throws DelayedExecutionError, then returns success = false and delayed = true', async () => {
      const job = { status: JobStatuses.Pending };
      const getJob = jest.fn().mockReturnValue(job);
      const handler = jest.mock('../../../sites/base_site');
      handler.scrape = jest.fn().mockImplementation(async () => { 
            throw Math.random() > 0.5 ? new DelayedExecutionError() : 'delay'
          });
      
      const sut = await buildSut(getJob, handler);

      const scrapeSpy = jest.spyOn(sut.handler, 'scrape');
      const succeededSpy = jest.spyOn(sut.metricsService, 'succeeded');
      const failedSpy = jest.spyOn(sut.metricsService, 'failed');
      const browser = {};

      const result = await sut.operate(job, browser);

      expect.assertions(6);
      expect(result.success).toBeFalsy();
      expect(result.delayed).toBeTruthy();
      expect(result.timeTaken).toBeGreaterThanOrEqual(0);
      expect(scrapeSpy).toHaveBeenCalledWith(job, browser);
      expect(succeededSpy).not.toHaveBeenCalled();
      expect(failedSpy).not.toHaveBeenCalled();
    });

    test('When scrape throws unexpected error, then returns success = false and exception = error', async () => {
      const job = { status: JobStatuses.Pending };
      const getJob = jest.fn().mockReturnValue(job);
      const handler = jest.mock('../../../sites/base_site');
      const error = new Error('error');
      handler.scrape = jest.fn().mockImplementation(async () => { throw error });
      
      const sut = await buildSut(getJob, handler);

      const scrapeSpy = jest.spyOn(sut.handler, 'scrape');
      const succeededSpy = jest.spyOn(sut.metricsService, 'succeeded');
      const failedSpy = jest.spyOn(sut.metricsService, 'failed');
      const browser = {};

      const result = await sut.operate(job, browser);

      expect.assertions(6);
      expect(result.success).toBeFalsy();
      expect(result.exception).toEqual(error);
      expect(result.timeTaken).toBeGreaterThanOrEqual(0);
      expect(scrapeSpy).toHaveBeenCalledWith(job, browser);
      expect(succeededSpy).not.toHaveBeenCalled();
      expect(failedSpy).toHaveBeenCalledWith({ browser });
    });

    test('When job has PendingRemove status, then success = true and sendBackToRuby = true', async () => {
      const job = { status: JobStatuses.PendingRemove };
      const getJob = jest.fn().mockReturnValue(job);
      const handler = { scrape: jest.fn().mockImplementation(() => Promise.resolve()) };
      const sut = await buildSut(getJob, handler);

      const scrapeSpy = jest.spyOn(sut.handler, 'scrape');
      const succeededSpy = jest.spyOn(sut.metricsService, 'succeeded');
      const failedSpy = jest.spyOn(sut.metricsService, 'failed');
      const browser = {};

      const result = await sut.operate(job, browser);

      expect.assertions(7);
      expect(result.success).toBeTruthy();
      expect(result.updateStatus).toBeFalsy();
      expect(result.sendBackToRuby).toBeTruthy();
      expect(result.timeTaken).toBeGreaterThanOrEqual(0);
      expect(scrapeSpy).toHaveBeenCalledWith(job, browser);
      expect(succeededSpy).toHaveBeenCalledWith({ browser });
      expect(failedSpy).not.toHaveBeenCalled();
    });

  });
});
