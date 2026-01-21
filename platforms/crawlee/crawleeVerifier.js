const Operations = require("../../enums/operations");
const CrawleeOperator = require("./crawleeOperator");

class CrawleeVerifier extends CrawleeOperator {
  constructor(site, services, logger) {
    super(site, services, logger, Operations.Verify);
  }

  async processResponse(response) {
    const { ResultCodes } = await this.packageService.getRootPackageByName('utils');

    const result = {};
    const resultCode = await this.storage.getValue("resultCode");
    const error = await this.storage.getValue("error");

    result.success = !error;
    result.code = resultCode;
    if (error) {
      result.error = error;
    }

    result.status = resultCode === ResultCodes.OK;

    return result;
  }
}

module.exports = CrawleeVerifier;