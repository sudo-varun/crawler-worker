const { expect, describe, beforeAll, afterAll, test } = require("@jest/globals");
const BaseWorker = require("../../workers/base_worker");
const JobStatuses = require("../../enums/job_statuses");
const { getRandomJobStatus } = require("../fixtures/common_fixtures");
const { mockSqsClient, getSendMessageParams, getUpdateVisibilityTimeoutParams } = require("../fixtures/sqs_fixtures");
const EmailConfirmWorker = require("../../workers/email_confirm_worker");

describe(EmailConfirmWorker.constructor.name, () => {
  const getSqsClient = BaseWorker.getSqsClient;
  const getDbClient = BaseWorker.getDbClient;
  const getSiteManager = BaseWorker.getSiteManager;
  const getEmailClient = EmailConfirmWorker.getEmailClient;
  const getLogger = BaseWorker.getLogger;

  beforeAll(() => {
    BaseWorker.getSqsClient = mockSqsClient;
    BaseWorker.getDbClient = () => {
      return jest.mock("../../models");
    };
    BaseWorker.getSiteManager = () => {
      return jest.mock("../../sites/site_manager");
    };
    EmailConfirmWorker.getEmailClient = jest.fn();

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
    EmailConfirmWorker.getEmailClient = getEmailClient;
    BaseWorker.getLogger = getLogger;
  });

  describe("validateJob", () => {
    test("When the job status is not pending, then invalid = true and result = true", async () => {
      let sut = new EmailConfirmWorker();

      const job = { id: 100, status: getRandomJobStatus([JobStatuses.Pending]) };
      const message = {};
      const expected = { invalid: true, result: true, message: `job status ${job.id} is ${job.status} - not pending` };

      const result = await sut.validateJob(job, message);

      expect.assertions(1);
      expect(result).toEqual(expected);
    });

    test("When everything Okay, then returns invalid = false", async () => {
      let sut = new EmailConfirmWorker();

      const job = { id: 100, status: JobStatuses.Pending };
      const message = {};
      const expected = { invalid: false };

      const result = await sut.validateJob(job, message);

      expect.assertions(1);
      expect(result).toEqual(expected);
    });
  });

  describe("validateSite", () => {
    test("When the site.crawling_paused AND optout_paused, then delay job processing", async () => {
      let sut = new EmailConfirmWorker();
      const changeSpy = jest.spyOn(sut.sqs, "changeMessageVisibility");
      const sendSpy = jest.spyOn(sut.sqs, "sendMessage");
      const crawling_paused = true;
      const optout_paused = true;

      const site = { name: "test", crawling_paused, optout_paused };

      const job = { id: 100, getSite: () => site };
      const message = { ReceiptHandle: "handle" };
      const changeParams = getUpdateVisibilityTimeoutParams(sut, message, 300);
      const expected = {
        invalid: true,
        result: false,
        message: "crawling and optout paused. message delayed by 5 minutes",
      };

      const result = await sut.validateSite(job, message);

      expect.assertions(3);
      expect(result).toEqual(expected);
      expect(changeSpy).toHaveBeenCalledWith(changeParams);
      expect(sendSpy).not.toHaveBeenCalled();
    });

    test("When everything is Okay, then returns invalid = false", async () => {
      let sut = new EmailConfirmWorker();
      const site = { name: "test", crawling_paused: false, optout_paused: false, crawling_enabled: true };

      const job = { id: 100, getSite: () => site };
      const expected = { invalid: false };
      const message = {};

      const result = await sut.validateSite(job, message);

      expect.assertions(1);
      expect(result).toEqual(expected);
    });
  });

  describe("canBeRetried", () => {
    test("When the job.retries exceeds the limit updates status to UpdateFailed", async () => {
      let sut = new EmailConfirmWorker();
      const max_retries = await sut.get_max_retries();

      const job = { id: 100, retries: max_retries, status: JobStatuses.Pending };
      job.save = jest.fn();
      const saveSpy = jest.spyOn(job, "save");

      const result = await sut.canBeRetried(job);

      expect.assertions(4);
      expect(result).toBeFalsy();
      expect(job.status).toEqual(JobStatuses.UpdateFailed);
      expect(job.retries).toEqual(max_retries + 1);
      expect(saveSpy).toHaveBeenCalled();
    });

    test("When the job.retries < max_retries, but verify_link defined and job.retries > 5 then updates status to UpdateFailed", async () => {
      let sut = new EmailConfirmWorker();
      const retries = (await sut.get_max_retries()) - 1;

      const job = { id: 100, retries, verify_link: {}, status: JobStatuses.Pending };
      job.save = jest.fn();
      const saveSpy = jest.spyOn(job, "save");

      const result = await sut.canBeRetried(job);

      expect.assertions(4);
      expect(result).toBeFalsy();
      expect(job.status).toEqual(JobStatuses.UpdateFailed);
      expect(job.retries).toEqual(retries + 1);
      expect(saveSpy).toHaveBeenCalled();
    });

    test("When the job.retries < max_retries, and no verify_link then returns true", async () => {
      let sut = new EmailConfirmWorker();
      const retries = (await sut.get_max_retries()) - 1;

      const job = { id: 100, retries, status: JobStatuses.Pending };
      job.save = jest.fn();
      const saveSpy = jest.spyOn(job, "save");

      const result = await sut.canBeRetried(job);

      expect.assertions(4);
      expect(result).toBeTruthy();
      expect(job.status).toEqual(JobStatuses.Pending);
      expect(job.retries).toEqual(retries + 1);
      expect(saveSpy).toHaveBeenCalled();
    });
  });

  describe("processSuccessfulResult", () => {
    test("When called cleans last_error, set status to UpdateStatus and saves the job", async () => {
      let sut = new EmailConfirmWorker();
      const job = { id: 100, status: JobStatuses.Pending, last_error: "error", email: "test@email.com" };
      const successResult = {};
      job.save = jest.fn();
      const saveSpy = jest.spyOn(job, "save");

      await sut.processSuccessfulResult(successResult, job);

      expect.assertions(3);
      expect(job.last_error).toBeNull();
      expect(job.status).toEqual(JobStatuses.UpdateStatus);
      expect(saveSpy).toHaveBeenCalled();
    });
  });

  describe("processUnsuccessfulResult", () => {
    test("When result.rateControl, then does not update visibility timeout and returns false", async () => {
      let sut = new EmailConfirmWorker();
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

    test("When result.exception, then calls processUnexpectedException", async () => {
      let sut = new EmailConfirmWorker();
      const retries = 1;
      const job = { id: 100, retries, getJobType: () => "Email" };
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

    test("When no result.exception and no result.rateControl", async () => {
      let sut = new EmailConfirmWorker();
      const retries = 1;
      const job = { id: 100, retries, getJobType: () => "Email" };
      const message = { ReceiptHandle: "handle" };
      const failedResults = {};
      job.save = jest.fn();
      const saveSpy = jest.spyOn(job, "save");

      const result = await sut.processUnsuccessfulResult(failedResults, job, message);

      expect.assertions(3);
      expect(job.retries).toEqual(retries);
      expect(result).toBeFalsy();
      expect(saveSpy).not.toHaveBeenCalled();
    });
  });
});
