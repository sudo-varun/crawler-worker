const process = require("process");
const logger = require("./lib/logger");
const db = require("./models");
const browserPoolService = require("./lib/browserPoolService");
const { _phone_pool } = require("./lib/phone_pool");
const appConfig = require("./config/config");

const OptoutSiteWorker = require("./workers/optout_site_worker");
const EmailConfirmWorker = require("./workers/email_confirm_worker");
const CrawlSiteWorker = require("./workers/crawl_site_worker");
const PreCrawlSiteWorker = require("./workers/pre_crawl_site_worker");
const OptoutVerificationWorker = require("./workers/optout_verification_worker");
const CacheRemovalWorker = require("./workers/cache_removal_worker");
const PackageService = require("./services/package-services/packageService");

let NUM_SIMULTANEOUS_JOBS = appConfig.isDevelopment ? 1 : 2;
PackageService.root = __dirname;

function startWorkers(type, max_jobs = NUM_SIMULTANEOUS_JOBS) {
  let workers = [];
  for (let i = 0; i < max_jobs; i++) {
    let worker = new type();
    worker.db = db;
    workers.push(worker);
    worker.start();
  }
  return workers;
}

const workers = [
  startWorkers(OptoutSiteWorker),
  startWorkers(EmailConfirmWorker),
  startWorkers(CrawlSiteWorker),
  startWorkers(PreCrawlSiteWorker),
  startWorkers(OptoutVerificationWorker),
  startWorkers(CacheRemovalWorker, 1),
];

// graceful close
let shutdown_requested = false;
async function shutdown() {
  if (shutdown_requested) {
    await db.sequelize.close();
    logger.debug("force shutdown message");
    process.exit(1);
  }

  shutdown_requested = true;
  logger.debug("got graceful shutdown message");

  try {
    await Promise.all(
      workers.map(async (worker) => {
        return await Promise.all(worker.map(async (worker) => worker.stop()));
      }),
    );

    await browserPoolService.cleanupBrowserPools();

    await _phone_pool.drain();
    await _phone_pool.clear();
  } catch (e) {
    logger.debug(e, e.stack);
  }

  logger.debug("waiting for 20 seconds for all workers to die");
  setTimeout(async () => {
    await db.sequelize.close();
    logger.debug("killing process");
    process.exit(1);
  }, 20000);
}

process.on("SIGINT", shutdown);

// restart every 30 minutes
setTimeout(shutdown, 30 * 60 * 1000);
// if graceful shutdown does not work, force kill it after 21 seconds
setTimeout(
  function () {
    process.exit(1);
  },
  (30 * 60 + 21) * 1000,
);
