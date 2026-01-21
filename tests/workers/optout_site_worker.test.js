const { expect, describe, beforeAll, afterAll, test } = require("@jest/globals");
const OptoutSiteWorker = require("../../workers/optout_site_worker");
const BaseWorker = require("../../workers/base_worker");
const JobStatuses = require("../../enums/job_statuses");
const { getRandomJobStatus } = require("../fixtures/common_fixtures");
const { mockSqsClient, getSendMessageParams, getUpdateVisibilityTimeoutParams } = require("../fixtures/sqs_fixtures");

describe(OptoutSiteWorker.constructor.name, () => {
  const getSqsClient = BaseWorker.getSqsClient;
  const getDbClient = BaseWorker.getDbClient;
  const getSiteManager = BaseWorker.getSiteManager;
  const getLogger = BaseWorker.getLogger;

  beforeAll(() => {
    BaseWorker.getSqsClient = mockSqsClient;
    BaseWorker.getDbClient = () => {
      return jest.mock("../../models");
    };
    BaseWorker.getSiteManager = () => {
      return jest.mock("../../sites/site_manager");
    };

    const logger = { debug: () => {}, error: () => {}, warn: () => {} };
    logger.getNewLogger = () => {
      return logger;
    };
    BaseWorker.getLogger = () => {
      return logger;
    };
  });

  afterAll(() => {
    BaseWorker.getSqsClient = getSqsClient;
    BaseWorker.getDbClient = getDbClient;
    BaseWorker.getSiteManager = getSiteManager;
    BaseWorker.getLogger = getLogger;
  });

  describe("validateJob", () => {
    test("When the job status is not pending, then invalid = true and result = true", async () => {
      let sut = new OptoutSiteWorker();
      const sendSpy = jest.spyOn(sut.sqs, "sendMessage");

      const job = { id: 100, status: getRandomJobStatus([JobStatuses.Pending]) };
      const message = {};
      const expected = { invalid: true, result: true, message: `job status ${job.id} is ${job.status} - not pending` };

      const result = await sut.validateJob(job, message);

      expect.assertions(2);
      expect(result).toEqual(expected);
      expect(sendSpy).not.toHaveBeenCalled();
    });

    test("When report_listing is missing, then returns invalid = true and result = true", async () => {
      let sut = new OptoutSiteWorker();
      const sendSpy = jest.spyOn(sut.sqs, "sendMessage");

      const job = { id: 100, status: JobStatuses.Pending };
      const message = {};
      const expected = { invalid: true, result: true, message: "optout undone, delete job" };

      const result = await sut.validateJob(job, message);

      expect.assertions(2);
      expect(result).toEqual(expected);
      expect(sendSpy).not.toHaveBeenCalled();
    });

    test("When everything Okay, then returns invalid = false", async () => {
      let sut = new OptoutSiteWorker();
      const sendSpy = jest.spyOn(sut.sqs, "sendMessage");

      const job = { id: 100, status: JobStatuses.Pending, report_listing: {} };
      const message = {};
      const expected = { invalid: false };

      const result = await sut.validateJob(job, message);

      expect.assertions(2);
      expect(result).toEqual(expected);
      expect(sendSpy).not.toHaveBeenCalled();
    });
  });

  describe("validateSite", () => {
    test("When the site.optout_paused, then delay job processing", async () => {
      let sut = new OptoutSiteWorker();
      const changeSpy = jest.spyOn(sut.sqs, "changeMessageVisibility");
      const sendSpy = jest.spyOn(sut.sqs, "sendMessage");
      const crawling_paused = Math.random() > 0.5 ? true : false;
      const optout_paused = true;

      const site = { name: "test", crawling_paused: crawling_paused, optout_paused: optout_paused };

      const job = { id: 100, getSite: () => site };
      const message = { ReceiptHandle: "handle" };
      const changeParams = getUpdateVisibilityTimeoutParams(sut, message, 300);
      const expected = { invalid: true, result: false, message: "optout paused. message delayed by 5 minutes" };

      const result = await sut.validateSite(job, message);

      expect.assertions(3);
      expect(result).toEqual(expected);
      expect(changeSpy).toHaveBeenCalledWith(changeParams);
      expect(sendSpy).not.toHaveBeenCalled();
    });

    test("When the site.crawling_paused do not delay job processing", async () => {
      let sut = new OptoutSiteWorker();
      const changeSpy = jest.spyOn(sut.sqs, "changeMessageVisibility");
      const sendSpy = jest.spyOn(sut.sqs, "sendMessage");
      const crawling_paused = true;
      const optout_paused = false;

      const site = {
        name: "test",
        crawling_paused: crawling_paused,
        optout_paused: optout_paused,
        crawling_enabled: true,
      };

      const job = { id: 100, getSite: () => site };
      const message = { ReceiptHandle: "handle" };
      const changeParams = getUpdateVisibilityTimeoutParams(sut, message, 300);
      const expected = { invalid: false };

      const result = await sut.validateSite(job, message);

      expect.assertions(3);
      expect(result).toEqual(expected);
      expect(changeSpy).not.toHaveBeenCalledWith(changeParams);
      expect(sendSpy).not.toHaveBeenCalled();
    });

    test("When the site.crawling_enabled is false, then sends back to ruby", async () => {
      let sut = new OptoutSiteWorker();
      const changeSpy = jest.spyOn(sut.sqs, "changeMessageVisibility");
      const sendSpy = jest.spyOn(sut.sqs, "sendMessage");
      const site = { name: "test", crawling_paused: false, crawling_enabled: false };

      const job = { id: 100, getSite: () => site };
      const message = {};
      const expected = { invalid: true, result: false, message: "crawling disabled. return to ruby" };
      const sqsParams = getSendMessageParams(sut, job, { queue: "callback" });

      const result = await sut.validateSite(job, message);

      expect.assertions(3);
      expect(result).toEqual(expected);
      expect(changeSpy).not.toHaveBeenCalled();
      expect(sendSpy).toHaveBeenCalledWith(sqsParams);
    });

    test("When everything is Okay, then returns invalid = false", async () => {
      let sut = new OptoutSiteWorker();
      const changeSpy = jest.spyOn(sut.sqs, "changeMessageVisibility");
      const sendSpy = jest.spyOn(sut.sqs, "sendMessage");
      const site = { name: "test", optout_paused: false, crawling_enabled: true };

      const job = { id: 100, getSite: () => site };
      const message = {};
      const expected = { invalid: false };

      const result = await sut.validateSite(job, message);

      expect.assertions(3);
      expect(result).toEqual(expected);
      expect(changeSpy).not.toHaveBeenCalled();
      expect(sendSpy).not.toHaveBeenCalled();
    });

    test("When the site.removal_type is never, then job is failed", async () => {
      let sut = new OptoutSiteWorker();
      const failSpy = jest.spyOn(sut, "updateFailed");

      const report_listing = jest.mock("../../models/report_listing");
      report_listing.save = jest.fn();

      const site = { name: "test", optout_paused: false, crawling_enabled: true, removal_type: "never" };

      const job = { id: 100, getSite: () => site, report_listing };

      job.save = jest.fn();

      const message = {};
      const expected = { invalid: true, result: false, message: "removal type is never" };

      const result = await sut.validateSite(job, message);

      expect.assertions(2);
      expect(result).toEqual(expected);
      expect(failSpy).toHaveBeenCalled();
    });
  });

  describe("canBeRetried", () => {
    test("When the job.retries exceeds the limit updates status to Failed", async () => {
      let sut = new OptoutSiteWorker();
      const max_retries = await sut.get_max_retries();
      const report_listing = jest.mock("../../models/report_listing");
      report_listing.save = jest.fn();

      const job = { id: 100, retries: max_retries, status: JobStatuses.Pending, report_listing };
      job.save = jest.fn();

      const saveSpy = jest.spyOn(job, "save");
      const listingSaveSpy = jest.spyOn(report_listing, "save");

      const result = await sut.canBeRetried(job);

      expect.assertions(6);
      expect(result).toBeFalsy();
      expect(job.status).toEqual(JobStatuses.Failed);
      expect(job.report_listing.status).toEqual(JobStatuses.Failed);
      expect(job.retries).toEqual(max_retries + 1);
      expect(saveSpy).toHaveBeenCalled();
      expect(listingSaveSpy).toHaveBeenCalled();
    });

    test("When the job.retries less than limit increases retries and returns true", async () => {
      let sut = new OptoutSiteWorker();
      const max_retries = await sut.get_max_retries();

      const job = { id: 100, retries: max_retries - 1, status: JobStatuses.Pending };
      job.save = jest.fn();
      const saveSpy = jest.spyOn(job, "save");
      const result = await sut.canBeRetried(job);

      expect.assertions(4);
      expect(result).toBeTruthy();
      expect(job.status).toEqual(JobStatuses.Pending);
      expect(job.retries).toEqual(max_retries);
      expect(saveSpy).toHaveBeenCalled();
    });
  });

  describe("processSuccessfulResult", () => {
    test("When result.async is true (e.g. for apify asynchronous calls), do nothing", async () => {
      let sut = new OptoutSiteWorker();
      const job = { id: 100, status: JobStatuses.Pending, last_error: "error" };
      const successResult = { async: true };

      job.save = jest.fn();
      const saveSpy = jest.spyOn(job, "save");
      const sendSpy = jest.spyOn(sut.sqs, "sendMessage");

      await sut.processSuccessfulResult(successResult, job);

      expect.assertions(4);
      expect(job.last_error).toEqual("error");
      expect(job.status).toEqual(JobStatuses.Pending);
      expect(saveSpy).not.toHaveBeenCalled();
      expect(sendSpy).not.toHaveBeenCalled();
    });

    test("When called cleans last_error, set status to UpdateSent, saves the job and sends back to ruby", async () => {
      let sut = new OptoutSiteWorker();
      const job = { id: 100, status: JobStatuses.Pending, last_error: "error" };
      const successResult = {};
      job.save = jest.fn();
      const saveSpy = jest.spyOn(job, "save");
      const sqsParams = getSendMessageParams(sut, job, { queue: "callback" });
      const sendSpy = jest.spyOn(sut.sqs, "sendMessage");

      await sut.processSuccessfulResult(successResult, job);

      expect.assertions(4);
      expect(job.last_error).toBeNull();
      expect(job.status).toEqual(JobStatuses.UpdateSent);
      expect(saveSpy).toHaveBeenCalled();
      expect(sendSpy).toHaveBeenCalledWith(sqsParams);
    });
  });

  describe("processUnsuccessfulResult", () => {
    test("When result.rateControl, then restore retries and do not update visibility timeout", async () => {
      let sut = new OptoutSiteWorker();
      const changeSpy = jest.spyOn(sut.sqs, "changeMessageVisibility");
      const retries = 1;
      const message = { ReceiptHandle: "handle" };
      const failedResults = { rateControl: true };

      const job = { id: 100, retries, save: jest.fn() };
      const saveSpy = jest.spyOn(job, "save");

      const result = await sut.processUnsuccessfulResult(failedResults, job, message);

      expect.assertions(4);
      expect(result).toBeFalsy();
      expect(job.retries).toEqual(retries - 1);
      expect(saveSpy).toHaveBeenCalled();
      expect(changeSpy).not.toHaveBeenCalled();
    });

    test("When result.updateFailed, then updates status to Failed", async () => {
      let sut = new OptoutSiteWorker();
      const changeSpy = jest.spyOn(sut.sqs, "changeMessageVisibility");
      const retries = 1;
      const job = { id: 100, retries, report_listing: { status: "", save: jest.fn() } };
      const message = { ReceiptHandle: "handle" };
      const failedResults = { updateFailed: true, exception: { message: "error" } };

      job.save = jest.fn();
      const saveSpy = jest.spyOn(job, "save");
      const listingSaveSpy = jest.spyOn(job.report_listing, "save");

      const result = await sut.processUnsuccessfulResult(failedResults, job, message);

      expect.assertions(6);
      expect(result).toBeTruthy();
      expect(job.status).toEqual(JobStatuses.Failed);
      expect(job.report_listing.status).toEqual(JobStatuses.Failed);
      expect(changeSpy).not.toHaveBeenCalled();
      expect(saveSpy).toHaveBeenCalled();
      expect(listingSaveSpy).toHaveBeenCalled();
    });

    test("When result.exception, then calls processUnexpectedException", async () => {
      let sut = new OptoutSiteWorker();
      const retries = 1;
      const job = { id: 100, retries, getJobType: () => "Optout" };
      const message = { ReceiptHandle: "handle" };
      const failedResults = { exception: { message: "error", stack: {} } };
      job.save = jest.fn();
      const saveSpy = jest.spyOn(job, "save");
      const exceptionSpy = jest.spyOn(sut, "processUnexpectedException");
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
  });
});
