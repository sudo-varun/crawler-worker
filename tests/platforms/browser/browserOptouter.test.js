const { expect } = require("@jest/globals");
const BrowserOptouter = require("../../../platforms/browser/browserOptouter");
const JobStatuses = require("../../../enums/job_statuses");
const BrowserOperatorHelper = require("../../../platforms/browser/browserOperatorHelper");
const RateControlError = require("../../../exceptions/rateControlError");
const SiteHandlerError = require("../../../exceptions/siteHandlerError");
const Operations = require("../../../enums/operations");

describe(BrowserOptouter.constructor.name, () => {
  let job;

  const buildSut = async (handler) => {
    let site = jest.mock('../../../models/people_search_site');
    let db = jest.mock('../../../models');
    let proxyService = jest.mock('../../../services/proxy_service');
    let logger = { debug: jest.fn(), info: jest.fn(), warn: jest.fn(), error: jest.fn() };
    const getJob = jest.fn().mockReturnValue(job);

    BrowserOperatorHelper.getHandlerFactory = () => { return { get: async () => { return handler } } };
    const metricsService = {succeeded: jest.fn().mockImplementation(() => Promise.resolve()), failed: jest.fn().mockImplementation(() => Promise.resolve())};
    BrowserOperatorHelper.getMetricService = () => { return metricsService; };

    const sut = new BrowserOptouter(site, db, getJob, proxyService, logger);
    await sut.init();

    return sut;
  }

  beforeEach(() => {
    job = { status: JobStatuses.Pending };
  });

  describe('operate', () => {

    test('When optout_success = true, then success = true and updateSent = true', async () => {
      const handler = { optout: jest.fn().mockImplementation(() => Promise.resolve()), optout_success: true };
      const sut = await buildSut(handler);

      const optoutSpy = jest.spyOn(sut.handler, 'optout');
      const succeededSpy = jest.spyOn(sut.metricsService, 'succeeded');
      const failedSpy = jest.spyOn(sut.metricsService, 'failed');
      const browser = {};

      const result = await sut.operate(job, browser);

      expect.assertions(5);
      expect(result.success).toBeTruthy();
      expect(result.updateSent).toBeTruthy();
      expect(optoutSpy).toHaveBeenCalledWith(job, browser);
      expect(succeededSpy).toHaveBeenCalledWith({ browser });
      expect(failedSpy).not.toHaveBeenCalled();
    });

    test('When optout_success is not true, then success = false', async () => {
      const handler = { optout: jest.fn().mockImplementation(() => Promise.resolve()) };
      const sut = await buildSut(handler);

      const optoutSpy = jest.spyOn(sut.handler, 'optout');
      const succeededSpy = jest.spyOn(sut.metricsService, 'succeeded');
      const failedSpy = jest.spyOn(sut.metricsService, 'failed');
      const browser = {};

      const result = await sut.operate(job, browser);

      expect.assertions(4);
      expect(result.success).toBeFalsy();
      expect(optoutSpy).toHaveBeenCalledWith(job, browser);
      expect(succeededSpy).not.toHaveBeenCalled();
      expect(failedSpy).not.toHaveBeenCalled();
    });

    test('When optout throws RateControlError, then returns success = false and rateControl = true', async () => {
      const handler = jest.mock('../../../sites/base_site');
      handler.optout = jest.fn().mockImplementation(async () => { throw new RateControlError({rateId: 0}) });
      
      const sut = await buildSut(handler);

      const optoutSpy = jest.spyOn(sut.handler, 'optout');
      const succeededSpy = jest.spyOn(sut.metricsService, 'succeeded');
      const failedSpy = jest.spyOn(sut.metricsService, 'failed');
      const browser = {};

      const result = await sut.operate(job, browser);

      expect.assertions(5);
      expect(result.success).toBeFalsy();
      expect(result.rateControl).toBeTruthy();
      expect(optoutSpy).toHaveBeenCalledWith(job, browser);
      expect(succeededSpy).not.toHaveBeenCalled();
      expect(failedSpy).not.toHaveBeenCalled();
    });

    test('When optout throws SiteHandlerError and unsolvable then returns success = false and updateFailed = true and unsolvable = true', async () => {
      const handler = jest.mock('../../../sites/base_site');
      const error = new SiteHandlerError('siteName', Operations.Optout, 'message', null, true);
      handler.optout = jest.fn().mockImplementation(async () => { 
        throw error;
      });
      
      const sut = await buildSut(handler);

      const optoutSpy = jest.spyOn(sut.handler, 'optout');
      const succeededSpy = jest.spyOn(sut.metricsService, 'succeeded');
      const failedSpy = jest.spyOn(sut.metricsService, 'failed');
      const browser = {};

      const result = await sut.operate(job, browser);

      expect.assertions(7);
      expect(result.success).toBeFalsy();
      expect(result.updateFailed).toBeTruthy();
      expect(result.unsolvable).toBeTruthy();
      expect(result.exception).toEqual(error);
      expect(optoutSpy).toHaveBeenCalledWith(job, browser);
      expect(succeededSpy).not.toHaveBeenCalled();
      expect(failedSpy).toHaveBeenCalledWith({ browser });
    });

    test('When optout throws unexpected or solvable error, then returns success = false and exception', async () => {
      const handler = jest.mock('../../../sites/base_site');
      const error = Math.random() > 0.5 ? new SiteHandlerError('siteName', Operations.Optout, 'message', null, false) : new Error();
      handler.optout = jest.fn().mockImplementation(async () => { 
        throw error;
      });
      
      const sut = await buildSut(handler);

      const optoutSpy = jest.spyOn(sut.handler, 'optout');
      const succeededSpy = jest.spyOn(sut.metricsService, 'succeeded');
      const failedSpy = jest.spyOn(sut.metricsService, 'failed');
      const browser = {};

      const result = await sut.operate(job, browser);

      expect.assertions(7);
      expect(result.success).toBeFalsy();
      expect(result.updateFailed).toBeUndefined();
      expect(result.unsolvable).toBeUndefined();
      expect(result.exception).toEqual(error);
      expect(optoutSpy).toHaveBeenCalledWith(job, browser);
      expect(succeededSpy).not.toHaveBeenCalled();
      expect(failedSpy).toHaveBeenCalledWith({ browser });
    });

  });
});
