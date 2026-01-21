const { expect } = require("@jest/globals");
const CrawlSiteWorker = require("../../workers/crawl_site_worker");
const BaseWorker = require("../../workers/base_worker");
const JobStatuses = require("../../enums/job_statuses");
const { getRandomSetElement, getRandomJobStatus } = require("../fixtures/common_fixtures");
const { mockSqsClient, getSendMessageParams, getUpdateVisibilityTimeoutParams } = require("../fixtures/sqs_fixtures");

describe(CrawlSiteWorker.constructor.name, () => {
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

    test('When the job status is unacceptable sends message to ruby', async () => {
      let sut = new CrawlSiteWorker();
      const sendSpy = jest.spyOn(sut.sqs, 'sendMessage');

      const job = { id: 100, status: getRandomSetElement(sut.UnacceptableStatuses) };
      const message = {};
      const expected = { invalid: true, result: true, message: `sent job ${job.id} with status ${job.status} back to ruby crawler` };
      const sqsParams = {
        DelaySeconds: 0,
        MessageBody: job.id.toString(),
        QueueUrl: sut.queueConfig.returnQueueUrl
      }

      const result = await sut.validateJob(job, message);

      expect.assertions(2);
      expect(result).toEqual(expected);
      expect(sendSpy).toHaveBeenCalledWith(sqsParams);;
    });

    test('When the job status is not pending does not send message to ruby', async () => {
      let sut = new CrawlSiteWorker();
      const sendSpy = jest.spyOn(sut.sqs, 'sendMessage');
      const excludedStatuses = Array.from(sut.UnacceptableStatuses);
      excludedStatuses.push(JobStatuses.Pending);

      const job = { id: 100, status: getRandomJobStatus(excludedStatuses) };
      const message = {};
      const expected = { invalid: true, result: true, message: `job status ${job.id} is ${job.status} - not pending` };

      const result = await sut.validateJob(job, message);

      expect.assertions(2);
      expect(result).toEqual(expected);
      expect(sendSpy).not.toHaveBeenCalled();
    });

    test('When the job status pending returns invalid false', async () => {
      let sut = new CrawlSiteWorker();
      const sendSpy = jest.spyOn(sut.sqs, 'sendMessage');

      const job = { id: 100, status: JobStatuses.Pending };
      const message = {};
      const expected = { invalid: false };

      const result = await sut.validateJob(job, message);

      expect.assertions(2);
      expect(result).toEqual(expected);
      expect(sendSpy).not.toHaveBeenCalled();
    });
  });

  describe('validateSite', () => {
    test('When the site.crawling_paused, then sends back to ruby', async () => {
      let sut = new CrawlSiteWorker();
      const sendSpy = jest.spyOn(sut.sqs, 'sendMessage');
      const site = { name: 'test', crawling_paused: true, crawling_enabled: true };

      const job = { id: 100, getSite: () => site };
      const message = {};
      const expected = { invalid: true, result: true, message: `crawling paused or disabled for ${site.name}` };
      const sqsParams = getSendMessageParams(sut, job, { queue: 'callback' });

      const result = await sut.validateSite(job, message);

      expect.assertions(2);
      expect(result).toEqual(expected);
      expect(sendSpy).toHaveBeenCalledWith(sqsParams);;
    });

    test('When the site.crawling_enabled is false, then sends back to ruby', async () => {
      let sut = new CrawlSiteWorker();
      const sendSpy = jest.spyOn(sut.sqs, 'sendMessage');
      const site = { name: 'test', crawling_paused: false, crawling_enabled: false };

      const job = { id: 100, getSite: () => site };
      const message = {};
      const expected = { invalid: true, result: true, message: `crawling paused or disabled for ${site.name}` };
      const sqsParams = getSendMessageParams(sut, job, { queue: 'callback' });

      const result = await sut.validateSite(job, message);

      expect.assertions(2);
      expect(result).toEqual(expected);
      expect(sendSpy).toHaveBeenCalledWith(sqsParams);;
    });

    test('When site.crawling_paused is false and site.crawling_enabled, then returns invalid = false', async () => {
      let sut = new CrawlSiteWorker();
      const sendSpy = jest.spyOn(sut.sqs, 'sendMessage');
      const site = { name: 'test', crawling_paused: false, crawling_enabled: true };

      const job = { id: 100, getSite: () => site };
      const message = {};
      const expected = { invalid: false };

      const result = await sut.validateSite(job, message);

      expect.assertions(2);
      expect(result).toEqual(expected);
      expect(sendSpy).not.toHaveBeenCalled();;
    });
  });

  describe('canBeRetried', () => {

    test('When the job.retries exceeds the limit updates status to UpdateFailed sends message to ruby', async () => {
      let sut = new CrawlSiteWorker();
      const sendSpy = jest.spyOn(sut.sqs, 'sendMessage');
      const max_retries = await sut.get_max_retries();

      const job = { id: 100, retries: max_retries, status: JobStatuses.Pending };
      job.save = jest.fn();
      const saveSpy = jest.spyOn(job, 'save');
      const sqsParams = getSendMessageParams(sut, job, { queue: 'callback' });

      const result = await sut.canBeRetried(job);

      expect.assertions(5);
      expect(result).toBeFalsy();
      expect(job.status).toEqual(JobStatuses.UpdateFailed);
      expect(job.retries).toEqual(max_retries + 1);
      expect(saveSpy).toHaveBeenCalled();
      expect(sendSpy).toHaveBeenCalledWith(sqsParams);;
    });

    test('When the job.retries less than limit increases retries and returns true', async () => {
      let sut = new CrawlSiteWorker();
      const sendSpy = jest.spyOn(sut.sqs, 'sendMessage');
      const max_retries = await sut.get_max_retries();

      const job = { id: 100, retries: max_retries - 1, status: JobStatuses.Pending };
      job.save = jest.fn();
      const saveSpy = jest.spyOn(job, 'save');
      const result = await sut.canBeRetried(job);

      expect.assertions(5);
      expect(result).toBeTruthy();
      expect(job.status).toEqual(JobStatuses.Pending);
      expect(job.retries).toEqual(max_retries);
      expect(saveSpy).toHaveBeenCalled();
      expect(sendSpy).not.toHaveBeenCalled();;
    });
  });

  describe('processSuccessfulResult', () => {

    test('When called cleans last_error and saves the job', async () => {
      let sut = new CrawlSiteWorker();
      const sendSpy = jest.spyOn(sut.sqs, 'sendMessage');
      const job = { id: 100, status: JobStatuses.Pending, last_error: 'error' };
      const successResult = {};
      job.save = jest.fn();
      const saveSpy = jest.spyOn(job, 'save');

      await sut.processSuccessfulResult(successResult, job);

      expect.assertions(5);
      expect(job.last_error).toBeNull();
      expect(job.status).toEqual(JobStatuses.Pending);
      expect(job.time_taken).toBeUndefined();
      expect(saveSpy).toHaveBeenCalled();
      expect(sendSpy).not.toHaveBeenCalled();;
    });

    test('When called with message field set - copy it to last_error and saves the job', async () => {
      let sut = new CrawlSiteWorker();
      const sendSpy = jest.spyOn(sut.sqs, 'sendMessage');
      const job = { id: 100, status: JobStatuses.Pending, last_error: 'error' };
      const successResult = { message: 'message' };
      job.save = jest.fn();
      const saveSpy = jest.spyOn(job, 'save');

      await sut.processSuccessfulResult(successResult, job);

      expect.assertions(5);
      expect(job.last_error).toEqual('message');
      expect(job.status).toEqual(JobStatuses.Pending);
      expect(job.time_taken).toBeUndefined();
      expect(saveSpy).toHaveBeenCalled();
      expect(sendSpy).not.toHaveBeenCalled();;
    });

    test('When result.updateStatus set status to UpdateStatus', async () => {
      let sut = new CrawlSiteWorker();
      const sendSpy = jest.spyOn(sut.sqs, 'sendMessage');
      const job = { id: 100, status: JobStatuses.Pending, last_error: 'error' };
      const successResult = { updateStatus: true };
      job.save = jest.fn();
      const saveSpy = jest.spyOn(job, 'save');

      await sut.processSuccessfulResult(successResult, job);

      expect.assertions(5);
      expect(job.last_error).toBeNull();
      expect(job.status).toEqual(JobStatuses.UpdateStatus);
      expect(job.time_taken).toBeUndefined();
      expect(saveSpy).toHaveBeenCalled();
      expect(sendSpy).not.toHaveBeenCalled();
    });

    test('When result.sendBackToRuby, then sends it back to ruby', async () => {
      let sut = new CrawlSiteWorker();
      const sendSpy = jest.spyOn(sut.sqs, 'sendMessage');
      const job = { id: 100, status: JobStatuses.Pending, last_error: 'error' };
      const successResult = { sendBackToRuby: true };
      job.save = jest.fn();
      const saveSpy = jest.spyOn(job, 'save');
      const sqsParams = getSendMessageParams(sut, job, { queue: 'callback' });
      await sut.processSuccessfulResult(successResult, job);

      expect.assertions(5);
      expect(job.last_error).toBeNull();
      expect(job.status).toEqual(JobStatuses.Pending);
      expect(job.time_taken).toBeUndefined();
      expect(saveSpy).toHaveBeenCalled();
      expect(sendSpy).toHaveBeenCalledWith(sqsParams);
    });

    test('When result.hasNextPageUrl, then sends it to queue', async () => {
      let sut = new CrawlSiteWorker();
      const sendSpy = jest.spyOn(sut.sqs, 'sendMessage');
      const job = { id: 100, status: JobStatuses.Pending, last_error: 'error' };
      const successResult = { hasNextPageUrl: true };
      job.save = jest.fn();
      const saveSpy = jest.spyOn(job, 'save');
      const rubyParams = getSendMessageParams(sut, job, { queue: 'callback' });
      const nodeParams = getSendMessageParams(sut, job, { queue: 'main' });

      await sut.processSuccessfulResult(successResult, job);

      expect.assertions(6);
      expect(job.last_error).toBeNull();
      expect(job.status).toEqual(JobStatuses.Pending);
      expect(job.time_taken).toBeUndefined();
      expect(saveSpy).toHaveBeenCalled();
      expect(sendSpy).toHaveBeenCalledWith(nodeParams);
      expect(sendSpy).not.toHaveBeenCalledWith(rubyParams);
    });

    test('When result.timeTaken is present, then increases job.time_taken', async () => {
      let sut = new CrawlSiteWorker();
      const sendSpy = jest.spyOn(sut.sqs, 'sendMessage');
      const time_taken = Math.floor(Math.random() * 1000);
      const job = { id: 100, status: JobStatuses.Pending, last_error: 'error', time_taken: time_taken };
      const successResult = { timeTaken: Math.floor(Math.random() * 1000) };
      job.save = jest.fn();
      const saveSpy = jest.spyOn(job, 'save');

      await sut.processSuccessfulResult(successResult, job);

      expect.assertions(5);
      expect(job.last_error).toBeNull();
      expect(job.status).toEqual(JobStatuses.Pending);
      expect(job.time_taken).toEqual(time_taken + successResult.timeTaken);
      expect(saveSpy).toHaveBeenCalled();
      expect(sendSpy).not.toHaveBeenCalled();
    });
  });

  describe('processUnsuccessfulResult', () => {

    test('When result.rateControl, then restore retries and do update visibility timeout', async () => {
      let sut = new CrawlSiteWorker();
      const changeSpy = jest.spyOn(sut.sqs, 'changeMessageVisibility');
      const retries = 1;
      const job = { id: 100, retries };
      const message = { ReceiptHandle: 'handle' };
      const failedResults = { rateControl: true };
      job.save = jest.fn();
      const saveSpy = jest.spyOn(job, 'save');

      await sut.processUnsuccessfulResult(failedResults, job, message);

      expect.assertions(3);
      expect(job.retries).toEqual(retries - 1);
      expect(saveSpy).toHaveBeenCalled();
      expect(changeSpy).not.toHaveBeenCalled();
    });

    test('When result.delayed, then restore retries and update visibility timeout to 5 seconds', async () => {
      let sut = new CrawlSiteWorker();
      const changeSpy = jest.spyOn(sut.sqs, 'changeMessageVisibility');
      const retries = 1;
      const time_taken = Math.floor(Math.random() * 1000);
      const job = { id: 100, retries, time_taken };
      const message = { ReceiptHandle: 'handle' };
      const failedResults = { delayed: true, timeTaken: Math.floor(Math.random() * 1000) };
      job.save = jest.fn();
      const saveSpy = jest.spyOn(job, 'save');
      const changeParams = getUpdateVisibilityTimeoutParams(sut, message, 5);

      await sut.processUnsuccessfulResult(failedResults, job, message);

      expect.assertions(4);
      expect(job.retries).toEqual(retries - 1);
      expect(job.time_taken).toEqual(time_taken + failedResults.timeTaken);
      expect(saveSpy).toHaveBeenCalled();
      expect(changeSpy).toHaveBeenCalledWith(changeParams);
    });

    test('When result.exception, then calls processUnexpectedException', async () => {
      let sut = new CrawlSiteWorker();
      const retries = 1;
      const time_taken = Math.floor(Math.random() * 1000);
      const job = { id: 100, retries, time_taken, getJobType: () => 'Crawl' };
      const message = { ReceiptHandle: 'handle' };
      const failedResults = { exception: { message: 'error', stack: {} }, timeTaken: Math.floor(Math.random() * 1000) };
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

      expect.assertions(5);
      expect(job.retries).toEqual(retries);
      expect(job.time_taken).toEqual(time_taken + failedResults.timeTaken);
      expect(exceptionSpy).toHaveBeenCalledWith(failedResults, job, message, logger);
      expect(saveSpy).toHaveBeenCalled();
      expect(thrownException).toEqual(failedResults.exception);
    });
  });
});