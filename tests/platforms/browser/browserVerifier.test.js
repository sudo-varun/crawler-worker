const { expect } = require("@jest/globals");
const BrowserVerifier = require("../../../platforms/browser/browserVerifier");
const JobStatuses = require("../../../enums/job_statuses");
const BrowserOperatorHelper = require("../../../platforms/browser/browserOperatorHelper");
const RateControlError = require("../../../exceptions/rateControlError");

describe(BrowserVerifier.constructor.name, () => {
  let job;

  const buildSut = async (handler) => {
    let site = jest.mock('../../../models/people_search_site');
    let db = jest.mock('../../../models');
    let proxyService = jest.mock('../../../services/proxy_service');
    let logger = { debug: jest.fn(), info: jest.fn(), warn: jest.fn(), error: jest.fn() };
    const getJob = jest.fn().mockReturnValue(job);

    BrowserOperatorHelper.getHandlerFactory = () => { return { get: async () => { return handler } } };
    const metricsService = { succeeded: jest.fn().mockImplementation(() => Promise.resolve()), failed: jest.fn().mockImplementation(() => Promise.resolve()) };
    BrowserOperatorHelper.getMetricService = () => { return metricsService; };

    const sut = new BrowserVerifier(site, db, getJob, proxyService, logger);
    await sut.init();

    return sut;
  }

  beforeEach(() => {
    job = { status: JobStatuses.Pending };
  });

  describe('operate', () => {

    test('When no exception was thrown, then returns success = true and status', async () => {
      const status = Math.random() > 0.5 ? true : false;
      const handler = { verify_optout: jest.fn().mockImplementation(() => Promise.resolve(status)) };
      const sut = await buildSut(handler);

      const verifySpy = jest.spyOn(sut.handler, 'verify_optout');
      const succeededSpy = jest.spyOn(sut.metricsService, 'succeeded');
      const failedSpy = jest.spyOn(sut.metricsService, 'failed');
      const browser = {};

      const result = await sut.operate(job, browser);

      expect.assertions(5);
      expect(result.success).toBeTruthy();
      expect(result.status).toEqual(status);
      expect(verifySpy).toHaveBeenCalledWith(job, browser);
      expect(succeededSpy).toHaveBeenCalledWith({ browser });
      expect(failedSpy).not.toHaveBeenCalled();
    });

    test('When verify throws RateControlError, then returns success = false and rateControl = true', async () => {
      const handler = jest.mock('../../../sites/base_site');
      handler.verify_optout = jest.fn().mockImplementation(async () => { throw new RateControlError({rateId: 0}) });
      
      const sut = await buildSut(handler);

      const verifySpy = jest.spyOn(sut.handler, 'verify_optout');
      const succeededSpy = jest.spyOn(sut.metricsService, 'succeeded');
      const failedSpy = jest.spyOn(sut.metricsService, 'failed');
      const browser = {};

      const result = await sut.operate(job, browser);

      expect.assertions(5);
      expect(result.success).toBeFalsy();
      expect(result.rateControl).toBeTruthy();
      expect(verifySpy).toHaveBeenCalledWith(job, browser);
      expect(succeededSpy).not.toHaveBeenCalled();
      expect(failedSpy).not.toHaveBeenCalled();
    });

    test('When verify throws unexpected exception, then returns success = false and exception', async () => {
      const handler = jest.mock('../../../sites/base_site');
      const error = new Error();
      handler.verify_optout = jest.fn().mockImplementation(async () => { 
        throw error;
      });
      
      const sut = await buildSut(handler);

      const verifySpy = jest.spyOn(sut.handler, 'verify_optout');
      const succeededSpy = jest.spyOn(sut.metricsService, 'succeeded');
      const failedSpy = jest.spyOn(sut.metricsService, 'failed');
      const browser = {};

      const result = await sut.operate(job, browser);

      expect.assertions(5);
      expect(result.success).toBeFalsy();
      expect(result.exception).toEqual(error);
      expect(verifySpy).toHaveBeenCalledWith(job, browser);
      expect(succeededSpy).not.toHaveBeenCalled();
      expect(failedSpy).toHaveBeenCalledWith({ browser });
    });    
  });
});