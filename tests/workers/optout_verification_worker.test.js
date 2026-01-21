const { expect } = require("@jest/globals");
const BaseWorker = require("../../workers/base_worker");
const JobStatuses = require("../../enums/job_statuses");
const { getRandomJobStatus } = require("../fixtures/common_fixtures");
const { mockSqsClient, getSendMessageParams, getUpdateVisibilityTimeoutParams } = require("../fixtures/sqs_fixtures");
const OptoutVerificationWorker = require("../../workers/optout_verification_worker");

describe(OptoutVerificationWorker.constructor.name, () => {
  const getSqsClient = BaseWorker.getSqsClient;
  const getDbClient = BaseWorker.getDbClient;
  const getSiteManager = BaseWorker.getSiteManager;
  const getLogger = BaseWorker.getLogger;

  beforeAll(() => {
    BaseWorker.getSqsClient = mockSqsClient;
    BaseWorker.getDbClient = () => { return jest.mock('../../models'); };
    BaseWorker.getSiteManager = () => { return jest.mock("../../sites/site_manager"); };

    const logger = { debug: () => {}, error: () => {}, warn: () => {} };
    logger.getNewLogger = () => { return logger; };
    BaseWorker.getLogger = () => { return logger };
  });

  afterAll(() => {
    BaseWorker.getSqsClient = getSqsClient;
    BaseWorker.getDbClient = getDbClient;
    BaseWorker.getSiteManager = getSiteManager;
    BaseWorker.getLogger = getLogger;
  });

  describe('validateJob', () => {

    test('When the job status is not pending, then invalid = true and result = true', async () => {
      let sut = new OptoutVerificationWorker();

      const job = { id: 100, status: getRandomJobStatus([JobStatuses.Pending]) };
      const message = {};
      const expected = { invalid: true, result: true, message: `job status ${job.id} is ${job.status} - not pending` };

      const result = await sut.validateJob(job, message);

      expect.assertions(1);
      expect(result).toEqual(expected);
    });

    test('When listing_optout is missing or listing_optout.report_listing is missing, then returns invalid = true and result = true', async () => {
      let sut = new OptoutVerificationWorker();
      const listing_optout = Math.random() > 0.5 ? null : { report_listing: null };

      const job = { id: 100, status: JobStatuses.Pending, listing_optout };
      const message = {};
      const expected = { invalid: true, result: true, message: "optout undone, delete job" };

      const result = await sut.validateJob(job, message);

      expect.assertions(1);
      expect(result).toEqual(expected);
    });

    test('When everything Okay, then returns invalid = false', async () => {
      let sut = new OptoutVerificationWorker();

      const job = { id: 100, status: JobStatuses.Pending, listing_optout: { report_listing: {} } };
      const message = {};
      const expected = { invalid: false };

      const result = await sut.validateJob(job, message);

      expect.assertions(1);
      expect(result).toEqual(expected);
    });
  });

  describe('validateSite', () => {
    test('When called returns invalid = false', async () => {
      let sut = new OptoutVerificationWorker();
      const job = { id: 100 };
      const expected = { invalid: false };
      const message = {};

      const result = await sut.validateSite(job, message);

      expect.assertions(1);
      expect(result).toEqual(expected);
    });
  });

  describe('canBeRetried', () => {

    test('When the job.retries exceeds the limit status to Failed', async () => {
      let sut = new OptoutVerificationWorker();
      const max_retries = await sut.get_max_retries();

      const job = { id: 100, save: jest.fn(), retries: max_retries, status: JobStatuses.Pending, listing_optout: { report_listing: { status: '', save: jest.fn() } } };

      const saveSpy = jest.spyOn(job, 'save');
      const listingSaveSpy = jest.spyOn(job.listing_optout.report_listing, 'save');

      const result = await sut.canBeRetried(job);

      expect.assertions(6);
      expect(result).toBeFalsy();
      expect(job.status).toEqual(JobStatuses.Failed);
      expect(job.listing_optout.report_listing.status).toEqual(JobStatuses.Failed);
      expect(job.retries).toEqual(max_retries + 1);
      expect(saveSpy).toHaveBeenCalled();
      expect(listingSaveSpy).toHaveBeenCalled();
    });

    test('When the job.retries less than limit increases retries and returns true', async () => {
      let sut = new OptoutVerificationWorker();
      const max_retries = await sut.get_max_retries();

      const job = { id: 100, retries: max_retries - 1, status: JobStatuses.Pending };
      job.save = jest.fn();
      const saveSpy = jest.spyOn(job, 'save');
      const result = await sut.canBeRetried(job);

      expect.assertions(4);
      expect(result).toBeTruthy();
      expect(job.status).toEqual(JobStatuses.Pending);
      expect(job.retries).toEqual(max_retries);
      expect(saveSpy).toHaveBeenCalled();
    });
  });

  describe('processSuccessfulResult', () => {

    test('When result.async is true (e.g. for apify asynchronous calls), do nothing', async () => {
      let sut = new OptoutVerificationWorker();
      const job = { id: 100, status: JobStatuses.Pending, last_error: 'error' };
      const successResult = { async: true };

      job.save = jest.fn();
      const saveSpy = jest.spyOn(job, 'save');
      const sqsParams = getSendMessageParams(sut, job, { queue: 'callback' });
      const sendSpy = jest.spyOn(sut.sqs, 'sendMessage');

      await sut.processSuccessfulResult(successResult, job);

      expect.assertions(4);
      expect(job.last_error).toEqual('error');
      expect(job.status).toEqual(JobStatuses.Pending);
      expect(saveSpy).not.toHaveBeenCalled();
      expect(sendSpy).not.toHaveBeenCalled();
    });

    test('When result.status = true, set status to UpdateRemoved, saves the job and sends back to ruby', async () => {
      let sut = new OptoutVerificationWorker();
      const job = { id: 100, status: JobStatuses.Pending, last_error: 'error' };
      const successResult = { status: true };
      job.save = jest.fn();
      const saveSpy = jest.spyOn(job, 'save');
      const sqsParams = getSendMessageParams(sut, job, { queue: 'callback' });
      const sendSpy = jest.spyOn(sut.sqs, 'sendMessage');

      await sut.processSuccessfulResult(successResult, job);

      expect.assertions(4);
      expect(job.last_error).toBeNull();
      expect(job.status).toEqual(JobStatuses.UpdateRemoved);
      expect(saveSpy).toHaveBeenCalled();
      expect(sendSpy).toHaveBeenCalledWith(sqsParams);
    });

    test('When result.status = false, set status to UpdatePresent, saves the job and sends back to ruby', async () => {
      let sut = new OptoutVerificationWorker();
      const job = { id: 100, status: JobStatuses.Pending, last_error: 'error' };
      const successResult = { status: false };
      job.save = jest.fn();
      const saveSpy = jest.spyOn(job, 'save');
      const sqsParams = getSendMessageParams(sut, job, { queue: 'callback' });
      const sendSpy = jest.spyOn(sut.sqs, 'sendMessage');

      await sut.processSuccessfulResult(successResult, job);

      expect.assertions(4);
      expect(job.last_error).toBeNull();
      expect(job.status).toEqual(JobStatuses.UpdatePresent);
      expect(saveSpy).toHaveBeenCalled();
      expect(sendSpy).toHaveBeenCalledWith(sqsParams);
    });
  });

  describe('processUnsuccessfulResult', () => {

    test('When result.rateControl, then does not update visibility timeout and returns false', async () => {
      let sut = new OptoutVerificationWorker();
      const changeSpy = jest.spyOn(sut.sqs, 'changeMessageVisibility');
      const retries = 1;
      const message = { ReceiptHandle: 'handle' };
      const failedResults = { rateControl: true };

      const job = { id: 100, retries, save: jest.fn() };
      const saveSpy = jest.spyOn(job, 'save');

      const result = await sut.processUnsuccessfulResult(failedResults, job, message);

      expect.assertions(4);
      expect(result).toBeFalsy();
      expect(job.retries).toEqual(retries - 1);
      expect(saveSpy).toHaveBeenCalled();
      expect(changeSpy).not.toHaveBeenCalled();
    });

    test('When result.exception, then calls processUnexpectedException', async () => {
      let sut = new OptoutVerificationWorker();
      const retries = 1;
      const job = { id: 100, retries, getJobType: () => 'Verify' };
      const message = { ReceiptHandle: 'handle' };
      const failedResults = { exception: { message: 'error', stack: {} } };
      job.save = jest.fn();
      const saveSpy = jest.spyOn(job, 'save');
      const exceptionSpy = jest.spyOn(sut, 'processUnexpectedException');
      let thrownException;
      const logger = undefined;

      try {
        await sut.processUnsuccessfulResult(failedResults, job, message);
      } catch (e) {
        thrownException = e;
      }

      expect.assertions(4);
      expect(job.retries).toEqual(retries);
      expect(exceptionSpy).toHaveBeenCalledWith(failedResults, job, message, logger);
      expect(saveSpy).toHaveBeenCalled();
      expect(thrownException).toEqual(failedResults.exception);
    });

    test('When no result.exception and no result.rateControl', async () => {
      let sut = new OptoutVerificationWorker();
      const retries = 1;
      const job = { id: 100, retries, getJobType: () => 'Verify' };
      const message = { ReceiptHandle: 'handle' };
      const failedResults = {};
      job.save = jest.fn();
      const saveSpy = jest.spyOn(job, 'save');

      const result = await sut.processUnsuccessfulResult(failedResults, job, message);
      
      expect.assertions(3);
      expect(job.retries).toEqual(retries);
      expect(result).toBeFalsy();
      expect(saveSpy).not.toHaveBeenCalled();
    });
  });

});