const CrawlSiteWorker = require("../../../workers/crawl_site_worker");
const BaseWorker = require("../../../workers/base_worker");
const ServiceProvider = require("../../../services/serviceProvider");
const PackageService = require("../../../services/package-services/packageService");
const SequelizeMock = require("sequelize-mock");
require("dotenv").config();

const dbMock = new SequelizeMock();
const { createCrawlQueryMock, createProxySettingsMock } = require("./model-mocks");
const printReport = require("./printReport");
const setProxy = require("./model-mocks/setProxy");

let logger = null;

async function getChalk() {
  const chalk = (await import("chalk")).default;
  return chalk;
}

async function queueCrawlQueryResult(db, testCase) {
  db.crawl_queries.$queueResult(
    db.crawl_queries.build({
      id: 1,
      url: testCase.url,
      phone: testCase.phone,
      people_search_site_id: 1,
      num_results: 0,
      last_error: null,
      crawl_id: 1,
      status: "pending",
      retries: 0,
      testContext: true,
    }),
  );
  return db.crawl_queries.findByPk(1);
}

async function queueProxySettings(db, proxyConfig) {
  const proxConfig = setProxy(proxyConfig.name, proxyConfig.browser);
  db.site_proxy_settings.$queueResult(db.site_proxy_settings.build(proxConfig));
}

async function processTestCase(db, testCase, proxyConfig) {
  const result = { url: testCase.url, success: false, listings: [], error: null };
  const chalk = await getChalk();
  const job = await queueCrawlQueryResult(db, testCase);
  await queueProxySettings(db, proxyConfig);
  const message = { MessageId: 1 };
  const worker = new CrawlSiteWorker();
  logger = worker.logger;
  worker.addFacadeToJob(job, message);
  worker.sqs = {
    sendMessage: async () => {},
  };
  job.saveListings = async (db, listings) => {
    result.listings.push(...listings);
  };
  job.crawl = {
    num_results: 0,
    save: async () => {},
  };

  db.crawl_listings = {
    saveListings: async (crawlQuery, listings) => {
      result.listings.push(...listings);
    },
    count: async () => result.listings?.length || 0,
  };

  if (testCase.input) {
    PackageService.prototype.generateInput = async () => testCase.input;
  }

  try {
    const success = await worker.processMessage(job, message, worker.logger);
    // logger.info(
    //   success
    //     ? chalk.green(`SUCCESS: ${testCase.url}`)
    //     : chalk.red(`FAILURE: ${testCase.url}`),
    // );
    result.success = success;
    result.error = job.last_error;
  } catch (error) {
    logger.error(chalk.red(`ERROR: ${testCase.url} - ${error.message}`));
  }
  return result;
}

async function testCrawl(testConfig, options) {
  // logger.level = options.logLevel;
  const db = {
    crawl_queries: createCrawlQueryMock(dbMock, testConfig),
    site_proxy_settings: createProxySettingsMock(dbMock),
    proxy_performances: {
      save_proxy_metrics: async () => {},
    },
  };

  ServiceProvider.getDatabase = () => db;
  BaseWorker.getDbClient = () => db;
  BaseWorker.prototype.updateVisibilityTimeout = () => null;

  let results = [];
  if (options.parallel) {
    results = await Promise.all(
      testConfig.cases.flatMap((testCase) =>
        Array.from({ length: options.retries }, () => processTestCase(db, testCase, testConfig.proxy)),
      ),
    );
  } else {
    for (const testCase of testConfig.cases) {
      for (let i = 0; i < options.retries; i++) {
        results.push(await processTestCase(db, testCase, testConfig.proxy));
      }
    }
  }

  await printReport(results, testConfig, logger);
  return results;
}

module.exports = testCrawl;
