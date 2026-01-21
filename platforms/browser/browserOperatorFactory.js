const Operations = require('../../enums/operations');

const constructors = new Map([
  [Operations.Scrape, require('./browserScraper')],
  [Operations.Optout, require('./browserOptouter')],
  [Operations.Verify, require('./browserVerifier')],
  [Operations.Email, require('./browserEmailConfirmer')]
]);


const getBrowserOperator = async (operation, site, services, logger) => {
  const Constructor = constructors.get(operation);
  return Constructor ? new Constructor(site, services, logger) : null;
}

module.exports = { getBrowserOperator };