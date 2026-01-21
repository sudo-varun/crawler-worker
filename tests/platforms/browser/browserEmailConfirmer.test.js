const { expect } = require("@jest/globals");
const BrowserEmailConfirmer = require("../../../platforms/browser/browserEmailConfirmer");
const JobStatuses = require("../../../enums/job_statuses");
const BrowserOperatorHelper = require("../../../platforms/browser/browserOperatorHelper");
const RateControlError = require("../../../exceptions/rateControlError");
const Operations = require("../../../enums/operations");
const SiteHandlerError = require("../../../exceptions/siteHandlerError");

describe(BrowserEmailConfirmer.constructor.name, () => {
  let job;
  let browser;
  let page;

  const buildSut = async (handler) => {
    let site = jest.mock('../../../models/people_search_site');
    const services = {};
    services.db = jest.mock('../../../models');
    services.proxyService = jest.mock('../../../services/proxy_service');
    let logger = { debug: jest.fn(), info: jest.fn(), warn: jest.fn(), error: jest.fn() };
    services.getJob = jest.fn().mockReturnValue(job);

    BrowserOperatorHelper.getHandlerFactory = () => { return { get: async () => { return handler } } };
    const metricsService = { succeeded: jest.fn().mockImplementation(() => Promise.resolve()), failed: jest.fn().mockImplementation(() => Promise.resolve()) };
    BrowserOperatorHelper.getMetricService = () => { return metricsService; };

    const sut = new BrowserEmailConfirmer(site, services, logger);
    await sut.init();

    return sut;
  }

  beforeEach(() => {
    job = { status: JobStatuses.Pending };
    page = {};
    browser = { newPage: jest.fn().mockImplementation(() => Promise.resolve(page)) };
  });

  describe('operate', () => {

    test('When email_confirm returns true, then success = true', async () => {
      const handler = { email_confirm: jest.fn().mockImplementation(() => Promise.resolve(true)) };
      const sut = await buildSut(handler);

      const confirmSpy = jest.spyOn(sut.handler, 'email_confirm');
      const succeededSpy = jest.spyOn(sut.metricsService, 'succeeded');
      const failedSpy = jest.spyOn(sut.metricsService, 'failed');
    
      const result = await sut.operate(job, browser);

      expect.assertions(4);
      expect(result.success).toBeTruthy();
      expect(confirmSpy).toHaveBeenCalledWith(job, page);
      expect(succeededSpy).toHaveBeenCalledWith({ browser });
      expect(failedSpy).not.toHaveBeenCalled();
    });

    test('When email_confirm returns false, then success = false', async () => {
      const handler = { email_confirm: jest.fn().mockImplementation(() => Promise.resolve(false)) };
      const sut = await buildSut(handler);

      const confirmSpy = jest.spyOn(sut.handler, 'email_confirm');
      const succeededSpy = jest.spyOn(sut.metricsService, 'succeeded');
      const failedSpy = jest.spyOn(sut.metricsService, 'failed');
    
      const result = await sut.operate(job, browser);

      expect.assertions(4);
      expect(result.success).toBeFalsy();
      expect(confirmSpy).toHaveBeenCalledWith(job, page);
      expect(succeededSpy).not.toHaveBeenCalled();
      expect(failedSpy).not.toHaveBeenCalled();
    });    

    test('When email_confirm throws RateControlError, then returns success = false and rateControl = true', async () => {
      const handler = jest.mock('../../../sites/base_site');
      handler.email_confirm = jest.fn().mockImplementation(async () => { throw new RateControlError({rateId: 0}) });
      
      const sut = await buildSut(handler);

      const confirmSpy = jest.spyOn(sut.handler, 'email_confirm');
      const succeededSpy = jest.spyOn(sut.metricsService, 'succeeded');
      const failedSpy = jest.spyOn(sut.metricsService, 'failed');

      const result = await sut.operate(job, browser);

      expect.assertions(5);
      expect(result.success).toBeFalsy();
      expect(result.rateControl).toBeTruthy();
      expect(confirmSpy).toHaveBeenCalledWith(job, page);
      expect(succeededSpy).not.toHaveBeenCalled();
      expect(failedSpy).not.toHaveBeenCalled();
    });

    test('When email_confirm throws SiteHandlerError and unsolvable then returns success = false and updateFailed = true and unsolvable = true', async () => {
      const handler = jest.mock('../../../sites/base_site');
      const error = new SiteHandlerError('siteName', Operations.Verify, 'message', null, true);
      handler.email_confirm = jest.fn().mockImplementation(async () => { 
        throw error;
      });
      
      const sut = await buildSut(handler);

      const confirmSpy = jest.spyOn(sut.handler, 'email_confirm');
      const succeededSpy = jest.spyOn(sut.metricsService, 'succeeded');
      const failedSpy = jest.spyOn(sut.metricsService, 'failed');
   
      const result = await sut.operate(job, browser);

      expect.assertions(7);
      expect(result.success).toBeFalsy();
      expect(result.updateFailed).toBeTruthy();
      expect(result.unsolvable).toBeTruthy();
      expect(result.exception).toEqual(error);
      expect(confirmSpy).toHaveBeenCalledWith(job, page);
      expect(succeededSpy).not.toHaveBeenCalled();
      expect(failedSpy).toHaveBeenCalledWith({ browser });
    });

    test('When email_confirm throws unexpected or solvable error, then returns success = false and exception', async () => {
      const handler = jest.mock('../../../sites/base_site');
      const error = Math.random() > 0.5 ? new SiteHandlerError('siteName', Operations.Verify, 'message', null, false) : new Error();
      handler.email_confirm = jest.fn().mockImplementation(async () => { 
        throw error;
      });
      
      const sut = await buildSut(handler);

      const confirmSpy = jest.spyOn(sut.handler, 'email_confirm');
      const succeededSpy = jest.spyOn(sut.metricsService, 'succeeded');
      const failedSpy = jest.spyOn(sut.metricsService, 'failed');
   
      const result = await sut.operate(job, browser);

      expect.assertions(7);
      expect(result.success).toBeFalsy();
      expect(result.updateFailed).toBeFalsy();
      expect(result.unsolvable).toBeFalsy();
      expect(result.exception).toEqual(error);
      expect(confirmSpy).toHaveBeenCalledWith(job, page);
      expect(succeededSpy).not.toHaveBeenCalled();
      expect(failedSpy).toHaveBeenCalledWith({ browser });
    });

    test('When browser.newPage throws an exception, then returns exception and newPageFailed', async () => {
      const handler = { email_confirm: jest.fn().mockImplementation(() => Promise.resolve()) };
      const error = new Error();
      browser.newPage = jest.fn().mockImplementation(async () => { 
        throw error;
      });
      
      const sut = await buildSut(handler);

      const confirmSpy = jest.spyOn(sut.handler, 'email_confirm');
      const succeededSpy = jest.spyOn(sut.metricsService, 'succeeded');
      const failedSpy = jest.spyOn(sut.metricsService, 'failed');
      
      const result = await sut.operate(job, browser);

      expect.assertions(5);
      expect(result.success).toBeFalsy();
      expect(result.exception).toEqual(error);
      expect(confirmSpy).not.toHaveBeenCalled();
      expect(succeededSpy).not.toHaveBeenCalled();
      expect(failedSpy).toHaveBeenCalledWith({ browser });
    });    
  });
});