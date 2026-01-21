const Operations = require('../../enums/operations');
const CrawleeOperator = require('./crawleeOperator');

const constructors = new Map([
  [Operations.Verify, require('./crawleeVerifier')],
]);


const getCrawleeOperator = async (operation, site, services, logger) => {
  const Constructor = constructors.get(operation);
  const operator = Constructor ? new Constructor(site, services, logger) :
    new CrawleeOperator(site, services, logger, operation);

  if (operation === Operations.Scrape) {
    operator.postProcess = async (job) => {
      postProcessForScrape(job, operator.services.db, operator.storage.listings);
    }
  }

  return operator;
}

async function postProcessForScrape(job, db, listings) {
  await job.saveListings(db, listings);
  const numResults = listings.length;
  job.num_results += numResults;
  await job.save();
}

module.exports = { getCrawleeOperator };