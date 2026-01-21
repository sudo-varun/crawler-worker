const logger = require("./lib/logger");
const JobStatuses = require("./enums/job_statuses");
const Operations = require("./enums/operations");
const PackageService = require("./services/package-services/packageService");

require("dotenv").config();

PackageService.root = __dirname;

const initWorker = (workerClass, proxyService, emailConfirmationService) => {
  const BaseWorker = require("./workers/base_worker");

  if (proxyService) {
    const ServiceProvider = require("./services/serviceProvider");
    ServiceProvider.getProxyService = () => proxyService;
  }

  if (emailConfirmationService) {
    const ServiceProvider = require("./services/serviceProvider");
    ServiceProvider.getEmailConfirmationService = () =>
      emailConfirmationService;
  }

  BaseWorker.getQueueConfig = (queue) => {
    return {
      queueName: queue,
      queueUrl: queue,
    };
  };

  return new workerClass();
};

const jobFactory = new Map([
  [
    Operations.Scrape,
    {
      job: async (id) =>
        await db.crawl_queries.findByPk(id, {
          include: [db.people_search_sites, db.crawl],
        }),
      workerClass: require("./workers/crawl_site_worker"),
    },
  ],
  [
    Operations.Optout,
    {
      job: async (id) =>
        await db.listing_optouts.findByPk(id, {
          include: {
            model: db.report_listings,
            include: [db.people_search_sites],
          },
        }),
      workerClass: require("./workers/optout_site_worker"),
    },
  ],
  [
    Operations.Verify,
    {
      job: async (id) =>
        await db.optout_verifications.findByPk(id, {
          include: {
            model: db.listing_optouts,
            include: {
              model: db.report_listings,
              include: [db.people_search_sites],
            },
          },
        }),
      workerClass: require("./workers/optout_verification_worker"),
    },
  ],
  [
    Operations.Email,
    {
      job: async (id) =>
        await db.email_confirmations.findByPk(id, {
          include: [db.report_listings, db.people_search_sites],
        }),
      workerClass: require("./workers/email_confirm_worker"),
    },
  ],
]);

const processMessage = async (operation, id, options) => {
  let job = await (options.jobFactory ?? jobFactory).get(operation).job(id);

  job.getCorrelationId = () => {
    return "123";
  };
  const workerClass = await (options.jobFactory ?? jobFactory).get(operation)
    .workerClass;

  const worker = initWorker(
    workerClass,
    options?.proxyService ? options?.proxyService(db, logger) : null,
    options?.emailConfirmationService,
  );

  worker.sendBackToRuby = async (job) => {
    logger.debug(
      `Job [${job.id}] sent back to Ruby with status [${job.status}]`,
    );
  };
  worker.scheduleEmailSqsJob = async (job) => {
    logger.debug(`Send email confirmation job to SQS`);
  };

  const message = { MessageId: 1 };
  worker.addFacadeToJob(job, message);

  if (options?.prepareJob) {
    await options.prepareJob(job);
  }

  job.status = JobStatuses.Pending;
  job.retries = 0;

  try {
    await worker.processMessage(job, message, logger);
  } catch (e) {
    logger.error(`Exception ${e.message}, but we continue...`);
  }
};

const initializeDbService = () => {
  return require("./models");
};

const db = initializeDbService();
const fakeSave = async (job) => {
  job.save = async () => {
    logger.debug(`Job[${job.id}] saved...`);
  };
  job.saveListings = async (db, listings) => {
    logger.debug(`${listings.length} listings for job[${job.id}] saved...`);
  };

  job.num_results = 0;
  job.next_page_url = null;

  return job;
};

const fakeEmailConfirmationService = {
  schedule: async (job) =>
    logger.info(`Scheduled email confirmation for Job[${job.id}]`),
};

// arivify - 1741335
// revealname - 1744590

(async function main() {
  setTimeout(async () => {
    await processMessage(Operations.Scrape, 1741335, {
      prepareJob: fakeSave,
      jobFactory,
    });
  }, 1);
  logger.error("done...");
})();
