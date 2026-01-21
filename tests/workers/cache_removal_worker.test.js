const { expect } = require("@jest/globals");
const BaseWorker = require("../../workers/base_worker");
const { mockSqsClient } = require("../fixtures/sqs_fixtures");
const { getRandomJobStatus } = require("../fixtures/common_fixtures");
const CacheRemovalWorker = require("../../workers/cache_removal_worker");
const JobStatuses = require("../../enums/job_statuses");

describe(CacheRemovalWorker.constructor.name, () => {
  const getSqsClient = BaseWorker.getSqsClient;
  const getDbClient = BaseWorker.getDbClient;
  const getSiteManager = BaseWorker.getSiteManager;
  const defaultConfig = { queue_base_url: 'queue.base.url', node_cache_removal_queue: 'node.cache.removal.queue', callback_queue: 'callback.queue', aws_account_id: 'aws.account.id' };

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

    return new CacheRemovalWorker();
  }

  describe('constructor', () => {
    test('When instance created, then its queueConfig set up properly', async () => {

      const sut = await buildSut();

      const expected = {
        baseUrl: 'queue.base.url',
        queueUrl: 'queue.base.url/aws.account.id/node.cache.removal.queue',
        queueName: 'node.cache.removal.queue',
      }

      console.log(sut.queueConfig);

      expect.assertions(1);
      expect(sut.queueConfig).toEqual(expected);
    });
  });

  describe('validateJob', () => {
    test('When job status is not pending or verifying, then returns invalid = true', async () => {
      const sut = await buildSut();
      const job = { id: 100, status: getRandomJobStatus([JobStatuses.Pending, JobStatuses.Verifying]) };
      const message = {};
      const expected = { invalid: true, result: true, message: `job status ${job.id} is ${job.status} - not pending` };

      const result = await sut.validateJob(job, message);

      expect.assertions(1);
      expect(result).toEqual(expected);
    });

    test('When report_listing is missing then returns invalid = true', async () => {
      const sut = await buildSut();
      const job = { id: 100, status: JobStatuses.Pending };
      const message = {};
      const expected = { invalid: true, result: true, message: "optout undone, delete job" };

      const result = await sut.validateJob(job, message);

      expect.assertions(1);
      expect(result).toEqual(expected);
    });

    test('When everything is Okay, then return invalid = false', async () => {
      const sut = await buildSut();
      const job = { id: 100, status: JobStatuses.Pending, report_listing: {} };
      const message = {};
      const expected = { invalid: false };

      const result = await sut.validateJob(job, message);

      expect.assertions(1);
      expect(result).toEqual(expected);
    });
  });
});