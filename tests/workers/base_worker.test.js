const { expect } = require("@jest/globals");
const BaseWorker = require("../../workers/base_worker");
const { mockSqsClient } = require("../fixtures/sqs_fixtures");
const { getLogger } = require("../fixtures/common_fixtures");

describe(BaseWorker.constructor.name, () => {
  const getSqsClient = BaseWorker.getSqsClient;
  const getDbClient = BaseWorker.getDbClient;
  const getSiteManager = BaseWorker.getSiteManager;
  const defaultConfig = { queue_base_url: 'queue.base.url', main_queue: 'main.queue', callback_queue: 'callback.queue', aws_account_id: 'aws.account.id' };

  beforeAll(() => {
    BaseWorker.getSqsClient = mockSqsClient;
    BaseWorker.getDbClient = () => { return jest.mock('../../models'); };
    BaseWorker.getSiteManager = () => { return jest.mock("../../sites/site_manager"); };
  });

  afterAll(() => {
    BaseWorker.getSqsClient = getSqsClient;
    BaseWorker.getDbClient = getDbClient;
    BaseWorker.getSiteManager = getSiteManager;
  });

  buildSut = async (queues = { main: 'main_queue', callback: 'callback_queue' }, config = defaultConfig) => {
    BaseWorker.getConfig = () => { return config; };

    return new BaseWorker(queues, 'type');
  }

  describe('constructor', () => {
    test('When instance created, then its queueConfig set up properly', async () => {
      const sut = await buildSut();

      const expected = {
        queueName: 'main.queue',
        returnQueueName: 'callback.queue',
        baseUrl: 'queue.base.url',
        queueUrl: 'queue.base.url/aws.account.id/main.queue',
        returnQueueUrl: 'queue.base.url/aws.account.id/callback.queue',
      }

      expect.assertions(1);
      expect(sut.queueConfig).toEqual(expected);
    });
  });

  describe('processJob', () => {

    test('When operator is null, then method returns false', async () => {
      let sut = await buildSut();

      const job = { id: 100 };
      const message = {};
      const site = { name: 'site' };
      const logger = getLogger();
      const operator = null;

      const result = await sut.processJob(job, message, site, logger, operator);

      expect.assertions(1);
      expect(result).toBeFalsy();
    });

    test('When canBeRetried returns false, then method returns true', async () => {
      let sut = await buildSut();
      sut.canBeRetried = async () => { return false; };

      const job = { id: 100 };
      const message = {};
      const site = { name: 'site' };
      const logger = getLogger();
      const operator = {};

      const result = await sut.processJob(job, message, site, logger, operator);

      expect.assertions(1);
      expect(result).toBeTruthy();
    });

    test('When operator.process succeeded, then processSuccessfulResult is called and after that  method returns true', async () => {
      let sut = await buildSut();
      sut.canBeRetried = async () => { return true; };
      sut.processSuccessfulResult = async () => jest.fn();
      const successSpy = jest.spyOn(sut, 'processSuccessfulResult');

      const job = { id: 100 };
      const message = {};
      const site = { name: 'site' };
      const logger = getLogger();
      const operator = { process: async () => { return { success: true } } };

      const result = await sut.processJob(job, message, site, logger, operator);

      expect.assertions(2);
      expect(result).toBeTruthy();
      expect(successSpy).toHaveBeenCalled();
    });

    test('When operator.process failed, then processUnsuccessfulResult is called', async () => {
      let sut = await buildSut();
      sut.canBeRetried = async () => { return true; };
      sut.processUnsuccessfulResult = async () => jest.fn();
      const failedSpy = jest.spyOn(sut, 'processUnsuccessfulResult');

      const job = { id: 100 };
      const message = {};
      const site = { name: 'site' };
      const logger = getLogger();
      const operator = { process: async () => { return { success: false } } };

      await sut.processJob(job, message, site, logger, operator);

      expect.assertions(1);
      expect(failedSpy).toHaveBeenCalled();
    });

  });

  describe ('processMessage', () => {
    test('When platformOperationFactory returns success = false, then method returns true and prepareJob never got called', async () => {
      BaseWorker.getPlatformOperationFactory = () => { return { get: jest.fn().mockReturnValue({ success: false }) }; };
      let sut = await buildSut();
      const prepareSpy = jest.spyOn(sut, 'prepareJob');
      const job = { id: 100, getSite: () => { return { name: 'site' } } };
      const message = {};
      const logger = getLogger();

      const result = await sut.processMessage(job, message, logger);

      expect.assertions(2);
      expect(result).toBeTruthy();
      expect(prepareSpy).not.toHaveBeenCalled();
    });

    test('When platformOperationFactory returns success = true, processJob got called', async () => {
      BaseWorker.getPlatformOperationFactory = () => { return { get: jest.fn().mockReturnValue({ success: true }) }; };
      let sut = await buildSut();
      const prepareSpy = jest.spyOn(sut, 'processJob');
      const job = { id: 100, getSite: () => { return { name: 'site' } } };
      const message = {};
      const logger = getLogger();

      const result = await sut.processMessage(job, message, logger);

      expect.assertions(1);
      expect(prepareSpy).toHaveBeenCalled();
    });

    test('When prepareJob returns true, then processJob got called', async () => {
      BaseWorker.getPlatformOperationFactory = () => { return { get: jest.fn().mockReturnValue({ success: true }) }; };
      let sut = await buildSut();
      sut.prepareJob = async () => { return true; };

      const processSpy = jest.spyOn(sut, 'processJob');
      const job = { id: 100, getSite: () => { return { name: 'site' } } };
      const message = {};
      const logger = getLogger();

      const result = await sut.processMessage(job, message, logger);

      expect.assertions(1);
      expect(processSpy).toHaveBeenCalled();
    });
  });
});