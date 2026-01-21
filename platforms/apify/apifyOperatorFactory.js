const ApifyOperator = require('./apifyOperator');
const { ApifyWorker } = require("../../integrations/apify/apifyWorker");

const getApifyOperator = async (operation, site, services, logger) => {
  services.apifyWorkerService = { get: (db, logger) => new ApifyWorker(db, logger) };

  return new ApifyOperator(site, services, logger, operation);
}

module.exports = { getApifyOperator };
